//! What the model may know: the site's llms.txt, generated from `src/lib/content/`.
//! Fetched once at startup. If that fails, the copy embedded at build time is used.

use std::time::Duration;

use serde::Serialize;
use utoipa::ToSchema;

/// Snapshot of `build/llms.txt`. Refresh it with the command in the README.
pub const EMBEDDED: &str = include_str!("../context/llms.txt");

const FETCH_TIMEOUT: Duration = Duration::from_secs(5);
/// The real file is about 8 KB. Anything far bigger is not it.
const MAX_BYTES: usize = 64 * 1024;
const MIN_BYTES: usize = 200;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, ToSchema)]
#[serde(rename_all = "lowercase")]
pub enum ContextSource {
    /// Fetched from the live site at startup.
    Fetched,
    /// The copy compiled into the binary.
    Embedded,
}

#[derive(Clone, Debug)]
pub struct Context {
    pub text: String,
    pub source: ContextSource,
}

impl Context {
    pub fn embedded() -> Self {
        Self {
            text: EMBEDDED.to_owned(),
            source: ContextSource::Embedded,
        }
    }

    /// The contact address, from the `- Email:` line of the Contact section.
    pub fn email(&self) -> Option<&str> {
        self.text
            .lines()
            .find_map(|l| l.trim().strip_prefix("- Email:"))
            .map(str::trim)
            .filter(|e| e.contains('@'))
    }
}

#[derive(Debug, thiserror::Error)]
enum FetchError {
    #[error("answered {0}")]
    Status(reqwest::StatusCode),
    #[error("request failed, {0}")]
    Request(#[from] reqwest::Error),
    #[error("timed out")]
    Timeout,
    #[error("larger than 64 KB")]
    TooLarge,
    #[error("not an llms.txt")]
    NotLlmsTxt,
}

/// Fetches `url` when given; any failure falls back to the embedded copy.
pub async fn load(client: &reqwest::Client, url: Option<&str>) -> Context {
    let Some(url) = url else {
        return Context::embedded();
    };
    match tokio::time::timeout(FETCH_TIMEOUT, fetch(client, url)).await {
        Ok(Ok(text)) => Context {
            text,
            source: ContextSource::Fetched,
        },
        Ok(Err(error)) => {
            tracing::warn!(%error, "context fetch failed, using the embedded copy");
            Context::embedded()
        }
        Err(_) => {
            tracing::warn!(error = %FetchError::Timeout, "context fetch failed, using the embedded copy");
            Context::embedded()
        }
    }
}

async fn fetch(client: &reqwest::Client, url: &str) -> Result<String, FetchError> {
    let mut res = client.get(url).send().await?;
    if !res.status().is_success() {
        return Err(FetchError::Status(res.status()));
    }
    if res.content_length().is_some_and(|n| n as usize > MAX_BYTES) {
        return Err(FetchError::TooLarge);
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = res.chunk().await? {
        bytes.extend_from_slice(&chunk);
        if bytes.len() > MAX_BYTES {
            return Err(FetchError::TooLarge);
        }
    }
    let text = String::from_utf8(bytes).map_err(|_| FetchError::NotLlmsTxt)?;
    // An llms.txt opens with a Markdown title. A 200 HTML page (a soft 404) does not.
    if text.len() < MIN_BYTES || !text.trim_start().starts_with("# ") {
        return Err(FetchError::NotLlmsTxt);
    }
    Ok(text)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn embedded_copy_is_the_site_file() {
        let c = Context::embedded();
        assert!(c.text.starts_with("# Carlos Lucero"));
        assert!(c.text.contains("## Contact"));
        assert!(c.email().is_some(), "the snapshot has no Email line");
    }

    #[test]
    fn email_is_read_from_the_text() {
        let c = Context {
            text: "# X\n\n## Contact\n- Email: someone@example.com\n".into(),
            source: ContextSource::Fetched,
        };
        assert_eq!(c.email(), Some("someone@example.com"));
        let none = Context {
            text: "# X\n".into(),
            source: ContextSource::Fetched,
        };
        assert_eq!(none.email(), None);
    }
}
