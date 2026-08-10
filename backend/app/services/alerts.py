from __future__ import annotations

from datetime import datetime
import math
import re
from typing import TYPE_CHECKING

from app.core.config import settings
from app.models.alert import AlertSeverity, AlertType
from app.models.router import Router
from app.repositories.alert import AlertRepository
from app.repositories.notification import AlertNotificationRepository
from app.services.observability import summarize_wireguard_peers

if TYPE_CHECKING:
    from app.services.polling import RouterPollingResult


ROUTEROS_VERSION_PATTERN = re.compile(
    r"(?<!\d)(\d+)\.(\d+)(?:\.(\d+))?"
)


def parse_routeros_version(value: str | None) -> tuple[int, int, int] | None:
    """Extract a comparable RouterOS version from its display value."""

    if not value:
        return None
    match = ROUTEROS_VERSION_PATTERN.search(value)
    if match is None:
        return None
    return tuple(int(part or 0) for part in match.groups())


def is_routeros_version_outdated(
    current: str | None, minimum: str
) -> bool | None:
    current_version = parse_routeros_version(current)
    minimum_version = parse_routeros_version(minimum)
    if current_version is None or minimum_version is None:
        return None
    return current_version < minimum_version


async def evaluate_polling_alerts(
    repository: AlertRepository,
    *,
    router: Router,
    result: RouterPollingResult,
    consecutive_failures: int,
    notification_repository: AlertNotificationRepository | None = None,
) -> None:
    """Update alert lifecycles from one accepted polling result."""

    observed_at = result.finished_at
    if result.status in {"offline", "online"}:
        await _set_condition(
            repository,
            notification_repository=notification_repository,
            router=router,
            alert_type=AlertType.ROUTER_OFFLINE,
            severity=AlertSeverity.CRITICAL,
            active=result.status == "offline",
            observed_value=None,
            threshold_value=None,
            observed_at=observed_at,
        )
    await _set_condition(
        repository,
        notification_repository=notification_repository,
        router=router,
        alert_type=AlertType.POLLING_FAILURES,
        severity=AlertSeverity.CRITICAL,
        active=(
            consecutive_failures
            >= settings.alert_consecutive_failures_threshold
        ),
        observed_value=float(consecutive_failures),
        threshold_value=float(
            settings.alert_consecutive_failures_threshold
        ),
        observed_at=observed_at,
    )

    if result.status != "online" or result.snapshot is None:
        return

    if result.snapshot.cpu_usage_percent is not None:
        await _set_condition(
            repository,
            notification_repository=notification_repository,
            router=router,
            alert_type=AlertType.CPU_HIGH,
            severity=AlertSeverity.WARNING,
            active=(
                result.snapshot.cpu_usage_percent
                >= settings.alert_cpu_threshold_percent
            ),
            observed_value=result.snapshot.cpu_usage_percent,
            threshold_value=settings.alert_cpu_threshold_percent,
            observed_at=observed_at,
        )
    if result.snapshot.memory_usage_percent is not None:
        await _set_condition(
            repository,
            notification_repository=notification_repository,
            router=router,
            alert_type=AlertType.MEMORY_HIGH,
            severity=AlertSeverity.WARNING,
            active=(
                result.snapshot.memory_usage_percent
                >= settings.alert_memory_threshold_percent
            ),
            observed_value=result.snapshot.memory_usage_percent,
            threshold_value=settings.alert_memory_threshold_percent,
            observed_at=observed_at,
        )

    seconds_remaining = (
        result.snapshot.certificate_expires_at - observed_at
    ).total_seconds()
    days_remaining = math.ceil(seconds_remaining / 86400)
    await _set_condition(
        repository,
        notification_repository=notification_repository,
        router=router,
        alert_type=AlertType.CERTIFICATE_EXPIRING,
        severity=AlertSeverity.WARNING,
        active=(
            seconds_remaining
            <= settings.alert_certificate_expiry_days * 86400
        ),
        observed_value=float(days_remaining),
        threshold_value=float(settings.alert_certificate_expiry_days),
        observed_at=observed_at,
    )

    version_outdated = is_routeros_version_outdated(
        result.snapshot.routeros_version,
        settings.routeros_minimum_version,
    )
    if version_outdated is not None:
        await _set_condition(
            repository,
            notification_repository=notification_repository,
            router=router,
            alert_type=AlertType.ROUTEROS_OUTDATED,
            severity=AlertSeverity.WARNING,
            active=version_outdated,
            observed_value=None,
            threshold_value=None,
            observed_text=result.snapshot.routeros_version,
            threshold_text=settings.routeros_minimum_version,
            observed_at=observed_at,
        )

    if result.snapshot.wireguard_peers is not None:
        wireguard = summarize_wireguard_peers(
            result.snapshot.wireguard_peers,
            active_threshold=settings.wireguard_active_handshake_seconds,
        )
        inactive_count = (
            wireguard.peer_count - wireguard.active_peer_count
        )
        await _set_condition(
            repository,
            notification_repository=notification_repository,
            router=router,
            alert_type=AlertType.WIREGUARD_PEER_INACTIVE,
            severity=AlertSeverity.WARNING,
            active=wireguard.peer_count > 0 and inactive_count > 0,
            observed_value=float(inactive_count),
            threshold_value=0.0,
            observed_at=observed_at,
        )


async def _set_condition(
    repository: AlertRepository,
    *,
    notification_repository: AlertNotificationRepository | None,
    router: Router,
    alert_type: AlertType,
    severity: AlertSeverity,
    active: bool,
    observed_value: float | None,
    threshold_value: float | None,
    observed_at: datetime,
    observed_text: str | None = None,
    threshold_text: str | None = None,
) -> None:
    if active:
        was_active = await repository.get_active(router.id, alert_type)
        alert = await repository.open_or_refresh(
            router_id=router.id,
            router_name=router.name,
            alert_type=alert_type,
            severity=severity,
            observed_value=observed_value,
            threshold_value=threshold_value,
            observed_text=observed_text,
            threshold_text=threshold_text,
            triggered_at=observed_at,
        )
        if was_active is None and notification_repository is not None:
            await notification_repository.enqueue(
                alert=alert,
                event_type="opened",
                occurred_at=observed_at,
            )
    else:
        alert = await repository.resolve_active(
            router_id=router.id,
            alert_type=alert_type,
            resolved_at=observed_at,
        )
        if alert is not None and notification_repository is not None:
            await notification_repository.enqueue(
                alert=alert,
                event_type="resolved",
                occurred_at=observed_at,
            )
