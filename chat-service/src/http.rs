//! HTTP layer: the two routes, their request and response types, CORS and errors.
//! Handlers stay thin. The rules live in `prompt`, `limit` and `provider`.

use std::{
    convert::Infallible,
    net::{IpAddr, SocketAddr},
    sync::Arc,
    time::Duration,
};

use axum::{
    Json, Router,
    body::{Body, Bytes},
    extract::{ConnectInfo, DefaultBodyLimit, State, rejection::JsonRejection},
    http::{
        HeaderMap, HeaderName, HeaderValue, Method, StatusCode,
        header::{CACHE_CONTROL, CONTENT_TYPE, ORIGIN, RETRY_AFTER},
    },
    response::{IntoResponse, Response},
    routing::{get, post},
};
use serde::{Deserialize, Serialize};
use tokio::{sync::mpsc, time::Instant};
use tower_http::cors::{AllowOrigin, CorsLayer};
use utoipa::ToSchema;

use crate::{
    config::{Config, Limits},
    context::{Context, ContextSource},
    limit::RateLimiter,
    prompt::{self, Invalid, Turn},
    provider::{Answer, Upstream},
    text::Prose,
};

/// Large enough for six turns of 400 characters from an older client that sent more.
const MAX_BODY_BYTES: usize = 32 * 1024;

// ---------------------------------------------------------------------------------
// Request and response types (the public contract, see openapi.json)

#[derive(Deserialize, ToSchema)]
pub struct ChatRequest {
    /// The conversation so far, oldest first, ending with the visitor's question.
    /// Only the last 6 messages are used.
    pub messages: Vec<ChatMessage>,
}

#[derive(Deserialize, ToSchema)]
pub struct ChatMessage {
    pub role: Role,
    /// At most 400 characters for the visitor's messages. Longer past answers are shortened.
    pub content: String,
}

#[derive(Clone, Copy, Deserialize, ToSchema)]
#[serde(rename_all = "lowercase")]
pub enum Role {
    User,
    Assistant,
}

#[derive(Serialize, ToSchema)]
pub struct ErrorBody {
    /// Stable code: `bad_request`, `origin_not_allowed`, `rate_limited` or `unavailable`.
    pub error: &'static str,
    pub message: String,
}

#[derive(Serialize, ToSchema)]
pub struct Health {
    /// Always `ok` when the service answers.
    pub status: &'static str,
    /// Where the context came from at startup.
    pub context: ContextSource,
    /// Whether a fallback provider is configured.
    pub fallback: bool,
}

// ---------------------------------------------------------------------------------
// State and router

pub struct App {
    pub upstream: Upstream,
    pub system: String,
    pub context_source: ContextSource,
    pub limiter: RateLimiter,
    pub limits: Limits,
    pub origins: Vec<HeaderValue>,
    pub trusted_proxy_hops: usize,
}

pub type AppState = Arc<App>;

impl App {
    pub fn new(
        config: Config,
        context: Context,
        client: reqwest::Client,
    ) -> Result<AppState, String> {
        let origins = config
            .allowed_origins
            .iter()
            .map(|o| HeaderValue::from_str(o).map_err(|_| format!("{o} is not a valid origin")))
            .collect::<Result<_, _>>()?;
        Ok(Arc::new(App {
            upstream: Upstream::new(
                client,
                config.primary,
                config.fallback,
                config.limits.clone(),
            ),
            system: prompt::system_prompt(&context.text, context.email()),
            context_source: context.source,
            limiter: RateLimiter::new(config.rate),
            limits: config.limits,
            origins,
            trusted_proxy_hops: config.trusted_proxy_hops,
        }))
    }
}

pub fn router(state: AppState) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::list(state.origins.clone()))
        .allow_methods([Method::GET, Method::POST])
        .allow_headers([CONTENT_TYPE])
        .expose_headers([RETRY_AFTER])
        .max_age(Duration::from_secs(86_400));
    Router::new()
        .route("/chat", post(chat))
        .route("/health", get(health))
        .layer(DefaultBodyLimit::max(MAX_BODY_BYTES))
        .layer(cors)
        .with_state(state)
}

// ---------------------------------------------------------------------------------
// Handlers

