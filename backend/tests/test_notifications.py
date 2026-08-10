import hashlib
import hmac
import json
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.db.database import Base
from app.models.alert import Alert, AlertSeverity, AlertStatus, AlertType
from app.models.notification import AlertNotification
from app.models.router import Router
from app.repositories.alert import AlertRepository
from app.repositories.notification import AlertNotificationRepository
from app.services.alerts import evaluate_polling_alerts
from app.services.notifications import send_signed_webhook
from app.services.polling import RouterPollingResult
from app.services.routeros import RouterSnapshot


@pytest.mark.anyio
async def test_notification_outbox_retries_then_marks_dead() -> None:
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool
    )
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    now = datetime.now(timezone.utc)
    try:
        async with factory() as session:
            router = Router(
                name="Matriz",
                management_ip="10.200.0.10",
                username="argos",
                password_ciphertext="encrypted",
            )
            session.add(router)
            await session.flush()
            alert = Alert(
                router_id=router.id,
                router_name=router.name,
                alert_type=AlertType.ROUTER_OFFLINE.value,
                severity=AlertSeverity.CRITICAL.value,
                status=AlertStatus.OPEN.value,
                active_slot=1,
                first_triggered_at=now,
                last_triggered_at=now,
            )
            session.add(alert)
            await session.flush()

            repository = AlertNotificationRepository(session)
            notification = await repository.enqueue(
                alert=alert, event_type="opened", occurred_at=now
            )
            payload = json.loads(notification.payload_json)
            assert payload["event"] == "alert.opened"
            assert payload["alert"]["router_name"] == "Matriz"

            await repository.mark_failed(
                notification,
                failed_at=now,
                max_attempts=2,
                error="TimeoutError",
            )
            assert notification.status == "pending"
            assert notification.next_attempt_at > now

            await repository.mark_failed(
                notification,
                failed_at=now,
                max_attempts=2,
                error="TimeoutError",
            )
            assert notification.status == "dead"
            assert notification.attempt_count == 2
    finally:
        await engine.dispose()


def test_webhook_uses_delivery_id_and_hmac_signature(monkeypatch) -> None:
    captured = {}

    class Response:
        status = 204

        def __enter__(self):
            return self

        def __exit__(self, *_: object) -> None:
            return None

    def fake_urlopen(request, timeout):
        captured["request"] = request
        captured["timeout"] = timeout
        return Response()

    monkeypatch.setattr(
        "app.services.notifications.urlopen", fake_urlopen
    )
    payload = '{"event":"alert.opened"}'
    send_signed_webhook(
        delivery_id=7,
        payload=payload,
        url="https://hooks.example.test/argos",
        secret="test-secret",
        timeout=3.0,
    )

    expected = hmac.new(
        b"test-secret", payload.encode(), hashlib.sha256
    ).hexdigest()
    assert captured["timeout"] == 3.0
    assert captured["request"].get_header("X-argos-delivery-id") == "7"
    assert captured["request"].get_header("X-argos-signature") == (
        f"sha256={expected}"
    )


@pytest.mark.anyio
async def test_only_alert_open_and_resolve_transitions_enqueue_webhooks() -> None:
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool
    )
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    now = datetime.now(timezone.utc)
    try:
        async with factory() as session:
            router = Router(
                name="Matriz",
                management_ip="10.200.0.10",
                username="argos",
                password_ciphertext="encrypted",
            )
            session.add(router)
            await session.flush()
            alerts = AlertRepository(session)
            notifications = AlertNotificationRepository(session)
            offline = RouterPollingResult(
                router_id=router.id,
                status="offline",
                checked_at=now,
                finished_at=now,
                duration_ms=10,
            )

            await evaluate_polling_alerts(
                alerts,
                router=router,
                result=offline,
                consecutive_failures=1,
                notification_repository=notifications,
            )
            await evaluate_polling_alerts(
                alerts,
                router=router,
                result=offline,
                consecutive_failures=2,
                notification_repository=notifications,
            )

            online_at = now + timedelta(minutes=1)
            online = RouterPollingResult(
                router_id=router.id,
                status="online",
                checked_at=online_at,
                finished_at=online_at,
                duration_ms=10,
                snapshot=RouterSnapshot(
                    model="RB5009",
                    identity="Matriz",
                    routeros_version="7.20",
                    certificate_expires_at=online_at + timedelta(days=365),
                    cpu_usage_percent=10,
                    memory_usage_percent=20,
                    uptime_seconds=3600,
                    checked_at=online_at,
                ),
            )
            await evaluate_polling_alerts(
                alerts,
                router=router,
                result=online,
                consecutive_failures=0,
                notification_repository=notifications,
            )

            events = list(
                await session.scalars(
                    select(AlertNotification).order_by(AlertNotification.id)
                )
            )
            assert [event.event_type for event in events] == [
                "opened",
                "resolved",
            ]
    finally:
        await engine.dispose()
