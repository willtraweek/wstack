use std::{path::PathBuf, sync::Arc};

use axum::{
    extract::State,
    http::StatusCode,
    routing::get,
    Router,
};
use tracing::warn;

use crate::{config::Config, readiness::ReadinessCheck};

#[derive(Clone)]
pub struct AppState {
    config: Arc<Config>,
    readiness: Arc<dyn ReadinessCheck>,
}

impl AppState {
    pub fn new(config: Config, readiness: Arc<dyn ReadinessCheck>) -> Self {
        Self {
            config: Arc::new(config),
            readiness,
        }
    }

    fn repo_root(&self) -> PathBuf {
        self.config.registry.repo_root.clone()
    }
}

pub fn router(state: AppState) -> Router {
    Router::new()
        .route("/healthz", get(healthz))
        .route("/readyz", get(readyz))
        .with_state(state)
}

async fn healthz() -> (StatusCode, &'static str) {
    (StatusCode::OK, "ok")
}

async fn readyz(State(state): State<AppState>) -> (StatusCode, &'static str) {
    if let Err(err) = state.readiness.check_database().await {
        warn!(error = %err, "database readiness check failed");
        return (StatusCode::SERVICE_UNAVAILABLE, "not ready");
    }

    if let Err(err) = state.readiness.check_repo_root(&state.repo_root()).await {
        warn!(error = %err, "repo root readiness check failed");
        return (StatusCode::SERVICE_UNAVAILABLE, "not ready");
    }

    (StatusCode::OK, "ready")
}

#[cfg(test)]
mod tests {
    use std::{path::Path, sync::Arc};

    use async_trait::async_trait;
    use axum::{
        body::Body,
        http::{Request, StatusCode},
        Router,
    };
    use sqlx::Error as SqlxError;
    use tempfile::tempdir;
    use tower::util::ServiceExt;

    use crate::{
        config::{Config, RegistryConfig, SecretString, ServerConfig},
        readiness::{ReadinessCheck, ReadinessError},
    };

    use super::{router, AppState};

    #[derive(Clone)]
    struct FakeReadiness {
        db_ready: bool,
        repo_ready: bool,
    }

    #[async_trait]
    impl ReadinessCheck for FakeReadiness {
        async fn check_database(&self) -> Result<(), ReadinessError> {
            if self.db_ready {
                Ok(())
            } else {
                Err(ReadinessError::Database(SqlxError::PoolClosed))
            }
        }

        async fn check_repo_root(&self, _repo_root: &Path) -> Result<(), ReadinessError> {
            if self.repo_ready {
                Ok(())
            } else {
                Err(ReadinessError::RepoRoot(std::io::Error::new(
                    std::io::ErrorKind::NotFound,
                    "missing repo root",
                )))
            }
        }
    }

    fn config() -> Config {
        let repo_root = tempdir().unwrap().keep();

        Config {
            database_url: SecretString::new("postgresql://localhost/skill_registry"),
            api_key: SecretString::new("bootstrap-token"),
            registry: RegistryConfig { repo_root },
            server: ServerConfig::default(),
        }
    }

    fn app(db_ready: bool, repo_ready: bool) -> Router {
        let readiness = Arc::new(FakeReadiness {
            db_ready,
            repo_ready,
        });
        router(AppState::new(config(), readiness))
    }

    #[tokio::test]
    async fn healthz_always_returns_ok() {
        let response = app(true, true)
            .oneshot(
                Request::builder()
                    .uri("/healthz")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::OK);
    }

    #[tokio::test]
    async fn readyz_returns_ok_when_db_and_repo_are_ready() {
        let response = app(true, true)
            .oneshot(
                Request::builder()
                    .uri("/readyz")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::OK);
    }

    #[tokio::test]
    async fn readyz_returns_service_unavailable_when_db_is_down() {
        let response = app(false, true)
            .oneshot(
                Request::builder()
                    .uri("/readyz")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::SERVICE_UNAVAILABLE);
    }

    #[tokio::test]
    async fn readyz_returns_service_unavailable_when_repo_root_is_missing() {
        let response = app(true, false)
            .oneshot(
                Request::builder()
                    .uri("/readyz")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::SERVICE_UNAVAILABLE);
    }
}
