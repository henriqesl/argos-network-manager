import asyncio
import logging

from app.core.config import settings
from app.services.notifications import deliver_due_notifications_once


logger = logging.getLogger(__name__)


class AlertNotificationWorker:
    """Deliver alert webhooks independently from router polling."""

    def __init__(self) -> None:
        self._task: asyncio.Task[None] | None = None
        self._stop_event: asyncio.Event | None = None

    def start(self) -> None:
        if not settings.alert_webhook_url:
            return
        if self._task is not None and not self._task.done():
            return
        self._stop_event = asyncio.Event()
        self._task = asyncio.create_task(
            self._run(), name="argos-alert-notification-worker"
        )

    async def stop(self) -> None:
        if self._task is None:
            return
        if self._stop_event is not None:
            self._stop_event.set()
        try:
            await self._task
        finally:
            self._task = None
            self._stop_event = None

    async def _run(self) -> None:
        if self._stop_event is None:
            return
        logger.info("ARGOS alert notification worker started.")
        try:
            while not self._stop_event.is_set():
                try:
                    await deliver_due_notifications_once()
                except asyncio.CancelledError:
                    raise
                except Exception:
                    logger.exception(
                        "Unexpected alert notification worker failure."
                    )
                try:
                    await asyncio.wait_for(
                        self._stop_event.wait(),
                        timeout=settings.alert_webhook_tick_seconds,
                    )
                except TimeoutError:
                    continue
        finally:
            logger.info("ARGOS alert notification worker stopped.")


alert_notification_worker = AlertNotificationWorker()
