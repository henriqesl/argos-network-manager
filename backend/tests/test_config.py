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
