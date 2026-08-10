from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.db.database import Base
from app.models.router import Router
from app.models.observability import RouterMetricSample
from app.models.user import User, UserSession  # noqa: F401
from app.repositories.observability import ObservabilityRepository
from app.services.observability import (
    downsample_metric_samples,
    summarize_wireguard_peers,
)
from app.services.routeros import (
    WireGuardPeerSnapshot,
    parse_wireguard_handshake_seconds,
    parse_wireguard_peers,
)
from app.services.polling import RouterPollingResult, persist_polling_results
from sqlalchemy import select


def peer(
    *, name: str, handshake: int | None, disabled: bool = False
) -> WireGuardPeerSnapshot:
    return WireGuardPeerSnapshot(
        peer_reference=name,
        display_name=name,
        interface_name="wg-argos",
        disabled=disabled,
        last_handshake_seconds=handshake,
        rx_bytes=100,
        tx_bytes=200,
    )


def test_parses_safe_wireguard_peer_values() -> None:
    parsed = parse_wireguard_peers(
        [
            {
                ".id": "*1",
                "name": "Filial",
                "interface": "wg-argos",
                "disabled": "false",
                "last-handshake": "2m30s",
                "rx": "1024",
                "tx": "2048",
                "public-key": "must-not-be-retained",
                "current-endpoint-address": "203.0.113.10",
            }
        ]
    )

    assert len(parsed) == 1
    assert parsed[0].display_name == "Filial"
    assert parsed[0].last_handshake_seconds == 150
    assert parsed[0].rx_bytes == 1024
    assert "must-not-be-retained" not in repr(parsed[0])
    assert "203.0.113.10" not in repr(parsed[0])
    assert parse_wireguard_handshake_seconds("never") is None


def test_summarizes_only_enabled_wireguard_peers() -> None:
    summary = summarize_wireguard_peers(
        (
            peer(name="active", handshake=30),
            peer(name="stale", handshake=600),
            peer(name="disabled", handshake=10, disabled=True),
        ),
        active_threshold=180,
    )

    assert summary.peer_count == 2
    assert summary.active_peer_count == 1
    assert summary.rx_bytes == 200
    assert summary.tx_bytes == 400


@pytest.mark.anyio
async def test_persists_history_replaces_peers_and_prunes_old_samples() -> None:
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
            repository = ObservabilityRepository(session)

            for collected_at, cpu in (
                (now - timedelta(days=31), 10.0),
                (now - timedelta(minutes=2), 20.0),
                (now - timedelta(minutes=1), 40.0),
            ):
                await repository.add_metric_sample(
                    router_id=router.id,
                    collected_at=collected_at,
                    status="online",
                    cpu_usage_percent=cpu,
                    memory_usage_percent=50.0,
                    uptime_seconds=3600,
                    poll_duration_ms=20,
                    wireguard_peer_count=1,
                    wireguard_active_peer_count=1,
                    wireguard_rx_bytes=100,
                    wireguard_tx_bytes=200,
                )

            await repository.replace_wireguard_peers(
                router_id=router.id,
                peers=(peer(name="one", handshake=10),),
                collected_at=now,
            )
            await repository.replace_wireguard_peers(
                router_id=router.id,
                peers=(peer(name="two", handshake=20),),
                collected_at=now,
            )
            peers = await repository.list_wireguard_peers(
                router_id=router.id
            )
            assert [item.display_name for item in peers] == ["two"]

            deleted = await repository.prune_metric_samples(
                before=now - timedelta(days=30)
            )
            samples = await repository.list_metric_samples(
                router_id=router.id, since=now - timedelta(days=30)
            )
            points = downsample_metric_samples(samples, max_points=1)

            assert deleted == 1
            assert len(samples) == 2
            assert points[0]["cpu_usage_percent"] == 30.0
            assert points[0]["availability_percent"] == 100.0
    finally:
        await engine.dispose()


@pytest.mark.anyio
async def test_polling_persistence_releases_lease_and_records_failure(
    monkeypatch,
) -> None:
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
                name="Offline",
                management_ip="10.200.0.20",
                username="argos",
                password_ciphertext="encrypted",
                poll_lease_owner="worker-test",
                poll_lease_until=now + timedelta(minutes=2),
            )
            session.add(router)
            await session.commit()
            router_id = router.id

        monkeypatch.setattr(
            "app.services.polling.AsyncSessionFactory", factory
        )
        await persist_polling_results(
            [
                RouterPollingResult(
                    router_id=router_id,
                    status="offline",
                    checked_at=now,
                    finished_at=now,
                    duration_ms=5000,
                    last_error="RouterOS connection failed.",
                    last_error_code="connection_failed",
                )
            ],
            worker_id="worker-test",
        )

        async with factory() as session:
            persisted_router = await session.get(Router, router_id)
            samples = list(
                await session.scalars(select(RouterMetricSample))
            )
            assert persisted_router is not None
            assert persisted_router.poll_lease_owner is None
            assert persisted_router.status == "offline"
            assert len(samples) == 1
            assert samples[0].status == "offline"
    finally:
        await engine.dispose()
