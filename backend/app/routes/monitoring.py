from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request,
    status,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import (
    AuthContext,
    require_csrf_token,
    require_operator,
    require_viewer,
)
from app.core.config import settings
from app.core.request_context import get_request_source_ip
from app.db.database import get_database_session
from app.models.audit import AuditEventType
from app.repositories.audit import AuditRepository
from app.repositories.polling_worker import (
    PollingWorkerRepository,
)
from app.repositories.router import RouterRepository
from app.repositories.observability import ObservabilityRepository
from app.repositories.notification import AlertNotificationRepository
from app.schemas.monitoring import (
    MetricHistoryResponse,
    MetricRange,
    MonitoringStatusResponse,
    PollingRequestResponse,
    WireGuardPeerResponse,
    WireGuardTelemetryResponse,
)
from app.services.observability import (
    downsample_metric_samples,
    is_wireguard_peer_active,
)


router = APIRouter(
    prefix="/monitoring",
    tags=["Monitoring"],
    dependencies=[Depends(require_viewer)],
)


METRIC_RANGE_DELTAS = {
    MetricRange.ONE_HOUR: timedelta(hours=1),
    MetricRange.ONE_DAY: timedelta(days=1),
    MetricRange.SEVEN_DAYS: timedelta(days=7),
    MetricRange.THIRTY_DAYS: timedelta(days=30),
}


@router.get(
    "/status",
    response_model=MonitoringStatusResponse,
)
async def get_monitoring_status(
    session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> MonitoringStatusResponse:
    """Return database-backed polling scheduler information."""

    now = datetime.now(timezone.utc)
    router_repository = RouterRepository(session)
    worker_repository = PollingWorkerRepository(session)

    overview = await router_repository.get_polling_overview(
        now=now,
    )
    worker = await worker_repository.get_status(
        stale_before=now - timedelta(
            seconds=settings.poller_heartbeat_stale_seconds
        ),
    )
    notification_counts = await AlertNotificationRepository(
        session
    ).get_status_counts()

    return MonitoringStatusResponse(
        polling_enabled=settings.polling_enabled,
        polling_mode="standalone",
        worker_status=(
            worker.state
            if settings.polling_enabled
            else "disabled"
        ),
        worker_id=worker.worker_id,
        worker_started_at=worker.started_at,
        worker_last_heartbeat_at=worker.last_heartbeat_at,
        cycle_in_progress=overview.leased_routers > 0,
        active_routers=overview.active_routers,
        due_routers=overview.due_routers,
        leased_routers=overview.leased_routers,
        poll_interval_seconds=settings.poll_interval_seconds,
        last_started_at=overview.last_started_at,
        last_finished_at=overview.last_finished_at,
        alert_webhook_enabled=bool(settings.alert_webhook_url),
        alert_notifications_pending=notification_counts.get("pending", 0),
        alert_notifications_dead=notification_counts.get("dead", 0),
    )


@router.get(
    "/routers/{router_id}/metrics",
    response_model=MetricHistoryResponse,
)
async def get_router_metric_history(
    router_id: int,
    session: Annotated[AsyncSession, Depends(get_database_session)],
    metric_range: Annotated[
        MetricRange, Query(alias="range")
    ] = MetricRange.ONE_DAY,
) -> MetricHistoryResponse:
    """Return bounded historical chart data for one router."""

    if await RouterRepository(session).get_by_id(router_id) is None:
        raise HTTPException(status_code=404, detail="Router not found.")

    to_at = datetime.now(timezone.utc)
    from_at = to_at - METRIC_RANGE_DELTAS[metric_range]
    samples = await ObservabilityRepository(session).list_metric_samples(
        router_id=router_id, since=from_at
    )
    return MetricHistoryResponse(
        router_id=router_id,
        range=metric_range,
        from_at=from_at,
        to_at=to_at,
        sample_count=len(samples),
        points=downsample_metric_samples(
            samples, max_points=settings.metrics_max_chart_points
        ),
    )


@router.get(
    "/routers/{router_id}/wireguard",
    response_model=WireGuardTelemetryResponse,
)
async def get_router_wireguard_telemetry(
    router_id: int,
    session: Annotated[AsyncSession, Depends(get_database_session)],
) -> WireGuardTelemetryResponse:
    """Return current safe WireGuard peer telemetry for one router."""

    router_record = await RouterRepository(session).get_by_id(router_id)
    if router_record is None:
        raise HTTPException(status_code=404, detail="Router not found.")

    peers = await ObservabilityRepository(session).list_wireguard_peers(
        router_id=router_id
    )
    peer_responses = [
        WireGuardPeerResponse(
            display_name=peer.display_name,
            interface_name=peer.interface_name,
            disabled=peer.disabled,
            active=is_wireguard_peer_active(
                disabled=peer.disabled,
                last_handshake_seconds=peer.last_handshake_seconds,
                threshold=settings.wireguard_active_handshake_seconds,
            ),
            last_handshake_seconds=peer.last_handshake_seconds,
            rx_bytes=peer.rx_bytes,
            tx_bytes=peer.tx_bytes,
            collected_at=peer.collected_at,
        )
        for peer in peers
    ]
    enabled_peers = [peer for peer in peer_responses if not peer.disabled]
    return WireGuardTelemetryResponse(
        router_id=router_id,
        available=router_record.wireguard_last_collected_at is not None,
        active_threshold_seconds=(
            settings.wireguard_active_handshake_seconds
        ),
        peer_count=len(enabled_peers),
        active_peer_count=sum(peer.active for peer in enabled_peers),
        peers=peer_responses,
    )
@router.post(
    "/poll",
    response_model=PollingRequestResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[
        Depends(require_operator),
        Depends(require_csrf_token),
    ],
)
async def request_fleet_polling(
    request: Request,
    context: Annotated[AuthContext, Depends(require_operator)],
    session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> PollingRequestResponse:
    """Queue all available active routers for immediate polling."""

    requested_at = datetime.now(timezone.utc)
    repository = RouterRepository(session)

    queued = await repository.queue_all_active_routers(
        now=requested_at,
    )

    await AuditRepository(session).record_event(
        event_type=AuditEventType.POLL_REQUESTED,
        actor=context.user,
        source_ip=get_request_source_ip(request),
        target_type="fleet",
        details={"scope": "fleet", "queued": queued},
    )

    await session.commit()

    return PollingRequestResponse(
        queued=queued,
        requested_at=requested_at,
    )


@router.post(
    "/routers/{router_id}/poll",
    response_model=PollingRequestResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[
        Depends(require_operator),
        Depends(require_csrf_token),
    ],
)
async def request_router_polling(
    router_id: int,
    request: Request,
    context: Annotated[AuthContext, Depends(require_operator)],
    session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> PollingRequestResponse:
    """Queue one router for immediate polling."""

    requested_at = datetime.now(timezone.utc)
    repository = RouterRepository(session)

    result = await repository.queue_router_for_polling(
        router_id=router_id,
        now=requested_at,
    )

    if result == "not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Router not found.",
        )

    if result == "inactive":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The router is disabled.",
        )

    if result == "in_progress":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The router is already being polled.",
        )

    await AuditRepository(session).record_event(
        event_type=AuditEventType.POLL_REQUESTED,
        actor=context.user,
        source_ip=get_request_source_ip(request),
        target_type="router",
        target_id=router_id,
        details={"scope": "router", "queued": 1},
    )

    await session.commit()

    return PollingRequestResponse(
        queued=1,
        requested_at=requested_at,
    )
