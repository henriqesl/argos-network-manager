from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from app.schemas.router import RouterCreate, RouterResponse


def test_router_create_normalizes_input() -> None:
    router = RouterCreate(
        name=" Matriz ",
        management_ip="10.200.0.21",
        api_port=8729,
        username=" argos-api ",
        password="SecurePassword123!",
    )

    assert router.name == "Matriz"
    assert router.username == "argos-api"
    assert router.management_ip == "10.200.0.21"


def test_router_create_hides_password() -> None:
    router = RouterCreate(
        name="Matriz",
        management_ip="10.200.0.21",
        username="argos-api",
        password="SecurePassword123!",
    )

    assert "SecurePassword123!" not in repr(router)


def test_router_create_rejects_invalid_management_ip() -> None:
    with pytest.raises(ValidationError):
        RouterCreate(
            name="Matriz",
            management_ip="127.0.0.1",
            username="argos-api",
            password="SecurePassword123!",
        )


def test_router_response_exposes_poll_completion_timestamp() -> None:
    finished_at = datetime.now(timezone.utc)
    router_record = SimpleNamespace(
        id=1,
        name="Matriz",
        management_ip="10.200.0.21",
        public_ip=None,
        api_port=8729,
        use_ssl=True,
        is_active=True,
        model="RB5009",
        identity="Matriz",
        routeros_version="7.20",
        certificate_expires_at=finished_at,
        status="online",
        cpu_usage_percent=12.0,
        memory_usage_percent=34.0,
        uptime_seconds=3600,
        last_checked_at=finished_at,
        last_seen_at=finished_at,
        last_poll_finished_at=finished_at,
        last_error=None,
        created_at=finished_at,
        updated_at=finished_at,
        password_ciphertext="must-not-be-exposed",
    )

    response = RouterResponse.model_validate(router_record)
    payload = response.model_dump()

    assert response.last_poll_finished_at == finished_at
    assert "password_ciphertext" not in payload
