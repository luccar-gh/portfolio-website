//! The API contract, generated from the Rust types. `openapi.json` is its committed copy;
//! a test fails when the two differ. Regenerate with `cargo run -- openapi > openapi.json`.

use utoipa::OpenApi;

use crate::{context::ContextSource, http};

#[derive(OpenApi)]
#[openapi(
    info(
        title = "luccar.me chat",
        description = "Answers questions about Carlos Lucero from the site's llms.txt, with an open model. \
Short answers, streamed. No accounts, no tools, no stored messages."
    ),
    paths(http::chat, http::health),
    components(schemas(
        http::ChatRequest,
        http::ChatMessage,
        http::Role,
        http::ErrorBody,
        http::Health,
        ContextSource
    ))
)]
pub struct ApiDoc;

pub fn json() -> String {
    ApiDoc::openapi()
        .to_pretty_json()
        .expect("the OpenAPI document serializes")
}