/// Ask a question. The answer streams back as server-sent events.
#[utoipa::path(
    post,
    path = "/chat",
    request_body = ChatRequest,
    responses(
        (status = 200, description = "The answer as server-sent events. Each event is `data: <piece>` \
followed by a blank line. A piece that spans lines uses one `data:` line per line, joined with \\n \
as in the SSE spec. The stream ends with `data: [DONE]`. A stream that ends without it was cut short.",
            content_type = "text/event-stream", body = String),
        (status = 400, description = "The body is not a valid conversation", body = ErrorBody),
        (status = 403, description = "The request came from a site that may not use the chat", body = ErrorBody),
        (status = 413, description = "The body is larger than 32 KB", body = ErrorBody),
        (status = 415, description = "The body is not sent as application/json", body = ErrorBody),
        (status = 429, description = "Too many questions from this address, or from everyone at once",
            body = ErrorBody,
            headers(("Retry-After" = u64, description = "Seconds to wait"))),
        (status = 503, description = "No model provider answered in time", body = ErrorBody,
            headers(("Retry-After" = u64, description = "Seconds to wait"))),
    )
)]
pub async fn chat(
    State(app): State<AppState>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    body: Result<Json<ChatRequest>, JsonRejection>,
) -> Response {
    // Browsers on other sites are refused outright, so they cannot spend the quota.
    if let Some(origin) = headers.get(ORIGIN)
        && !app.origins.contains(origin)
    {
        return ApiError::new(
            StatusCode::FORBIDDEN,
            "origin_not_allowed",
            "This site may not use the chat.",
        )
        .into_response();
    }

    let Json(request) = match body {
        Ok(body) => body,
        Err(rejection) => {
            // 413 too large and 415 not JSON keep their status. Anything else is a 400.
            let status = rejection.status();
            let status = if status == StatusCode::PAYLOAD_TOO_LARGE
                || status == StatusCode::UNSUPPORTED_MEDIA_TYPE
            {
                status
            } else {
                StatusCode::BAD_REQUEST
            };
            return ApiError::new(status, "bad_request", rejection.body_text()).into_response();
        }
    };
    let turns = request
        .messages
        .into_iter()
        .map(|m| Turn {
            role: match m.role {
                Role::User => prompt::Role::User,
                Role::Assistant => prompt::Role::Assistant,
            },
            content: m.content,
        })
        .collect();
    let turns = match prompt::prepare(turns, &app.limits) {
        Ok(turns) => turns,
        Err(invalid) => return ApiError::from(invalid).into_response(),
    };

    let ip = client_ip(&headers, peer.ip(), app.trusted_proxy_hops);
    if let Err(wait) = app.limiter.check(ip, std::time::Instant::now()) {
        tracing::info!(retry_after = wait.as_secs(), "rate limited");
        return ApiError::new(
            StatusCode::TOO_MANY_REQUESTS,
            "rate_limited",
            "Too many questions. Try again soon.",
        )
        .retry_after(wait)
        .into_response();
    }

    let started = Instant::now();
    match app
        .upstream
        .open(&app.system, &turns, started + app.limits.upstream_timeout)
        .await
    {
        Ok(answer) => stream(answer, app.limits.max_output_chars, started),
        Err(failures) => {
            for (provider, error) in &failures {
                tracing::warn!(provider, status = error.status(), %error, "provider failed");
            }
            ApiError::new(
                StatusCode::SERVICE_UNAVAILABLE,
                "unavailable",
                "The model is not answering right now.",
            )
            .retry_after(Duration::from_secs(30))
            .into_response()
        }
    }
}

/// Liveness, and where the context came from.
#[utoipa::path(get, path = "/health", responses((status = 200, body = Health)))]
pub async fn health(State(app): State<AppState>) -> Json<Health> {
    Json(Health {
        status: "ok",
        context: app.context_source,
        fallback: app.upstream.has_fallback(),
    })
}

// ---------------------------------------------------------------------------------
// Streaming

fn stream(answer: Answer, max_chars: usize, started: Instant) -> Response {
    // Bounded: a slow reader slows the upstream read instead of filling memory.
    let (tx, rx) = mpsc::channel::<Bytes>(16);
    tokio::spawn(forward(answer, tx, max_chars, started));
    let body = Body::from_stream(futures_util::stream::unfold(rx, |mut rx| async move {
        rx.recv()
            .await
            .map(|bytes| (Ok::<_, Infallible>(bytes), rx))
    }));
    (
        [
            (
                CONTENT_TYPE,
                HeaderValue::from_static("text/event-stream; charset=utf-8"),
            ),
            (CACHE_CONTROL, HeaderValue::from_static("no-cache")),
            (
                HeaderName::from_static("x-accel-buffering"),
                HeaderValue::from_static("no"),
            ),
        ],
        body,
    )
        .into_response()
}

