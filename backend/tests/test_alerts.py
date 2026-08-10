from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.db.database import Base
from app.models.alert import AlertSeverity, AlertStatus, AlertType
from app.models.router import Router
from app.repositories.alert import AlertRepository
from app.services.alerts import (
    evaluate_polling_alerts,
    is_routeros_version_outdated,
    parse_routeros_version,
)
from app.services.polling import RouterPollingResult
from app.services.routeros import RouterSnapshot


def polling_result(
    *, status: str, cpu: float = 10, memory: float = 20,
    certificate_days: int = 365,
    routeros_version: str = "7.20",
) -> RouterPollingResult:
    now = datetime.now(timezone.utc)
    snapshot = None
    if status == "online":
        snapshot = RouterSnapshot(
            model="RB5009",
            identity="edge-01",
            routeros_version=routeros_version,
            certificate_expires_at=now + timedelta(days=certificate_days),
            cpu_usage_percent=cpu,
            memory_usage_percent=memory,
            uptime_seconds=3600,
            checked_at=now,
        )
    return RouterPollingResult(
        router_id=1, status=status, checked_at=now,
        finished_at=now, duration_ms=10, snapshot=snapshot
    )


@pytest.mark.anyio
async def test_alert_lifecycle_from_polling_conditions() -> None:
    engine = create_async_engine(
        "sqlite+aiosqlite://", poolclass=StaticPool
    )
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    try:
        async with factory() as session:
            router = Router(
                name="Edge 01", management_ip="10.200.0.10",
                api_port=8729, username="argos",
                password_ciphertext="encrypted"
            )
            session.add(router)
            await session.flush()
            repository = AlertRepository(session)

            await evaluate_polling_alerts(
                repository, router=router,
                result=polling_result(status="offline"),
                consecutive_failures=3,
            )
            active = await repository.list_alerts(
                offset=0, limit=20, active_only=True
            )
            assert {item.alert_type for item in active} == {
                AlertType.ROUTER_OFFLINE.value,
                AlertType.POLLING_FAILURES.value,
            }

            failures = next(
                item for item in active
                if item.alert_type == AlertType.POLLING_FAILURES.value
            )
            await repository.acknowledge(
                failures, user_id=42,
                acknowledged_at=datetime.now(timezone.utc)
            )
            assert failures.status == AlertStatus.ACKNOWLEDGED.value

            await evaluate_polling_alerts(
                repository, router=router,
                result=polling_result(status="error"),
                consecutive_failures=4,
            )
            assert await repository.get_active(
                router.id, AlertType.ROUTER_OFFLINE
            ) is not None

            await evaluate_polling_alerts(
                repository, router=router,
                result=polling_result(
                    status="online", cpu=92, memory=95,
                    certificate_days=10, routeros_version="7.19.6 (stable)"
                ),
                consecutive_failures=0,
            )
            active = await repository.list_alerts(
                offset=0, limit=20, active_only=True
            )
            assert {item.alert_type for item in active} == {
                AlertType.CPU_HIGH.value,
                AlertType.MEMORY_HIGH.value,
                AlertType.CERTIFICATE_EXPIRING.value,
                AlertType.ROUTEROS_OUTDATED.value,
            }
            assert all(
                item.severity == AlertSeverity.WARNING.value
                for item in active
            )

            await evaluate_polling_alerts(
                repository, router=router,
                result=polling_result(status="online"),
                consecutive_failures=0,
            )
            assert await repository.count_alerts(active_only=True) == 0
            assert await repository.count_alerts(
                status=AlertStatus.RESOLVED
            ) == 6
    finally:
        await engine.dispose()


def test_compares_routeros_versions_without_float_conversion() -> None:
    assert parse_routeros_version("7.20.6 (stable)") == (7, 20, 6)
    assert is_routeros_version_outdated("7.9.2", "7.20") is True
    assert is_routeros_version_outdated("7.20.1", "7.20") is False
    assert is_routeros_version_outdated("development", "7.20") is None
