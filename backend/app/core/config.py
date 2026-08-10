from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

from pydantic_settings import BaseSettings, SettingsConfigDict

from pydantic import Field, SecretStr, model_validator

BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "ARGOS API"
    app_version: str = "0.1.0"
    environment: str = "development"
    debug: bool = False
    api_prefix: str = "/api"

    database_url: str = "sqlite+aiosqlite:///./argos.db"
    database_echo: bool = False

    sqlite_wal_enabled: bool = True

    sqlite_busy_timeout_ms: int = Field(
        default=5000,
        ge=100,
        le=60000,
    )

    routeros_ca_file: str = "certs/routeros-ca.pem"
    routeros_socket_timeout_seconds: float = 5.0

    cors_origins: list[str] = [
        "http://localhost:5173",
    ]

    management_networks: list[str] = [
        "10.200.0.0/16",
    ]

    allowed_router_api_ports: list[int] = [
        8729,
    ]

    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    credential_encryption_key: SecretStr

    session_cookie_name: str = "argos_session"
    csrf_cookie_name: str = "argos_csrf"
    session_cookie_secure: bool = True
    session_absolute_timeout_hours: int = Field(
        default=12,
        ge=1,
        le=168,
    )
    session_idle_timeout_minutes: int = Field(
        default=30,
        ge=5,
        le=1440,
    )
    session_touch_interval_seconds: int = Field(
        default=60,
        ge=10,
        le=3600,
    )
    login_max_failed_attempts: int = Field(
        default=5,
        ge=3,
        le=20,
    )
    login_lockout_minutes: int = Field(
        default=15,
        ge=1,
        le=1440,
    )

    max_concurrent_router_checks: int = Field(
        default=20,
        ge=1,
        le=100,
    )

    poll_interval_seconds: int = Field(
        default=60,
        ge=10,
        le=3600,
    )

    poll_batch_size: int = Field(
        default=20,
        ge=1,
        le=100,
    )

    poll_scheduler_tick_seconds: float = Field(
        default=1.0,
        ge=0.1,
        le=60.0,
    )

    poll_lease_seconds: int = Field(
        default=120,
        ge=10,
        le=3600,
    )

    poll_max_backoff_seconds: int = Field(
        default=900,
        ge=60,
        le=86400,
    )

    poll_initial_stagger_seconds: int = Field(
        default=60,
        ge=0,
        le=3600,
    )

    poller_heartbeat_interval_seconds: int = Field(
        default=10,
        ge=1,
        le=300,
    )

    poller_heartbeat_stale_seconds: int = Field(
        default=30,
        ge=5,
        le=900,
    )

    alert_cpu_threshold_percent: float = Field(
        default=85.0, ge=1.0, le=100.0
    )
    alert_memory_threshold_percent: float = Field(
        default=90.0, ge=1.0, le=100.0
    )
    alert_consecutive_failures_threshold: int = Field(
        default=3, ge=1, le=100
    )
    alert_certificate_expiry_days: int = Field(
        default=30, ge=1, le=365
    )
    routeros_minimum_version: str = Field(
        default="7.20", pattern=r"^\d+\.\d+(?:\.\d+)?$"
    )

    metrics_retention_days: int = Field(default=30, ge=1, le=365)
    metrics_max_chart_points: int = Field(default=240, ge=24, le=1000)
    wireguard_active_handshake_seconds: int = Field(
        default=180, ge=30, le=86400
    )

    alert_webhook_url: str | None = None
    alert_webhook_secret: SecretStr | None = None
    alert_webhook_timeout_seconds: float = Field(
        default=5.0, ge=1.0, le=30.0
    )
    alert_webhook_max_attempts: int = Field(default=5, ge=1, le=20)
    alert_webhook_batch_size: int = Field(default=20, ge=1, le=100)
    alert_webhook_tick_seconds: float = Field(
        default=5.0, ge=1.0, le=300.0
    )

    polling_enabled: bool = True
    log_level: str = "INFO"

    @model_validator(mode="after")
    def validate_poller_heartbeat_window(self) -> "Settings":
        """Validate timing relationships between runtime settings."""

        if (
            self.poller_heartbeat_stale_seconds
            <= self.poller_heartbeat_interval_seconds
        ):
            raise ValueError(
                "POLLER_HEARTBEAT_STALE_SECONDS must be "
                "greater than POLLER_HEARTBEAT_INTERVAL_SECONDS."
            )

        if (
            self.session_touch_interval_seconds
            >= self.session_idle_timeout_minutes * 60
        ):
            raise ValueError(
                "SESSION_TOUCH_INTERVAL_SECONDS must be shorter "
                "than SESSION_IDLE_TIMEOUT_MINUTES."
            )

        if self.alert_webhook_url and (
            self.alert_webhook_secret is None
            or not self.alert_webhook_secret.get_secret_value().strip()
        ):
            raise ValueError(
                "ALERT_WEBHOOK_SECRET is required when "
                "ALERT_WEBHOOK_URL is configured."
            )

        if self.alert_webhook_url:
            parsed_webhook = urlsplit(self.alert_webhook_url)
            if (
                parsed_webhook.hostname is None
                or parsed_webhook.username is not None
                or parsed_webhook.password is not None
            ):
                raise ValueError(
                    "ALERT_WEBHOOK_URL must be an absolute URL without "
                    "embedded credentials."
                )
            local_hosts = {"localhost", "127.0.0.1", "::1"}
            is_local_development = (
                self.environment in {"development", "test"}
                and parsed_webhook.hostname in local_hosts
            )
            if parsed_webhook.scheme != "https" and not (
                parsed_webhook.scheme == "http" and is_local_development
            ):
                raise ValueError(
                    "ALERT_WEBHOOK_URL must use HTTPS outside local "
                    "development."
                )

        return self


@lru_cache
def get_settings() -> Settings:
    """Return a cached application settings instance."""

    return Settings()


settings = get_settings()