/// Pipes the answer to the visitor. Logs the outcome, never the text.
async fn forward(answer: Answer, tx: mpsc::Sender<Bytes>, max_chars: usize, started: Instant) {
    let Answer {
        provider,
        first,
        mut rest,
    } = answer;
    let mut prose = Prose::default();
    let mut sent = 0;
    let mut next = Some(first);
    let outcome = loop {
        if let Some(piece) = next.take() {
            let mut text = prose.push(&piece);
            let room = max_chars.saturating_sub(sent);
            if let Some((end, _)) = text.char_indices().nth(room) {
                text.truncate(end);
            }
            sent += text.chars().count();
            if !text.is_empty() && tx.send(event(&text)).await.is_err() {
                break "visitor left";
            }
            if sent >= max_chars {
                break "capped";
            }
        }
        match rest.next().await {
            Ok(Some(piece)) => next = Some(piece),
            Ok(None) => break "done",
            Err(error) => {
                tracing::warn!(provider, %error, "answer cut short");
                break "cut short";
            }
        }
    };
    if matches!(outcome, "done" | "capped") {
        let _ = tx.send(Bytes::from_static(b"data: [DONE]\n\n")).await;
    }
    tracing::info!(
        provider,
        outcome,
        chars = sent,
        ms = started.elapsed().as_millis() as u64,
        "answered"
    );
}

/// One server-sent event. Each line of the piece gets its own `data:` line.
pub fn event(text: &str) -> Bytes {
    let text = text.replace("\r\n", "\n").replace('\r', "\n");
    let mut out = String::with_capacity(text.len() + 16);
    for line in text.split('\n') {
        out.push_str("data: ");
        out.push_str(line);
        out.push('\n');
    }
    out.push('\n');
    Bytes::from(out)
}

// ---------------------------------------------------------------------------------
// Client address

/// The visitor's address. Behind `hops` trusted proxies that each append the address
/// they saw to `X-Forwarded-For`, that is the entry `hops` from the right. Entries to
/// its left were written by the client and can be forged.
pub fn client_ip(headers: &HeaderMap, peer: IpAddr, hops: usize) -> IpAddr {
    if hops == 0 {
        return peer;
    }
    let entries: Vec<&str> = headers
        .get_all("x-forwarded-for")
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(','))
        .map(str::trim)
        .collect();
    entries
        .len()
        .checked_sub(hops)
        .and_then(|i| entries[i].parse().ok())
        .unwrap_or(peer)
}

// ---------------------------------------------------------------------------------
// Errors

pub struct ApiError {
    status: StatusCode,
    code: &'static str,
    message: String,
    retry_after: Option<Duration>,
}

impl ApiError {
    fn new(status: StatusCode, code: &'static str, message: impl Into<String>) -> Self {
        Self {
            status,
            code,
            message: message.into(),
            retry_after: None,
        }
    }

    fn retry_after(mut self, wait: Duration) -> Self {
        self.retry_after = Some(wait);
        self
    }
}

impl From<Invalid> for ApiError {
    fn from(invalid: Invalid) -> Self {
        ApiError::new(StatusCode::BAD_REQUEST, "bad_request", invalid.to_string())
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let body = Json(ErrorBody {
            error: self.code,
            message: self.message,
        });
        match self.retry_after {
            None => (self.status, body).into_response(),
            Some(wait) => {
                let seconds = wait.as_secs_f64().ceil().max(1.0) as u64;
                (self.status, [(RETRY_AFTER, seconds.to_string())], body).into_response()
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn events_keep_spaces_and_split_lines() {
        assert_eq!(event(" world"), Bytes::from("data:  world\n\n"));
        assert_eq!(event("a\nb"), Bytes::from("data: a\ndata: b\n\n"));
        assert_eq!(
            event("a\r\nb\rc"),
            Bytes::from("data: a\ndata: b\ndata: c\n\n")
        );
        assert_eq!(event("\n"), Bytes::from("data: \ndata: \n\n"));
    }

    #[test]
    fn the_client_address_comes_from_the_trusted_hop() {
        let peer: IpAddr = "10.0.0.1".parse().unwrap();
        let mut h = HeaderMap::new();
        assert_eq!(client_ip(&h, peer, 1), peer);
        h.insert(
            "x-forwarded-for",
            HeaderValue::from_static("1.1.1.1, 203.0.113.9"),
        );
        // hops 0 ignores the header entirely
        assert_eq!(client_ip(&h, peer, 0), peer);
        // a forged first entry does not matter, the proxy's own entry wins
        assert_eq!(
            client_ip(&h, peer, 1),
            "203.0.113.9".parse::<IpAddr>().unwrap()
        );
        assert_eq!(client_ip(&h, peer, 2), "1.1.1.1".parse::<IpAddr>().unwrap());
        assert_eq!(client_ip(&h, peer, 3), peer);
        h.insert("x-forwarded-for", HeaderValue::from_static("garbage"));
        assert_eq!(client_ip(&h, peer, 1), peer);
    }
}
