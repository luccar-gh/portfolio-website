//! luccar.me chat service. See README.md.

pub mod config;
pub mod context;
pub mod http;
pub mod limit;
pub mod openapi;
pub mod prompt;
pub mod provider;
pub mod text;

use std::{future::Future, net::SocketAddr};

use tokio::net::TcpListener;

pub use http::{App, AppState, router};

/// Serves the app until `shutdown` resolves, then lets open answers finish.
pub async fn serve(
    listener: TcpListener,
    state: AppState,
    shutdown: impl Future<Output = ()> + Send + 'static,
) -> std::io::Result<()> {
    axum::serve(
        listener,
        router(state).into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown)
    .await
}
