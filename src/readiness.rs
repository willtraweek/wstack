use std::{path::Path, str::FromStr};

use async_trait::async_trait;
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool,
};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum ReadinessError {
    #[error("database check failed: {0}")]
    Database(#[from] sqlx::Error),
    #[error("repo root check failed: {0}")]
    RepoRoot(#[from] std::io::Error),
}

#[async_trait]
pub trait ReadinessCheck: Send + Sync {
    async fn check_database(&self) -> Result<(), ReadinessError>;
    async fn check_repo_root(&self, repo_root: &Path) -> Result<(), ReadinessError>;
}

#[derive(Clone)]
pub struct SqlxReadiness {
    pool: PgPool,
}

impl SqlxReadiness {
    pub fn from_database_url(database_url: &str) -> Result<Self, sqlx::Error> {
        let options = PgConnectOptions::from_str(database_url)?;
        let pool = PgPoolOptions::new().connect_lazy_with(options);
        Ok(Self { pool })
    }
}

#[async_trait]
impl ReadinessCheck for SqlxReadiness {
    async fn check_database(&self) -> Result<(), ReadinessError> {
        sqlx::query_scalar::<_, i32>("SELECT 1")
            .fetch_one(&self.pool)
            .await?;
        Ok(())
    }

    async fn check_repo_root(&self, repo_root: &Path) -> Result<(), ReadinessError> {
        tokio::fs::metadata(repo_root).await?;
        Ok(())
    }
}
