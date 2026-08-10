import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_rejects_heartbeat_window_shorter_than_interval() -> None:
    with pytest.raises(
        ValidationError,
        match="POLLER_HEARTBEAT_STALE_SECONDS",
    ):
        Settings(
            credential_encryption_key="test-only-key",
            poller_heartbeat_interval_seconds=30,
            poller_heartbeat_stale_seconds=30,
        )


def test_rejects_session_touch_interval_longer_than_idle_window() -> None:
    with pytest.raises(
        ValidationError,
        match="SESSION_TOUCH_INTERVAL_SECONDS",
    ):
        Settings(
            credential_encryption_key="test-only-key",
            session_idle_timeout_minutes=5,
            session_touch_interval_seconds=300,
        )


def test_rejects_invalid_routeros_minimum_version() -> None:
    with pytest.raises(ValidationError):
        Settings(
            credential_encryption_key="test-only-key",
            routeros_minimum_version="latest",
        )


def test_requires_secret_for_configured_alert_webhook() -> None:
    with pytest.raises(ValidationError, match="ALERT_WEBHOOK_SECRET"):
        Settings(
            credential_encryption_key="test-only-key",
            alert_webhook_url="https://hooks.example.test/argos",
            alert_webhook_secret="",
        )


def test_rejects_plain_http_webhook_in_production() -> None:
    with pytest.raises(ValidationError, match="must use HTTPS"):
        Settings(
            credential_encryption_key="test-only-key",
            environment="production",
            alert_webhook_url="http://hooks.example.test/argos",
            alert_webhook_secret="test-secret",
        )


def test_allows_plain_http_webhook_only_on_local_development() -> None:
    configured = Settings(
        credential_encryption_key="test-only-key",
        environment="development",
        alert_webhook_url="http://127.0.0.1:9000/argos",
        alert_webhook_secret="test-secret",
    )

    assert configured.alert_webhook_url.endswith("/argos")
