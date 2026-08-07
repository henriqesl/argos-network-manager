import importlib

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import (
    async_sessionmaker,
    create_async_engine,
)

from app.db.database import Base
from app.models.polling_worker import PollingWorkerRecord

heartbeat_module = importlib.import_module(
    "app.workers.heartbeat"
)


@pytest.mark.anyio
async def test_heartbeat_marks_worker_stopped(
    tmp_path,
    monkeypatch,
) -> None:
    database_path = tmp_path / "heartbeat.db"
    engine = create_async_engine(
        f"sqlite+aiosqlite:///{database_path.as_posix()}"
    )
    session_factory = async_sessionmaker(
        bind=engine,
        expire_on_commit=False,
    )
    monkeypatch.setattr(
        heartbeat_module,
        "AsyncSessionFactory",
        session_factory,
    )

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    heartbeat = heartbeat_module.PollerHeartbeat()

    try:
        await heartbeat.start()
        await heartbeat.stop()

        async with session_factory() as session:
            record = await session.scalar(
                select(PollingWorkerRecord).where(
                    PollingWorkerRecord.worker_id
                    == heartbeat.worker_id
                )
            )

            assert record is not None
            assert record.last_heartbeat_at is not None
            assert record.stopped_at is not None
    finally:
        await heartbeat.stop()
        await engine.dispose()
