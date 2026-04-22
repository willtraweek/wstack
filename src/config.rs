use std::{
    net::SocketAddr,
    path::{Path, PathBuf},
};

use serde::Deserialize;
use thiserror::Error;

#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Config {
    pub database_url: String,
    pub api_key: String,
    pub registry: RegistryConfig,
    #[serde(default)]
    pub server: ServerConfig,
}

impl Config {
    pub fn load(path: impl AsRef<Path>) -> Result<Self, ConfigError> {
        let raw = std::fs::read_to_string(path)?;
        Self::from_toml(&raw)
    }

    pub fn from_toml(raw: &str) -> Result<Self, ConfigError> {
        let config: Self = toml::from_str(raw)?;
        config.validate()?;
        Ok(config)
    }

    fn validate(&self) -> Result<(), ConfigError> {
        if self.api_key.trim().is_empty() {
            return Err(ConfigError::EmptyField("api_key"));
        }

        if self.database_url.trim().is_empty() {
            return Err(ConfigError::EmptyField("database_url"));
        }

        if self.registry.repo_root.as_os_str().is_empty() {
            return Err(ConfigError::EmptyField("registry.repo_root"));
        }

        Ok(())
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct RegistryConfig {
    pub repo_root: PathBuf,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct ServerConfig {
    pub bind_addr: SocketAddr,
}

impl Default for ServerConfig {
    fn default() -> Self {
        Self {
            bind_addr: "127.0.0.1:3000"
                .parse()
                .expect("default bind addr is valid"),
        }
    }
}

#[derive(Debug, Error)]
pub enum ConfigError {
    #[error("failed to read config: {0}")]
    Io(#[from] std::io::Error),
    #[error("failed to parse config: {0}")]
    Parse(#[from] toml::de::Error),
    #[error("config field `{0}` must not be empty")]
    EmptyField(&'static str),
}

#[cfg(test)]
mod tests {
    use tempfile::tempdir;

    use super::{Config, ConfigError};

    fn valid_toml() -> String {
        r#"
            database_url = "postgresql://localhost/skill_registry"
            api_key = "bootstrap-token"

            [registry]
            repo_root = "/tmp/skill-registry"
        "#
        .to_string()
    }

    #[test]
    fn load_reports_missing_file() {
        let temp = tempdir().unwrap();
        let missing = temp.path().join("missing.toml");
        let err = Config::load(&missing).unwrap_err();
        assert!(matches!(err, ConfigError::Io(_)));
    }

    #[test]
    fn load_reports_malformed_toml() {
        let err = Config::from_toml("database_url = [").unwrap_err();
        assert!(matches!(err, ConfigError::Parse(_)));
    }

    #[test]
    fn load_rejects_unknown_fields() {
        let raw = format!("{}\nunknown = \"surprise\"\n", valid_toml());
        let err = Config::from_toml(&raw).unwrap_err();
        let message = err.to_string();
        assert!(message.contains("unknown field"));
        assert!(message.contains("unknown"));
    }

    #[test]
    fn load_requires_database_url() {
        let raw = r#"
            api_key = "bootstrap-token"

            [registry]
            repo_root = "/tmp/skill-registry"
        "#;
        let err = Config::from_toml(raw).unwrap_err();
        let message = err.to_string();
        assert!(message.contains("database_url"));
    }

    #[test]
    fn load_rejects_empty_api_key() {
        let raw = r#"
            database_url = "postgresql://localhost/skill_registry"
            api_key = "   "

            [registry]
            repo_root = "/tmp/skill-registry"
        "#;
        let err = Config::from_toml(raw).unwrap_err();
        assert!(matches!(err, ConfigError::EmptyField("api_key")));
    }
}
