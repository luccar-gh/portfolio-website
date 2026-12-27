use std::process::ExitCode;

use chat_service::{App, config::Config, context, openapi, provider, serve};
use tokio::net::TcpListener;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> ExitCode {
    if std::env::args().nth(1).as_deref() == Some("openapi") {
        println!("{}", openapi::json());
        return ExitCode::SUCCESS;
    }

    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .with_ansi(false)
        .with_target(false)
        .init();

    match run().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            tracing::error!(%error, "stopped");
            ExitCode::FAILURE
        }
    }
}

async fn run() -> Result<(), String> {
    let config = Config::from_env().map_err(|e| e.to_string())?;
    let client = provider::http_client().map_err(|e| format!("HTTP client, {e}"))?;

    let context = context::load(&client, config.context_url.as_deref()).await;
    tracing::info!(source = ?context.source, bytes = context.text.len(), "context loaded");

    let port = config.port;
    let state = App::new(config, context, client)?;
    let listener = TcpListener::bind(("0.0.0.0", port))
        .await
        .map_err(|e| format!("port {port}, {e}"))?;
    tracing::info!(port, "listening");
    serve(listener, state, shutdown())
        .await
        .map_err(|e| e.to_string())
}

/// Cloud Run sends SIGTERM before it stops an instance.
async fn shutdown() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            Ok(mut signal) => {
                signal.recv().await;
            }
            Err(_) => std::future::pending::<()>().await,
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();
    tokio::select! {
        () = ctrl_c => {},
        () = terminate => {},
    }
    tracing::info!("shutting down");
}
