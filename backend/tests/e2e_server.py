"""Start an isolated ARGOS API for browser tests."""

import asyncio
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import sys

from cryptography.fernet import Fernet


BACKEND_DIR = Path(__file__).resolve().parents[1]
DATABASE_PATH = BACKEND_DIR / ".e2e-argos.db"
sys.path.insert(0, str(BACKEND_DIR))

for suffix in ("", "-shm", "-wal"):
    Path(f"{DATABASE_PATH}{suffix}").unlink(missing_ok=True)

os.environ.update(
    {
        "DATABASE_URL": (
            "sqlite+aiosqlite:///"
            f"{DATABASE_PATH.as_posix()}"
        ),
        "CREDENTIAL_ENCRYPTION_KEY": Fernet.generate_key().decode(),
        "DEBUG": "false",
        "SESSION_COOKIE_SECURE": "false",
        "MANAGEMENT_NETWORKS": '["10.200.0.0/24"]',
        "ALLOWED_ROUTER_API_PORTS": "[8729]",
        "POLLING_ENABLED": "false",
    }
)

import uvicorn  # noqa: E402

from app.core.passwords import hash_password  # noqa: E402
from app.db.database import AsyncSessionFactory, Base, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import User, UserRole  # noqa: E402
from app.models.router import Router  # noqa: E402
from app.models.observability import (  # noqa: E402
    RouterMetricSample,
    WireGuardPeerState,
)


async def prepare_database() -> None:
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    async with AsyncSessionFactory() as session:
        session.add(
            User(
                username="e2e-admin",
                display_name="E2E Administrator",
                password_hash=hash_password(os.environ["ARGOS_E2E_PASSWORD"]),
                role=UserRole.ADMINISTRATOR.value,
                is_active=True,
            )
        )
        router = Router(
            name="E2E Edge",
            management_ip="10.200.0.10",
            api_port=8729,
            username="argos-e2e",
            password_ciphertext="isolated-test-value",
            is_active=True,
            status="online",
            model="RB5009",
            identity="e2e-edge",
            routeros_version="7.20",
            cpu_usage_percent=28,
            memory_usage_percent=46,
            uptime_seconds=86400,
            wireguard_peer_count=2,
            wireguard_active_peer_count=1,
            wireguard_rx_bytes=2_500_000,
            wireguard_tx_bytes=1_250_000,
        )
        session.add(router)
        await session.flush()
        now = datetime.now(timezone.utc)
        router.last_checked_at = now
        router.last_seen_at = now
        router.last_poll_finished_at = now
        router.wireguard_last_collected_at = now
        for hour in range(24):
            session.add(
                RouterMetricSample(
                    router_id=router.id,
                    collected_at=now - timedelta(hours=23 - hour),
                    status="online" if hour != 8 else "offline",
                    cpu_usage_percent=20 + (hour % 6) * 5,
                    memory_usage_percent=40 + (hour % 4) * 4,
                    uptime_seconds=82800 + hour * 3600,
                    poll_duration_ms=80 + hour,
                    wireguard_peer_count=2,
                    wireguard_active_peer_count=1 if hour < 18 else 2,
                    wireguard_rx_bytes=1_000_000 + hour * 65_000,
                    wireguard_tx_bytes=500_000 + hour * 32_000,
                )
            )
        session.add_all(
            [
                WireGuardPeerState(
                    router_id=router.id,
                    peer_reference="e2e-active",
                    display_name="Filial Norte",
                    interface_name="wg-argos",
                    disabled=False,
                    last_handshake_seconds=45,
                    rx_bytes=1_750_000,
                    tx_bytes=800_000,
                    collected_at=now,
                ),
                WireGuardPeerState(
                    router_id=router.id,
                    peer_reference="e2e-stale",
                    display_name="Filial Sul",
                    interface_name="wg-argos",
                    disabled=False,
                    last_handshake_seconds=420,
                    rx_bytes=750_000,
                    tx_bytes=450_000,
                    collected_at=now,
                ),
            ]
        )
        await session.commit()


if __name__ == "__main__":
    asyncio.run(prepare_database())
    uvicorn.run(app, host="127.0.0.1", port=8011, log_level="warning")
