"""Persisted heartbeat for the standalone polling process."""

import asyncio
import logging
import os
import socket
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from app.core.config import settings
from app.db.database import AsyncSessionFactory
from app.repositories.polling_worker import (
    PollingWorkerRepository,
)

logger = logging.getLogger(__name__)


class PollerHeartbeat:
    """Maintain the database heartbeat of one poller process."""

    def __init__(self) -> None:
        hostname = socket.gethostname() or "unknown"
        process_id = os.getpid()

        self.worker_id = (
            f"{hostname}:{process_id}:{uuid4()}"
        )
        self._hostname = hostname
        self._process_id = process_id
        self._started_at = datetime.now(timezone.utc)
        self._task: asyncio.Task[None] | None = None
        self._stop_event: asyncio.Event | None = None

    async def start(self) -> None:
        """Register the worker and start periodic heartbeats."""

        if self._task is not None and not self._task.done():
            return

        self._stop_event = asyncio.Event()
        await self._record_heartbeat()

        self._task = asyncio.create_task(
            self._run(),
            name="argos-poller-heartbeat",
        )

    async def stop(self) -> None:
        """Stop heartbeat writes and mark the worker stopped."""

        if self._stop_event is not None:
            self._stop_event.set()

        if self._task is not None:
            try:
                await self._task
            finally:
                self._task = None
                self._stop_event = None

        await self._mark_stopped()

    async def _run(self) -> None:
        """Write heartbeats until shutdown is requested."""

        if self._stop_event is None:
            return

        try:
            while not self._stop_event.is_set():
                try:
                    await asyncio.wait_for(
                        self._stop_event.wait(),
                        timeout=(
                            settings.poller_heartbeat_interval_seconds
                        ),
                    )
                except TimeoutError:
                    await self._record_heartbeat()
        except asyncio.CancelledError:
            logger.info("Poller heartbeat was cancelled.")
            raise

    async def _record_heartbeat(self) -> None:
        heartbeat_at = datetime.now(timezone.utc)
        stale_before = heartbeat_at - timedelta(
            seconds=settings.poller_heartbeat_stale_seconds
        )

        try:
            async with AsyncSessionFactory() as session:
                repository = PollingWorkerRepository(session)
                await repository.record_heartbeat(
                    worker_id=self.worker_id,
                    hostname=self._hostname,
                    process_id=self._process_id,
                    app_version=settings.app_version,
                    started_at=self._started_at,
                    heartbeat_at=heartbeat_at,
                    stale_before=stale_before,
                )
                await session.commit()
        except Exception:
            logger.exception(
                "Unable to persist poller heartbeat."
            )

    async def _mark_stopped(self) -> None:
        try:
            async with AsyncSessionFactory() as session:
                repository = PollingWorkerRepository(session)
                await repository.mark_stopped(
                    worker_id=self.worker_id,
                    stopped_at=datetime.now(timezone.utc),
                )
                await session.commit()
        except Exception:
            logger.exception(
                "Unable to mark poller heartbeat as stopped."
            )
