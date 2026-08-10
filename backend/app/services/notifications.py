import asyncio
import hashlib
import hmac
import logging
from datetime import datetime, timezone
from urllib.request import Request, urlopen

from app.core.config import settings
from app.db.database import AsyncSessionFactory
from app.repositories.notification import AlertNotificationRepository


logger = logging.getLogger(__name__)


def send_signed_webhook(
    *, delivery_id: int, payload: str, url: str, secret: str, timeout: float
) -> None:
    """Send one JSON webhook using an HMAC-SHA256 signature."""

    payload_bytes = payload.encode("utf-8")
    signature = hmac.new(
        secret.encode("utf-8"), payload_bytes, hashlib.sha256
    ).hexdigest()
    request = Request(
        url,
        data=payload_bytes,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "User-Agent": "ARGOS-Alert-Webhook/1.0",
            "X-ARGOS-Delivery-ID": str(delivery_id),
            "X-ARGOS-Signature": f"sha256={signature}",
        },
    )
    with urlopen(request, timeout=timeout) as response:
        if not 200 <= response.status < 300:
            raise RuntimeError("Webhook returned a non-success status.")


async def deliver_due_notifications_once() -> int:
    """Attempt one bounded batch from the persistent notification outbox."""

    if not settings.alert_webhook_url:
        return 0

    secret = settings.alert_webhook_secret
    if secret is None:
        return 0

    delivered = 0
    async with AsyncSessionFactory() as session:
        repository = AlertNotificationRepository(session)
        notifications = await repository.list_due(
            now=datetime.now(timezone.utc),
            limit=settings.alert_webhook_batch_size,
        )
        for notification in notifications:
            attempted_at = datetime.now(timezone.utc)
            try:
                await asyncio.to_thread(
                    send_signed_webhook,
                    delivery_id=notification.id,
                    payload=notification.payload_json,
                    url=settings.alert_webhook_url,
                    secret=secret.get_secret_value(),
                    timeout=settings.alert_webhook_timeout_seconds,
                )
            except Exception as exc:
                await repository.mark_failed(
                    notification,
                    failed_at=attempted_at,
                    max_attempts=settings.alert_webhook_max_attempts,
                    error=type(exc).__name__,
                )
                logger.warning(
                    "Alert webhook delivery %s failed (%s).",
                    notification.id,
                    type(exc).__name__,
                )
            else:
                notification.attempt_count += 1
                await repository.mark_delivered(
                    notification, delivered_at=attempted_at
                )
                delivered += 1
            await session.commit()
    return delivered
