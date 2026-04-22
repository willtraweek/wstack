use std::{path::Path, str::FromStr, time::Duration};

use async_trait::async_trait;
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool,
};
use thiserror::Error;

pub const READYZ_CHECK_TIMEOUT: Duration = Duration::from_secs(2);
pub const POOL_MAX_CONNECTIONS: u32 = 8;
pub const POOL_ACQUIRE_TIMEOUT: Duration = Duration::from_secs(3);

#[derive(Debug, Error)]
pub enum ReadinessError {
    #[error("database check failed: {0}")]
    Database(#[from] sqlx::Error),
    #[error("repo root check failed: {0}")]
    RepoRoot(#[from] std::io::Error),
    #[error("readiness check timed out after {:?}", READYZ_CHECK_TIMEOUT)]
    Timeout,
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
        let pool = PgPoolOptions::new()
            .max_connections(POOL_MAX_CONNECTIONS)
            .acquire_timeout(POOL_ACQUIRE_TIMEOUT)
            .connect_lazy_with(options);
        Ok(Self { pool })
    }
}

#[async_trait]
impl ReadinessCheck for SqlxReadiness {
    async fn check_database(&self) -> Result<(), ReadinessError> {
        let query = sqlx::query_scalar::<_, i32>("SELECT 1").fetch_one(&self.pool);
        match tokio::time::timeout(READYZ_CHECK_TIMEOUT, query).await {
            Ok(Ok(_)) => Ok(()),
            Ok(Err(err)) => Err(err.into()),
            Err(_) => Err(ReadinessError::Timeout),
        }
    }

    async fn check_repo_root(&self, repo_root: &Path) -> Result<(), ReadinessError> {
        let probe = tokio::fs::metadata(repo_root);
        let metadata = tokio::time::timeout(READYZ_CHECK_TIMEOUT, probe)
            .await
            .map_err(|_| ReadinessError::Timeout)??;
        if !metadata.is_dir() {
            return Err(ReadinessError::RepoRoot(std::io::Error::new(
                std::io::ErrorKind::NotADirectory,
                format!("repo root is not a directory: {}", repo_root.display()),
            )));
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use tempfile::tempdir;
    use tokio::fs;

    use super::{ReadinessCheck, ReadinessError, SqlxReadiness};

    fn readiness() -> SqlxReadiness {
        SqlxReadiness::from_database_url("postgresql://localhost/skill_registry")
            .expect("connect options parse")
    }

    #[tokio::test]
    async fn check_repo_root_accepts_existing_directory() {
        let dir = tempdir().unwrap();
        readiness().check_repo_root(dir.path()).await.unwrap();
    }

    #[tokio::test]
    async fn check_repo_root_rejects_missing_path() {
        let dir = tempdir().unwrap();
        let missing = dir.path().join("does-not-exist");
        let err = readiness().check_repo_root(&missing).await.unwrap_err();
        assert!(matches!(err, ReadinessError::RepoRoot(_)));
    }

    #[tokio::test]
    async fn check_repo_root_rejects_regular_file() {
        let dir = tempdir().unwrap();
        let file = dir.path().join("registry");
        fs::write(&file, b"not a directory").await.unwrap();
        let err = readiness().check_repo_root(&file).await.unwrap_err();
        assert!(matches!(err, ReadinessError::RepoRoot(_)));
    }
}
