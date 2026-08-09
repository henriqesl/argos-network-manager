from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import (
    AuthContext, require_csrf_token, require_operator, require_viewer
)
from app.core.request_context import get_request_source_ip
from app.db.database import get_database_session
from app.models.alert import AlertSeverity, AlertStatus, AlertType
from app.models.audit import AuditEventType
from app.repositories.alert import AlertRepository
from app.repositories.audit import AuditRepository
from app.schemas.alert import AlertListResponse, AlertResponse


router = APIRouter(
    prefix="/alerts", tags=["Alerts"], dependencies=[Depends(require_viewer)]
)


@router.get("", response_model=AlertListResponse)
async def list_alerts(
    session: Annotated[AsyncSession, Depends(get_database_session)],
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    alert_status: Annotated[AlertStatus | None, Query(alias="status")] = None,
    alert_type: AlertType | None = None,
    severity: AlertSeverity | None = None,
    router_id: Annotated[int | None, Query(ge=1)] = None,
    active_only: bool = False,
) -> AlertListResponse:
    repository = AlertRepository(session)
    filters = {
        "status": alert_status, "alert_type": alert_type,
        "severity": severity, "router_id": router_id,
        "active_only": active_only,
    }
    alerts = await repository.list_alerts(
        offset=offset, limit=limit, **filters
    )
    total = await repository.count_alerts(**filters)
    return AlertListResponse(
        items=alerts, total=total, offset=offset, limit=limit
    )


@router.post(
    "/{alert_id}/acknowledge",
    response_model=AlertResponse,
    dependencies=[Depends(require_operator), Depends(require_csrf_token)],
)
async def acknowledge_alert(
    alert_id: int,
    request: Request,
    context: Annotated[AuthContext, Depends(require_operator)],
    session: Annotated[AsyncSession, Depends(get_database_session)],
) -> AlertResponse:
    repository = AlertRepository(session)
    alert = await repository.get_by_id(alert_id)
    if alert is None:
        raise HTTPException(status_code=404, detail="Alert not found.")
    if alert.status == AlertStatus.RESOLVED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Resolved alerts cannot be acknowledged.",
        )
    if alert.status == AlertStatus.OPEN.value:
        await repository.acknowledge(
            alert, user_id=context.user.id,
            acknowledged_at=datetime.now(timezone.utc)
        )
        await AuditRepository(session).record_event(
            event_type=AuditEventType.ALERT_ACKNOWLEDGED,
            actor=context.user,
            source_ip=get_request_source_ip(request),
            target_type="alert", target_id=alert.id,
            target_label=alert.router_name,
            details={
                "alert_type": alert.alert_type,
                "router_id": alert.router_id,
            },
        )
        await session.commit()
        await session.refresh(alert)
    return AlertResponse.model_validate(alert)
