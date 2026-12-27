//! Loading the context at startup: the live file when it is good, the embedded copy otherwise.

use axum::{Router, http::StatusCode, routing::get};
use chat_service::{
    context::{self, ContextSource, EMBEDDED},
    provider::http_client,
};
use tokio::net::TcpListener;

async fn site() -> String {
    let good = format!(
        "# Carlos Lucero\n\n{}\n- Email: live@example.com\n",
        "Fresh line.\n".repeat(30)
    );
    let app = Router::new()
        .route("/llms.txt", get(move || async move { good }))
        .route(
            "/soft-404",
            get(|| async { "<!doctype html><html><body>Not found</body></html>".repeat(10) }),
        )
        .route(
            "/missing",
            get(|| async { (StatusCode::NOT_FOUND, "Not found") }),
        )
        .route(
            "/huge",
            get(|| async { format!("# Big\n{}", "x".repeat(100 * 1024)) }),
        );
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await });
    format!("http://{addr}")
}

#[tokio::test]
async fn uses_the_live_file_when_it_is_good() {
    let base = site().await;
    let url = format!("{base}/llms.txt");
    let c = context::load(&http_client().unwrap(), Some(url.as_str())).await;
    assert_eq!(c.source, ContextSource::Fetched);
    assert_eq!(c.email(), Some("live@example.com"));
}

#[tokio::test]
async fn falls_back_to_the_embedded_copy() {
    let base = site().await;
    let client = http_client().unwrap();
    for path in ["/missing", "/soft-404", "/huge"] {
        let url = format!("{base}{path}");
        let c = context::load(&client, Some(url.as_str())).await;
        assert_eq!(c.source, ContextSource::Embedded, "{path}");
        assert_eq!(c.text, EMBEDDED);
    }
    // nothing listens on port 9 on a test machine
    let c = context::load(&client, Some("http://127.0.0.1:9/llms.txt")).await;
    assert_eq!(c.source, ContextSource::Embedded);
    let c = context::load(&client, None).await;
    assert_eq!(c.source, ContextSource::Embedded);
}
