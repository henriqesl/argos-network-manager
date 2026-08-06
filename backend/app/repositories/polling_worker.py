from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.polling_worker import PollingWorkerRecord


@dataclass(frozen=True, slots=True)
class PollingWorkerStatusSnapshot:
    """Database-backed status of the polling worker fleet."""

    state: str
    worker_id: str | None
    started_at: datetime | None
    last_heartbeat_at: datetime | None


class PollingWorkerRepository:
    """Persist and query standalone polling worker runtime state."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def record_heartbeat(
        self,
        *,
        worker_id: str,
        hostname: str,
        process_id: int,
        app_version: str,
        started_at: datetime,
        heartbeat_at: datetime,
        stale_before: datetime,
    ) -> PollingWorkerRecord:
        """Create or refresh a worker and retire stale instances."""

        await self._session.execute(
            update(PollingWorkerRecord)
            .where(
                PollingWorkerRecord.worker_id != worker_id,
                PollingWorkerRecord.stopped_at.is_(None),
                PollingWorkerRecord.last_heartbeat_at
                < stale_before,
            )
            .values(stopped_at=heartbeat_at)
        )

        statement = select(PollingWorkerRecord).where(
            PollingWorkerRecord.worker_id == worker_id
        )
        record = await self._session.scalar(statement)

        if record is None:
            record = PollingWorkerRecord(
                worker_id=worker_id,
                hostname=hostname,
                process_id=process_id,
                app_version=app_version,
                started_at=started_at,
                last_heartbeat_at=heartbeat_at,
                stopped_at=None,
            )
            self._session.add(record)
        else:
            record.last_heartbeat_at = heartbeat_at
            record.stopped_at = None

        await self._session.flush()
        return record

    async def mark_stopped(
        self,
        *,
        worker_id: str,
        stopped_at: datetime,
    ) -> bool:
        """Mark a worker as gracefully stopped."""

        result = await self._session.execute(
            update(PollingWorkerRecord)
            .where(
                PollingWorkerRecord.worker_id == worker_id,
                PollingWorkerRecord.stopped_at.is_(None),
            )
            .values(
                last_heartbeat_at=stopped_at,
                stopped_at=stopped_at,
            )
        )

        return bool(result.rowcount)

    async def get_status(
        self,
        *,
        stale_before: datetime,
    ) -> PollingWorkerStatusSnapshot:
        """Return the aggregate state of persisted worker records."""

        fresh_statement = (
            select(PollingWorkerRecord)
            .where(
                PollingWorkerRecord.stopped_at.is_(None),
                PollingWorkerRecord.last_heartbeat_at
                >= stale_before,
            )
            .order_by(
                PollingWorkerRecord.last_heartbeat_at.desc(),
                PollingWorkerRecord.id.desc(),
            )
            .limit(1)
        )
        fresh_worker = await self._session.scalar(
            fresh_statement
        )

        if fresh_worker is not None:
            return PollingWorkerStatusSnapshot(
                state="running",
                worker_id=fresh_worker.worker_id,
                started_at=fresh_worker.started_at,
                last_heartbeat_at=(
                    fresh_worker.last_heartbeat_at
                ),
            )

        latest_statement = (
            select(PollingWorkerRecord)
            .order_by(
                PollingWorkerRecord.last_heartbeat_at.desc(),
                PollingWorkerRecord.id.desc(),
            )
            .limit(1)
        )
        latest_worker = await self._session.scalar(
            latest_statement
        )

        if latest_worker is None:
            return PollingWorkerStatusSnapshot(
                state="stopped",
                worker_id=None,
                started_at=None,
                last_heartbeat_at=None,
            )

        return PollingWorkerStatusSnapshot(
            state=(
                "stopped"
                if latest_worker.stopped_at is not None
                else "stale"
            ),
            worker_id=latest_worker.worker_id,
            started_at=latest_worker.started_at,
            last_heartbeat_at=(
                latest_worker.last_heartbeat_at
            ),
        )
