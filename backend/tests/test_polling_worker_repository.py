from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.ext.asyncio import (
    async_sessionmaker,
    create_async_engine,
)

from app.db.database import Base
from app.repositories.polling_worker import (
    PollingWorkerRepository,
)


@pytest.mark.anyio
async def test_reports_worker_lifecycle(tmp_path) -> None:
    database_path = tmp_path / "worker-status.db"
    engine = create_async_engine(
        f"sqlite+aiosqlite:///{database_path.as_posix()}"
    )
    session_factory = async_sessionmaker(
        bind=engine,
        expire_on_commit=False,
    )
    now = datetime.now(timezone.utc)

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    try:
        async with session_factory() as session:
            repository = PollingWorkerRepository(session)
            await repository.record_heartbeat(
                worker_id="worker-a",
                hostname="poller-host",
                process_id=123,
                app_version="0.1.0",
                started_at=now,
                heartbeat_at=now,
                stale_before=now - timedelta(seconds=30),
            )
            await session.commit()

            running = await repository.get_status(
                stale_before=now - timedelta(seconds=30)
            )

            assert running.state == "running"
            assert running.worker_id == "worker-a"
            assert running.last_heartbeat_at == now.replace(
                tzinfo=None
            )

            stopped_at = now + timedelta(seconds=5)
            assert await repository.mark_stopped(
                worker_id="worker-a",
                stopped_at=stopped_at,
            )
            await session.commit()

            stopped = await repository.get_status(
                stale_before=now - timedelta(seconds=30)
            )

            assert stopped.state == "stopped"
            assert stopped.worker_id == "worker-a"
    finally:
        await engine.dispose()


@pytest.mark.anyio
async def test_reports_stale_worker_and_retires_it(
    tmp_path,
) -> None:
    database_path = tmp_path / "stale-worker.db"
    engine = create_async_engine(
        f"sqlite+aiosqlite:///{database_path.as_posix()}"
    )
    session_factory = async_sessionmaker(
        bind=engine,
        expire_on_commit=False,
    )
    now = datetime.now(timezone.utc)
    old_heartbeat = now - timedelta(seconds=60)

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    try:
        async with session_factory() as session:
            repository = PollingWorkerRepository(session)
            await repository.record_heartbeat(
                worker_id="worker-old",
                hostname="poller-host",
                process_id=123,
                app_version="0.1.0",
                started_at=old_heartbeat,
                heartbeat_at=old_heartbeat,
                stale_before=old_heartbeat
                - timedelta(seconds=30),
            )
            await session.commit()

            stale = await repository.get_status(
                stale_before=now - timedelta(seconds=30)
            )

            assert stale.state == "stale"

            await repository.record_heartbeat(
                worker_id="worker-new",
                hostname="poller-host",
                process_id=456,
                app_version="0.1.0",
                started_at=now,
                heartbeat_at=now,
                stale_before=now - timedelta(seconds=30),
            )
            await session.commit()

            running = await repository.get_status(
                stale_before=now - timedelta(seconds=30)
            )

            assert running.state == "running"
            assert running.worker_id == "worker-new"
    finally:
        await engine.dispose()
