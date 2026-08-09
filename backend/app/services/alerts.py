from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from app.core.config import settings
from app.models.alert import AlertSeverity, AlertType
from app.models.router import Router
from app.repositories.alert import AlertRepository

if TYPE_CHECKING:
    from app.services.polling import RouterPollingResult


async def evaluate_polling_alerts(
    repository: AlertRepository,
    *,
    router: Router,
    result: RouterPollingResult,
    consecutive_failures: int,
) -> None:
    """Update alert lifecycles from one accepted polling result."""

    observed_at = result.finished_at
    if result.status in {"offline", "online"}:
        await _set_condition(
            repository,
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

    await _set_condition(
        repository,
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
    await _set_condition(
        repository,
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


async def _set_condition(
    repository: AlertRepository,
    *,
    router: Router,
    alert_type: AlertType,
    severity: AlertSeverity,
    active: bool,
    observed_value: float | None,
    threshold_value: float | None,
    observed_at: datetime,
) -> None:
    if active:
        await repository.open_or_refresh(
            router_id=router.id,
            router_name=router.name,
            alert_type=alert_type,
            severity=severity,
            observed_value=observed_value,
            threshold_value=threshold_value,
            triggered_at=observed_at,
        )
    else:
        await repository.resolve_active(
            router_id=router.id,
            alert_type=alert_type,
            resolved_at=observed_at,
        )
