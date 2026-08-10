import json
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.alert import Alert
from app.models.notification import AlertNotification


class AlertNotificationRepository:
    """Manage the persistent webhook delivery outbox."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def enqueue(
        self,
        *,
        alert: Alert,
        event_type: str,
        occurred_at: datetime,
    ) -> AlertNotification:
        payload = {
            "event": f"alert.{event_type}",
            "occurred_at": occurred_at.isoformat(),
            "alert": {
                "id": alert.id,
                "router_id": alert.router_id,
                "router_name": alert.router_name,
                "type": alert.alert_type,
                "severity": alert.severity,
                "status": alert.status,
                "observed_value": alert.observed_value,
                "threshold_value": alert.threshold_value,
                "observed_text": alert.observed_text,
                "threshold_text": alert.threshold_text,
            },
        }
        notification = AlertNotification(
            alert_id=alert.id,
            event_type=event_type,
            status="pending",
            payload_json=json.dumps(
                payload, separators=(",", ":"), sort_keys=True
            ),
            next_attempt_at=occurred_at,
        )
        self._session.add(notification)
        await self._session.flush()
        return notification

    async def list_due(
        self, *, now: datetime, limit: int
    ) -> list[AlertNotification]:
        result = await self._session.scalars(
            select(AlertNotification)
            .where(
                AlertNotification.status == "pending",
                AlertNotification.next_attempt_at <= now,
            )
            .order_by(
                AlertNotification.next_attempt_at,
                AlertNotification.id,
            )
            .limit(limit)
        )
        return list(result)

    async def get_status_counts(self) -> dict[str, int]:
        rows = await self._session.execute(
            select(
                AlertNotification.status,
                func.count(AlertNotification.id),
            ).group_by(AlertNotification.status)
        )
        return {status: int(count) for status, count in rows}

    async def mark_delivered(
        self, notification: AlertNotification, *, delivered_at: datetime
    ) -> None:
        notification.status = "delivered"
        notification.delivered_at = delivered_at
        notification.last_error = None
        await self._session.flush()

    async def mark_failed(
        self,
        notification: AlertNotification,
        *,
        failed_at: datetime,
        max_attempts: int,
        error: str,
    ) -> None:
        notification.attempt_count += 1
        notification.last_error = error[:255]
        if notification.attempt_count >= max_attempts:
            notification.status = "dead"
        else:
            delay_seconds = min(
                3600, 30 * (2 ** (notification.attempt_count - 1))
            )
            notification.next_attempt_at = failed_at.replace(
                microsecond=0
            ) + timedelta(seconds=delay_seconds)
        await self._session.flush()
