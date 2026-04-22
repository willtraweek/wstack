pub mod config;
pub mod http;
pub mod readiness;

use std::sync::Arc;

use axum::Router;

use crate::{
    config::Config,
    http::{router, AppState},
    readiness::SqlxReadiness,
};

pub fn build_app(config: Config) -> Result<Router, sqlx::Error> {
    let readiness = Arc::new(SqlxReadiness::from_database_url(&config.database_url)?);
    let state = AppState::new(config, readiness);
    Ok(router(state))
}
