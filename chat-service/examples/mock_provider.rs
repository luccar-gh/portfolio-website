//! A stand-in for Groq or OpenRouter, for running the whole chat locally without keys.
//!
//!     cargo run --example mock_provider            # listens on :8081
//!     MOCK_STATUS=429 cargo run --example mock_provider   # always rate-limited
//!
//! It streams a fixed answer word by word, like a real provider. It never echoes the
//! visitor's text, only counts it.

use std::{convert::Infallible, time::Duration};

use axum::{
    Json, Router,
    body::{Body, Bytes},
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::post,
};
use serde_json::{Value, json};
use tokio::net::TcpListener;

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("MOCK_PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8081);
    let app = Router::new().route("/v1/chat/completions", post(completions));
    let listener = TcpListener::bind(("127.0.0.1", port))
        .await
        .expect("port is free");
    println!("mock provider on http://127.0.0.1:{port}/v1");
    axum::serve(listener, app).await.expect("server runs");
}

async fn completions(Json(body): Json<Value>) -> Response {
    if let Some(status) = std::env::var("MOCK_STATUS")
        .ok()
        .and_then(|s| s.parse().ok())
    {
        let status = StatusCode::from_u16(status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
        return (
            status,
            Json(json!({ "error": { "message": "mock failure" } })),
        )
            .into_response();
    }

    let messages = body["messages"].as_array().cloned().unwrap_or_default();
    let context = messages
        .first()
        .and_then(|m| m["content"].as_str())
        .map_or(0, |s| s.chars().count());
    let question = messages
        .last()
        .and_then(|m| m["content"].as_str())
        .map_or(0, |s| s.chars().count());
    let answer = format!(
        "This is the local mock provider, not a model. It got {} messages, a system prompt of {context} characters \
and a question of {question} characters, and streams this sentence word by word.",
        messages.len()
    );

    let mut frames: Vec<String> = answer
        .split_inclusive(' ')
        .map(|word| {
            format!(
                "data: {}\n\n",
                json!({ "choices": [{ "index": 0, "delta": { "content": word } }] })
            )
        })
        .collect();
    frames.push("data: [DONE]\n\n".into());
    let stream = futures_util::stream::unfold(frames.into_iter(), |mut frames| async move {
        let frame = frames.next()?;
        tokio::time::sleep(Duration::from_millis(40)).await;
        Some((Ok::<_, Infallible>(Bytes::from(frame)), frames))
    });
    Response::builder()
        .header("content-type", "text/event-stream")
        .body(Body::from_stream(stream))
        .expect("valid response")
}
