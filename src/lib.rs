pub mod config;
pub mod http;
pub mod readiness;

use std::{fmt, sync::Arc};

use axum::Router;
use thiserror::Error;

use crate::{
    config::Config,
    http::{router, AppState},
    readiness::{ReadinessCheck, ReadinessError, SqlxReadiness},
};

#[derive(Error)]
pub enum StartupError {
    #[error("failed to initialize database pool")]
    PoolConfig(#[source] sqlx::Error),
    #[error("database readiness probe failed")]
    DatabaseProbe(#[source] ReadinessError),
}

impl fmt::Debug for StartupError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self)
    }
}

pub async fn build_app(config: Config) -> Result<Router, StartupError> {
    let readiness = SqlxReadiness::from_database_url(config.database_url.expose_secret())
        .map_err(StartupError::PoolConfig)?;
    readiness
        .check_database()
        .await
        .map_err(StartupError::DatabaseProbe)?;
    let readiness: Arc<dyn ReadinessCheck> = Arc::new(readiness);
    let state = AppState::new(config, readiness);
    Ok(router(state))
}
