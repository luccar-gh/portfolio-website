//! OpenAI-compatible chat completions, streamed. The primary provider is tried first;
//! if it fails before the first piece of the answer arrives, the fallback is tried.

use std::{collections::VecDeque, time::Duration};

use reqwest::{StatusCode, header::ACCEPT};
use serde::Deserialize;
use serde_json::{Value, json};
use tokio::time::{Instant, timeout_at};

use crate::{
    config::{Limits, Provider},
    prompt::Turn,
    text::ThinkFilter,
};

/// A single upstream line longer than this is not a chat chunk.
const MAX_LINE: usize = 256 * 1024;

pub fn http_client() -> reqwest::Result<reqwest::Client> {
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(5))
        .pool_idle_timeout(Duration::from_secs(90))
        .user_agent(concat!("luccar-chat/", env!("CARGO_PKG_VERSION")))
        .build()
}

#[derive(Debug, thiserror::Error)]
pub enum UpstreamError {
    #[error("answered {0}")]
    Status(StatusCode),
    #[error("timed out")]
    Timeout,
    #[error("request failed")]
    Request(#[source] reqwest::Error),
    #[error("sent an error in the stream")]
    StreamError,
    #[error("sent a line too long to be a chunk")]
    Malformed,
    #[error("ended without an answer")]
    Empty,
}

impl UpstreamError {
    /// For logs: the HTTP status when there is one.
    pub fn status(&self) -> Option<u16> {
        match self {
            UpstreamError::Status(s) => Some(s.as_u16()),
            _ => None,
        }
    }
}

/// An answer that has started: its first piece, and the rest still streaming.
pub struct Answer {
    pub provider: &'static str,
    pub first: String,
    pub rest: Pieces,
}

/// Why each provider failed, in the order they were tried.
pub type Failures = Vec<(&'static str, UpstreamError)>;

pub struct Upstream {
    client: reqwest::Client,
    providers: Vec<Provider>,
    limits: Limits,
}

impl Upstream {
    pub fn new(
        client: reqwest::Client,
        primary: Provider,
        fallback: Option<Provider>,
        limits: Limits,
    ) -> Self {
        let mut providers = vec![primary];
        providers.extend(fallback);
        Self {
            client,
            providers,
            limits,
        }
    }

    pub fn has_fallback(&self) -> bool {
        self.providers.len() > 1
    }

    /// Opens an answer, trying each provider in turn until one starts answering.
    ///
    /// Any failure before the first piece moves on to the next provider: 429 and 5xx,
    /// as planned, but also timeouts, network errors and other 4xx (a retired model,
    /// a revoked key), so a broken primary never takes the chat down with it.
    /// Once a piece has been streamed to the visitor, there is no switching.
    pub async fn open(
        &self,
        system: &str,
        turns: &[Turn],
        deadline: Instant,
    ) -> Result<Answer, Failures> {
        let mut messages = Vec::with_capacity(turns.len() + 1);
        messages.push(json!({ "role": "system", "content": system }));
        messages.extend(
            turns
                .iter()
                .map(|t| json!({ "role": t.role.as_str(), "content": t.content })),
        );

        let started = Instant::now();
        let mut failures = Failures::new();
        for (i, provider) in self.providers.iter().enumerate() {
            let last = i + 1 == self.providers.len();
            // Leave the fallback at least half of the budget.
            let first_by = if last {
                deadline
            } else {
                deadline.min(started + self.limits.upstream_timeout / 2)
            };
            match self.start(provider, &messages, first_by, deadline).await {
                Ok((first, rest)) => {
                    return Ok(Answer {
                        provider: provider.name,
                        first,
                        rest,
                    });
                }
                Err(error) => failures.push((provider.name, error)),
            }
        }
        Err(failures)
    }

    async fn start(
        &self,
        provider: &Provider,
        messages: &[Value],
        first_by: Instant,
        deadline: Instant,
    ) -> Result<(String, Pieces), UpstreamError> {
        let mut body = provider.extra_body.clone();
        body.insert("model".into(), provider.model.clone().into());
        body.insert("messages".into(), messages.into());
        body.insert("stream".into(), true.into());
        body.insert("max_tokens".into(), self.limits.max_output_tokens.into());
        body.insert("temperature".into(), self.limits.temperature.into());

        let mut request = self
            .client
            .post(format!("{}/chat/completions", provider.base_url))
            .header(ACCEPT, "text/event-stream")
            .json(&body);
        if let Some(key) = &provider.api_key {
            request = request.bearer_auth(key.expose());
        }

        let response = timeout_at(first_by, request.send())
            .await
            .map_err(|_| UpstreamError::Timeout)?
            .map_err(UpstreamError::Request)?;
        if !response.status().is_success() {
            return Err(UpstreamError::Status(response.status()));
        }

        let mut pieces = Pieces::new(response, deadline);
        let first = timeout_at(first_by, pieces.next()).await;
        match first {
            Err(_) => Err(UpstreamError::Timeout),
            Ok(Err(error)) => Err(error),
            Ok(Ok(None)) => Err(UpstreamError::Empty),
            Ok(Ok(Some(first))) => Ok((first, pieces)),
        }
    }
}

/// The text pieces of a streamed chat completion, read as they arrive.
pub struct Pieces {
    response: reqwest::Response,
    deadline: Instant,
    buffer: Vec<u8>,
    ready: VecDeque<String>,
    think: ThinkFilter,
    ended: bool,
}

#[derive(Deserialize)]
struct Chunk {
    #[serde(default)]
    choices: Vec<Choice>,
    error: Option<serde::de::IgnoredAny>,
}

#[derive(Deserialize)]
struct Choice {
    #[serde(default)]
    delta: Delta,
}

#[derive(Default, Deserialize)]
struct Delta {
    content: Option<String>,
}

enum Line {
    Text(String),
    Done,
    Skip,
}

impl Pieces {
    fn new(response: reqwest::Response, deadline: Instant) -> Self {
        Self {
            response,
            deadline,
            buffer: Vec::new(),
            ready: VecDeque::new(),
            think: ThinkFilter::default(),
            ended: false,
        }
    }

    /// The next piece of text, or `None` when the answer is complete.
    pub async fn next(&mut self) -> Result<Option<String>, UpstreamError> {
        loop {
            if let Some(piece) = self.ready.pop_front() {
                return Ok(Some(piece));
            }
            if self.ended {
                return Ok(self.think.finish());
            }
            let chunk = timeout_at(self.deadline, self.response.chunk())
                .await
                .map_err(|_| UpstreamError::Timeout)?
                .map_err(UpstreamError::Request)?;
            match chunk {
                Some(bytes) => self.buffer.extend_from_slice(&bytes),
                // The connection closed. Read what is left as a last line.
                None => {
                    self.ended = true;
                    self.buffer.push(b'\n');
                }
            }
            self.read_lines()?;
        }
    }

    fn read_lines(&mut self) -> Result<(), UpstreamError> {
        while let Some(end) = self.buffer.iter().position(|&b| b == b'\n') {
            let line: Vec<u8> = self.buffer.drain(..=end).collect();
            let line = String::from_utf8_lossy(&line);
            match parse_line(line.trim_end_matches(['\n', '\r']))? {
                Line::Skip => {}
                Line::Done => {
                    self.ended = true;
                    self.buffer.clear();
                    break;
                }
                Line::Text(text) => {
                    if let Some(text) = self.think.push(&text) {
                        self.ready.push_back(text);
                    }
                }
            }
        }
        if self.buffer.len() > MAX_LINE {
            return Err(UpstreamError::Malformed);
        }
        Ok(())
    }
}

fn parse_line(line: &str) -> Result<Line, UpstreamError> {
    // Comments (": OPENROUTER PROCESSING"), event names and blank lines carry no text.
    let Some(data) = line.strip_prefix("data:") else {
        return Ok(Line::Skip);
    };
    let data = data.strip_prefix(' ').unwrap_or(data);
    if data.trim() == "[DONE]" {
        return Ok(Line::Done);
    }
    let Ok(chunk) = serde_json::from_str::<Chunk>(data) else {
        tracing::debug!("skipped an upstream line that is not a chunk");
        return Ok(Line::Skip);
    };
    if chunk.error.is_some() {
        return Err(UpstreamError::StreamError);
    }
    Ok(chunk
        .choices
        .into_iter()
        .next()
        .and_then(|c| c.delta.content)
        .filter(|t| !t.is_empty())
        .map_or(Line::Skip, Line::Text))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn text(line: &str) -> Option<String> {
        match parse_line(line).unwrap() {
            Line::Text(t) => Some(t),
            _ => None,
        }
    }

    #[test]
    fn reads_openai_chunks() {
        assert_eq!(
            text(r#"data: {"choices":[{"delta":{"content":" world"}}]}"#).as_deref(),
            Some(" world")
        );
        assert_eq!(
            text(r#"data:{"choices":[{"delta":{"content":"x"}}]}"#).as_deref(),
            Some("x")
        );
        assert_eq!(
            text(r#"data: {"choices":[{"delta":{"role":"assistant","content":""}}]}"#),
            None
        );
        assert_eq!(
            text(r#"data: {"choices":[{"delta":{},"finish_reason":"stop"}]}"#),
            None
        );
        assert_eq!(text(r#"data: {"choices":[]}"#), None);
        assert_eq!(text(": OPENROUTER PROCESSING"), None);
        assert_eq!(text("event: message"), None);
        assert_eq!(text(""), None);
        assert_eq!(text("data: not json"), None);
        assert!(matches!(parse_line("data: [DONE]"), Ok(Line::Done)));
    }

    #[test]
    fn an_error_chunk_fails_the_stream() {
        assert!(matches!(
            parse_line(r#"data: {"error":{"message":"overloaded","code":502}}"#),
            Err(UpstreamError::StreamError)
        ));
    }
}
