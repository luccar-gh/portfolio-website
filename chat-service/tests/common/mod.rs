//! A mock OpenAI-compatible provider and a helper to run the service against it.
#![allow(dead_code)]

use std::{
    collections::HashMap,
    convert::Infallible,
    future::pending,
    sync::{
        Arc, Mutex,
        atomic::{AtomicUsize, Ordering},
    },
    time::Duration,
};

use axum::{
    Json, Router,
    body::{Body, Bytes},
    extract::State,
    http::{HeaderMap, StatusCode, header::AUTHORIZATION},
    response::{IntoResponse, Response},
    routing::post,
};
use chat_service::{App, config::Config, context::Context, provider::http_client, serve};
use serde_json::{Value, json};
use tokio::net::TcpListener;

#[derive(Clone)]
pub enum Reply {
    /// Streams these pieces, then `[DONE]`.
    Stream(Vec<&'static str>),
    /// The same, with CRLF line endings.
    StreamCrlf(Vec<&'static str>),
    /// Streams these pieces, then an error chunk.
    StreamThenError(Vec<&'static str>),
    /// Answers with this status and an error body.
    Status(u16),
    /// Never answers.
    Hang,
}

#[derive(Default)]
pub struct Seen {
    pub bodies: Vec<Value>,
    pub auth: Vec<Option<String>>,
}

#[derive(Clone)]
pub struct Mock {
    pub base_url: String,
    hits: Arc<AtomicUsize>,
    seen: Arc<Mutex<Seen>>,
}

impl Mock {
    pub fn hits(&self) -> usize {
        self.hits.load(Ordering::SeqCst)
    }
    pub fn last_body(&self) -> Value {
        self.seen
            .lock()
            .unwrap()
            .bodies
            .last()
            .cloned()
            .expect("the provider was called")
    }
    pub fn last_auth(&self) -> Option<String> {
        self.seen.lock().unwrap().auth.last().cloned().flatten()
    }
}

type MockState = (Reply, Arc<AtomicUsize>, Arc<Mutex<Seen>>);

pub async fn provider(reply: Reply) -> Mock {
    let hits = Arc::new(AtomicUsize::new(0));
    let seen = Arc::new(Mutex::new(Seen::default()));
    let app = Router::new()
        .route("/v1/chat/completions", post(completions))
        .with_state((reply, hits.clone(), seen.clone()));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await });
    Mock {
        base_url: format!("http://{addr}/v1"),
        hits,
        seen,
    }
}

async fn completions(
    State((reply, hits, seen)): State<MockState>,
    headers: HeaderMap,
    Json(body): Json<Value>,
) -> Response {
    hits.fetch_add(1, Ordering::SeqCst);
    {
        let mut seen = seen.lock().unwrap();
        seen.bodies.push(body);
        seen.auth.push(
            headers
                .get(AUTHORIZATION)
                .and_then(|v| v.to_str().ok())
                .map(str::to_owned),
        );
    }
    match reply {
        Reply::Hang => {
            pending::<()>().await;
            unreachable!()
        }
        Reply::Status(code) => (
            StatusCode::from_u16(code).unwrap(),
            Json(json!({ "error": { "message": "mock failure", "code": code } })),
        )
            .into_response(),
        Reply::Stream(pieces) => sse(frames(&pieces, "\n", true)),
        Reply::StreamCrlf(pieces) => sse(frames(&pieces, "\r\n", true)),
        Reply::StreamThenError(pieces) => {
            let mut f = frames(&pieces, "\n", false);
            f.push("data: {\"error\":{\"message\":\"overloaded\",\"code\":502}}\n\n".into());
            sse(f)
        }
    }
}

fn frames(pieces: &[&str], nl: &str, done: bool) -> Vec<String> {
    let chunk = |delta: Value, finish: Value| {
        let c = json!({
            "id": "chatcmpl-mock",
            "object": "chat.completion.chunk",
            "choices": [{ "index": 0, "delta": delta, "finish_reason": finish }]
        });
        format!("data: {c}{nl}{nl}")
    };
    // what OpenRouter sends while it waits for the model
    let mut out = vec![format!(": OPENROUTER PROCESSING{nl}{nl}")];
    out.push(chunk(
        json!({ "role": "assistant", "content": "" }),
        Value::Null,
    ));
    out.extend(
        pieces
            .iter()
            .map(|p| chunk(json!({ "content": p }), Value::Null)),
    );
    if done {
        out.push(chunk(json!({}), json!("stop")));
        out.push(format!("data: [DONE]{nl}{nl}"));
    }
    out
}

/// Streams the frames, split at odd places to exercise the reader's buffering.
fn sse(frames: Vec<String>) -> Response {
    let bytes = frames.concat().into_bytes();
    let parts: Vec<Bytes> = bytes.chunks(7).map(Bytes::copy_from_slice).collect();
    let stream = futures_util::stream::unfold(parts.into_iter(), |mut parts| async move {
        let part = parts.next()?;
        tokio::time::sleep(Duration::from_millis(1)).await;
        Some((Ok::<_, Infallible>(part), parts))
    });
    Response::builder()
        .header("content-type", "text/event-stream")
        .body(Body::from_stream(stream))
        .unwrap()
}

/// Runs the service against `primary` and `fallback`, with the embedded context.
pub async fn service(
    primary: &Mock,
    fallback: Option<&Mock>,
    tweak: impl FnOnce(&mut Config),
) -> String {
    let mut env: HashMap<&str, String> = HashMap::from([
        ("LLM_BASE_URL", primary.base_url.clone()),
        ("LLM_MODEL", "primary-model".into()),
        ("LLM_API_KEY", "primary-key".into()),
        ("CONTEXT_URL", String::new()),
    ]);
    if let Some(fallback) = fallback {
        env.insert("FALLBACK_BASE_URL", fallback.base_url.clone());
        env.insert("FALLBACK_MODEL", "fallback-model".into());
        env.insert(
            "FALLBACK_EXTRA_BODY",
            r#"{"reasoning":{"enabled":false}}"#.into(),
        );
    }
    let mut config = Config::from_lookup(|k| env.get(k).cloned()).unwrap();
    tweak(&mut config);
    let state = App::new(config, Context::embedded(), http_client().unwrap()).unwrap();
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(serve(listener, state, pending()));
    format!("http://{addr}")
}

pub fn question(q: &str) -> Value {
    json!({ "messages": [{ "role": "user", "content": q }] })
}

/// The events of an SSE body, each one's data lines joined with \n, and whether it ended with [DONE].
pub fn events(body: &str) -> (Vec<String>, bool) {
    let mut out = Vec::new();
    for block in body.split("\n\n").filter(|b| !b.is_empty()) {
        let data: Vec<&str> = block
            .lines()
            .filter_map(|l| l.strip_prefix("data:"))
            .map(|d| d.strip_prefix(' ').unwrap_or(d))
            .collect();
        if data == ["[DONE]"] {
            return (out, true);
        }
        out.push(data.join("\n"));
    }
    (out, false)
}
