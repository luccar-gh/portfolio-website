//! The committed openapi.json must match what the code generates.

#[test]
fn openapi_json_is_current() {
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/openapi.json");
    let committed = std::fs::read_to_string(path).unwrap_or_default();
    let generated = chat_service::openapi::json();
    assert!(
        committed.trim() == generated.trim(),
        "openapi.json is out of date. Run `cargo run -- openapi > openapi.json`."
    );
}

#[test]
fn openapi_describes_the_stream_and_the_limits() {
    let doc: serde_json::Value = serde_json::from_str(&chat_service::openapi::json()).unwrap();
    assert!(doc["openapi"].as_str().unwrap().starts_with("3.1"));
    let chat = &doc["paths"]["/chat"]["post"];
    assert!(chat["responses"]["200"]["content"]["text/event-stream"].is_object());
    for status in ["400", "403", "413", "415", "429", "503"] {
        assert!(chat["responses"][status].is_object(), "{status}");
    }
    assert!(doc["paths"]["/health"]["get"].is_object());
}
