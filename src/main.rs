use std::{error::Error, path::PathBuf};

use clap::Parser;
use skill_registry::{build_app, config::Config};
use tracing_subscriber::{fmt, EnvFilter};

#[derive(Debug, Parser)]
#[command(name = "skill-registry")]
#[command(about = "Serve skill definitions to coding agents")]
struct Args {
    #[arg(short, long, default_value = "config.toml")]
    config: PathBuf,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn Error>> {
    fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();

    let args = Args::parse();
    let config = Config::load(&args.config)?;
    let bind_addr = config.server.bind_addr;
    let app = build_app(config)?;

    let listener = tokio::net::TcpListener::bind(bind_addr).await?;
    tracing::info!(%bind_addr, config = %args.config.display(), "skill-registry listening");
    axum::serve(listener, app).await?;

    Ok(())
}
