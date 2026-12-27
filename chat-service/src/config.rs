//! Configuration from environment variables. Secrets stay out of `Debug` output.

use std::{fmt, str::FromStr, time::Duration};

use serde_json::{Map, Value};

/// The site's own agent file. Fetched at startup; the embedded copy is the fallback.
pub const DEFAULT_CONTEXT_URL: &str = "https://www.luccar.me/llms.txt";
pub const DEFAULT_ORIGINS: [&str; 3] = [
    "https://www.luccar.me",
    "https://luccar.me",
    "http://localhost:5173",
];

/// Keys the service sets itself. An `*_EXTRA_BODY` may not override them, so the
/// guardrails (no tools, one streamed answer, capped length) always hold.
const RESERVED_KEYS: [&str; 10] = [
    "model",
    "messages",
    "stream",
    "max_tokens",
    "max_completion_tokens",
    "n",
    "tools",
    "tool_choice",
    "functions",
    "function_call",
];

#[derive(Clone)]
pub struct Secret(String);

impl Secret {
    pub fn new(value: impl Into<String>) -> Self {
        Self(value.into())
    }
    pub fn expose(&self) -> &str {
        &self.0
    }
}

impl fmt::Debug for Secret {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("Secret(***)")
    }
}

/// An OpenAI-compatible chat-completions API.
#[derive(Clone, Debug)]
pub struct Provider {
    /// `primary` or `fallback`, for logs. Never the key or the URL.
    pub name: &'static str,
    /// Base URL without the trailing slash, e.g. `https://api.groq.com/openai/v1`.
    pub base_url: String,
    pub model: String,
    pub api_key: Option<Secret>,
    /// Provider-specific fields merged into each request, e.g. `{"reasoning_effort":"none"}`.
    pub extra_body: Map<String, Value>,
}

/// Guardrails. Fixed in code on purpose: changing them is a reviewed change, not an env tweak.
#[derive(Clone, Debug)]
pub struct Limits {
    /// Messages kept from the end of the conversation.
    pub max_turns: usize,
    /// Characters per message. Longer questions are refused, longer past answers are cut.
    pub max_message_chars: usize,
    pub max_output_tokens: u32,
    /// Hard stop on what is streamed, in case a provider ignores `max_output_tokens`.
    pub max_output_chars: usize,
    /// Budget for one answer, fallback included.
    pub upstream_timeout: Duration,
    pub temperature: f64,
}

impl Default for Limits {
    fn default() -> Self {
        Self {
            max_turns: 6,
            max_message_chars: 400,
            max_output_tokens: 300,
            max_output_chars: 2_000,
            upstream_timeout: Duration::from_secs(20),
            temperature: 0.3,
        }
    }
}

/// Token buckets. Each number is both the burst and the refill over its window.
#[derive(Clone, Copy, Debug)]
pub struct RateConfig {
    pub per_ip_per_minute: u32,
    pub per_ip_per_day: u32,
    pub global_per_minute: u32,
}

impl Default for RateConfig {
    fn default() -> Self {
        Self {
            per_ip_per_minute: 4,
            per_ip_per_day: 40,
            global_per_minute: 20,
        }
    }
}

#[derive(Clone, Debug)]
pub struct Config {
    pub port: u16,
    pub primary: Provider,
    pub fallback: Option<Provider>,
    /// `None` skips the fetch and uses the embedded copy.
    pub context_url: Option<String>,
    pub allowed_origins: Vec<String>,
    pub rate: RateConfig,
    /// How many proxies in front of the service append to `X-Forwarded-For`.
    /// 0 uses the socket address. Cloud Run without a load balancer is 1.
    pub trusted_proxy_hops: usize,
    pub limits: Limits,
}

