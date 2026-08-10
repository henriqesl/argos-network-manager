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
