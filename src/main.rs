use std::{fmt, net::SocketAddr, path::PathBuf};

use clap::Parser;
use skill_registry::{
    build_app,
    config::{Config, ConfigError},
    StartupError,
};
use thiserror::Error;
use tokio::signal::{
    self,
    unix::{signal, SignalKind},
};
use tracing_subscriber::{fmt as tracing_fmt, EnvFilter};

#[derive(Debug, Parser)]
#[command(name = "skill-registry")]
#[command(about = "Serve skill definitions to coding agents")]
struct Args {
    #[arg(short, long, default_value = "config.toml")]
    config: PathBuf,
}

#[derive(Error)]
enum MainError {
    #[error("failed to load config")]
    Config(#[source] ConfigError),
    #[error("failed to start service")]
    Startup(#[source] StartupError),
    #[error("failed to bind {addr}")]
    Bind {
        addr: SocketAddr,
        #[source]
        source: std::io::Error,
    },
    #[error("server exited with error")]
    Serve(#[source] std::io::Error),
}

impl fmt::Debug for MainError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self)
    }
}

#[tokio::main]
async fn main() -> Result<(), MainError> {
    tracing_fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();

    let args = Args::parse();
    let config = Config::load(&args.config).map_err(MainError::Config)?;
    let bind_addr = config.server.bind_addr;
    let app = build_app(config).await.map_err(MainError::Startup)?;

    let listener = tokio::net::TcpListener::bind(bind_addr)
        .await
        .map_err(|source| MainError::Bind {
            addr: bind_addr,
            source,
        })?;
    tracing::info!(%bind_addr, config = %args.config.display(), "skill-registry listening");
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .map_err(MainError::Serve)?;

    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        signal::ctrl_c()
            .await
            .expect("failed to install ctrl_c handler");
    };

    let terminate = async {
        signal(SignalKind::terminate())
            .expect("failed to install SIGTERM handler")
            .recv()
            .await;
    };

    tokio::select! {
        _ = ctrl_c => {
            tracing::info!("ctrl_c received, shutting down");
        }
        _ = terminate => {
            tracing::info!("SIGTERM received, shutting down");
        }
    }
}