#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("{0} is required")]
    Missing(&'static str),
    #[error("{name} is not valid, {reason}")]
    Invalid { name: &'static str, reason: String },
}

impl Config {
    pub fn from_env() -> Result<Self, ConfigError> {
        Self::from_lookup(|key| std::env::var(key).ok())
    }

    /// Reads configuration through `lookup`, so tests never touch the process environment.
    pub fn from_lookup(lookup: impl Fn(&str) -> Option<String>) -> Result<Self, ConfigError> {
        let get = |key: &str| {
            lookup(key)
                .map(|v| v.trim().to_owned())
                .filter(|v| !v.is_empty())
        };

        let primary =
            provider(&get, "primary", "LLM")?.ok_or(ConfigError::Missing("LLM_BASE_URL"))?;
        let fallback = provider(&get, "fallback", "FALLBACK")?;

        // Set but empty means "do not fetch".
        let context_url = match lookup("CONTEXT_URL") {
            None => Some(DEFAULT_CONTEXT_URL.to_owned()),
            Some(v) if v.trim().is_empty() => None,
            Some(v) => Some(url("CONTEXT_URL", v.trim())?),
        };

        let allowed_origins = match get("ALLOWED_ORIGINS") {
            None => DEFAULT_ORIGINS.iter().map(|s| (*s).to_owned()).collect(),
            Some(list) => list
                .split(',')
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(|s| url("ALLOWED_ORIGINS", s))
                .collect::<Result<_, _>>()?,
        };

        let defaults = RateConfig::default();
        let rate = RateConfig {
            per_ip_per_minute: positive(
                &get,
                "RATE_PER_IP_PER_MINUTE",
                defaults.per_ip_per_minute,
            )?,
            per_ip_per_day: positive(&get, "RATE_PER_IP_PER_DAY", defaults.per_ip_per_day)?,
            global_per_minute: positive(
                &get,
                "RATE_GLOBAL_PER_MINUTE",
                defaults.global_per_minute,
            )?,
        };

        Ok(Self {
            port: number(&get, "PORT", 8080)?,
            primary,
            fallback,
            context_url,
            allowed_origins,
            rate,
            trusted_proxy_hops: number(&get, "TRUSTED_PROXY_HOPS", 0)?,
            limits: Limits::default(),
        })
    }
}

fn provider(
    get: &impl Fn(&str) -> Option<String>,
    name: &'static str,
    prefix: &'static str,
) -> Result<Option<Provider>, ConfigError> {
    let (base_key, model_key, key_key, extra_key) = match prefix {
        "LLM" => ("LLM_BASE_URL", "LLM_MODEL", "LLM_API_KEY", "LLM_EXTRA_BODY"),
        _ => (
            "FALLBACK_BASE_URL",
            "FALLBACK_MODEL",
            "FALLBACK_API_KEY",
            "FALLBACK_EXTRA_BODY",
        ),
    };
    let Some(base_url) = get(base_key) else {
        return if get(model_key).is_some() {
            Err(ConfigError::Missing(base_key))
        } else {
            Ok(None)
        };
    };
    let base_url = url(base_key, &base_url)?.trim_end_matches('/').to_owned();
    let model = get(model_key).ok_or(ConfigError::Missing(model_key))?;
    let extra_body = match get(extra_key) {
        None => Map::new(),
        Some(raw) => extra(extra_key, &raw)?,
    };
    Ok(Some(Provider {
        name,
        base_url,
        model,
        api_key: get(key_key).map(Secret),
        extra_body,
    }))
}

fn extra(name: &'static str, raw: &str) -> Result<Map<String, Value>, ConfigError> {
    let invalid = |reason: String| ConfigError::Invalid { name, reason };
    let Value::Object(map) =
        serde_json::from_str::<Value>(raw).map_err(|e| invalid(e.to_string()))?
    else {
        return Err(invalid("it must be a JSON object".into()));
    };
    if let Some(key) = map.keys().find(|k| RESERVED_KEYS.contains(&k.as_str())) {
        return Err(invalid(format!("the service sets \"{key}\" itself")));
    }
    Ok(map)
}

fn url(name: &'static str, value: &str) -> Result<String, ConfigError> {
    if value.starts_with("https://") || value.starts_with("http://") {
        Ok(value.to_owned())
    } else {
        Err(ConfigError::Invalid {
            name,
            reason: "it must start with http:// or https://".into(),
        })
    }
}

fn number<T: FromStr>(
    get: &impl Fn(&str) -> Option<String>,
    name: &'static str,
    default: T,
) -> Result<T, ConfigError> {
    get(name).map_or(Ok(default), |v| {
        v.parse().map_err(|_| ConfigError::Invalid {
            name,
            reason: format!("\"{v}\" is not a number"),
        })
    })
}

fn positive(
    get: &impl Fn(&str) -> Option<String>,
    name: &'static str,
    default: u32,
) -> Result<u32, ConfigError> {
    match number(get, name, default)? {
        0 => Err(ConfigError::Invalid {
            name,
            reason: "it must be at least 1".into(),
        }),
        n => Ok(n),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn config(pairs: &[(&str, &str)]) -> Result<Config, ConfigError> {
        let env: HashMap<String, String> = pairs
            .iter()
            .map(|(k, v)| ((*k).to_owned(), (*v).to_owned()))
            .collect();
        Config::from_lookup(|k| env.get(k).cloned())
    }

    const PRIMARY: [(&str, &str); 3] = [
        ("LLM_BASE_URL", "https://api.example.com/v1/"),
        ("LLM_MODEL", "open-model"),
        ("LLM_API_KEY", "sk-secret"),
    ];

    #[test]
    fn needs_a_primary_provider() {
        assert!(matches!(
            config(&[]),
            Err(ConfigError::Missing("LLM_BASE_URL"))
        ));
        assert!(matches!(
            config(&[("LLM_BASE_URL", "https://api.example.com/v1")]),
            Err(ConfigError::Missing("LLM_MODEL"))
        ));
    }

    #[test]
    fn defaults_follow_the_brief() {
        let c = config(&PRIMARY).unwrap();
        assert_eq!(c.port, 8080);
        assert_eq!(c.primary.base_url, "https://api.example.com/v1");
        assert!(c.fallback.is_none());
        assert_eq!(c.context_url.as_deref(), Some(DEFAULT_CONTEXT_URL));
        assert_eq!(c.allowed_origins, DEFAULT_ORIGINS);
        assert_eq!(c.trusted_proxy_hops, 0);
        assert_eq!(c.limits.max_turns, 6);
        assert_eq!(c.limits.max_message_chars, 400);
        assert_eq!(c.limits.max_output_tokens, 300);
        assert_eq!(c.limits.upstream_timeout, Duration::from_secs(20));
    }

    #[test]
    fn never_prints_the_key() {
        let c = config(&PRIMARY).unwrap();
        let printed = format!("{c:?}");
        assert!(!printed.contains("sk-secret"));
        assert_eq!(c.primary.api_key.unwrap().expose(), "sk-secret");
    }

    #[test]
    fn reads_the_fallback_and_extra_body() {
        let mut env = PRIMARY.to_vec();
        env.extend([
            ("FALLBACK_BASE_URL", "https://openrouter.ai/api/v1"),
            ("FALLBACK_MODEL", "z-ai/glm-5.3:free"),
            ("FALLBACK_EXTRA_BODY", r#"{"reasoning":{"enabled":false}}"#),
            ("CONTEXT_URL", ""),
            (
                "ALLOWED_ORIGINS",
                "https://a.example, http://localhost:4173",
            ),
        ]);
        let c = config(&env).unwrap();
        let f = c.fallback.unwrap();
        assert_eq!(f.model, "z-ai/glm-5.3:free");
        assert!(f.api_key.is_none());
        assert_eq!(f.extra_body["reasoning"]["enabled"], false);
        assert!(c.context_url.is_none());
        assert_eq!(
            c.allowed_origins,
            ["https://a.example", "http://localhost:4173"]
        );
    }

    #[test]
    fn refuses_extra_body_that_would_lift_a_guardrail() {
        let mut env = PRIMARY.to_vec();
        env.push(("LLM_EXTRA_BODY", r#"{"max_tokens":4000}"#));
        assert!(matches!(
            config(&env),
            Err(ConfigError::Invalid {
                name: "LLM_EXTRA_BODY",
                ..
            })
        ));
        env.pop();
        env.push(("LLM_EXTRA_BODY", r#"{"tools":[]}"#));
        assert!(config(&env).is_err());
        env.pop();
        env.push(("LLM_EXTRA_BODY", "[1]"));
        assert!(config(&env).is_err());
    }

    #[test]
    fn refuses_a_half_set_fallback_and_bad_numbers() {
        let mut env = PRIMARY.to_vec();
        env.push(("FALLBACK_MODEL", "m"));
        assert!(matches!(
            config(&env),
            Err(ConfigError::Missing("FALLBACK_BASE_URL"))
        ));
        let mut env = PRIMARY.to_vec();
        env.push(("RATE_PER_IP_PER_MINUTE", "0"));
        assert!(config(&env).is_err());
        let mut env = PRIMARY.to_vec();
        env.push(("PORT", "eighty"));
        assert!(config(&env).is_err());
    }
}
