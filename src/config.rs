use std::{
    fmt,
    net::SocketAddr,
    path::{Path, PathBuf},
};

use serde::Deserialize;
use thiserror::Error;

#[derive(Clone, Deserialize)]
#[serde(transparent)]
pub struct SecretString(String);

impl SecretString {
    pub fn new(value: impl Into<String>) -> Self {
        Self(value.into())
    }

    pub fn expose_secret(&self) -> &str {
        &self.0
    }
}

impl fmt::Debug for SecretString {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("SecretString(***)")
    }
}

impl From<&str> for SecretString {
    fn from(value: &str) -> Self {
        Self(value.to_string())
    }
}

impl From<String> for SecretString {
    fn from(value: String) -> Self {
        Self(value)
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Config {
    pub database_url: SecretString,
    pub api_key: SecretString,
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
        if self.api_key.expose_secret().trim().is_empty() {
            return Err(ConfigError::EmptyField("api_key"));
        }

        if self.database_url.expose_secret().trim().is_empty() {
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

    #[test]
    fn load_rejects_empty_database_url() {
        let raw = r#"
            database_url = "   "
            api_key = "bootstrap-token"

            [registry]
            repo_root = "/tmp/skill-registry"
        "#;
        let err = Config::from_toml(raw).unwrap_err();
        assert!(matches!(err, ConfigError::EmptyField("database_url")));
    }

    #[test]
    fn load_rejects_empty_repo_root() {
        let raw = r#"
            database_url = "postgresql://localhost/skill_registry"
            api_key = "bootstrap-token"

            [registry]
            repo_root = ""
        "#;
        let err = Config::from_toml(raw).unwrap_err();
        assert!(matches!(err, ConfigError::EmptyField("registry.repo_root")));
    }

    #[test]
    fn server_config_defaults_when_section_absent() {
        let config = Config::from_toml(&valid_toml()).unwrap();
        assert_eq!(config.server.bind_addr.to_string(), "127.0.0.1:3000");
    }

    #[test]
    fn server_config_accepts_custom_bind_addr() {
        let raw = format!("{}\n[server]\nbind_addr = \"0.0.0.0:8080\"\n", valid_toml());
        let config = Config::from_toml(&raw).unwrap();
        assert_eq!(config.server.bind_addr.to_string(), "0.0.0.0:8080");
    }

    #[test]
    fn secret_string_debug_does_not_leak_value() {
        let config = Config::from_toml(&valid_toml()).unwrap();
        let rendered = format!("{:?}", config);
        assert!(!rendered.contains("bootstrap-token"));
        assert!(!rendered.contains("postgresql://localhost"));
        assert!(rendered.contains("SecretString(***)"));
    }
}
