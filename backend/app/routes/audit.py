from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import require_administrator
from app.db.database import get_database_session
from app.models.audit import AuditEventType, AuditOutcome
from app.repositories.audit import AuditRepository
from app.schemas.audit import AuditEventListResponse


router = APIRouter(
    prefix="/audit",
    tags=["Audit"],
    dependencies=[Depends(require_administrator)],
)


@router.get("", response_model=AuditEventListResponse)
async def list_audit_events(
    session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    event_type: AuditEventType | None = None,
    outcome: AuditOutcome | None = None,
    actor_user_id: Annotated[int | None, Query(ge=1)] = None,
    target_type: Annotated[
        str | None,
        Query(min_length=1, max_length=32),
    ] = None,
) -> AuditEventListResponse:
    """Return a filtered, immutable audit history to administrators."""

    repository = AuditRepository(session)
    filters = {
        "event_type": event_type,
        "outcome": outcome,
        "actor_user_id": actor_user_id,
        "target_type": target_type,
    }
    events = await repository.list_events(
        offset=offset,
        limit=limit,
        **filters,
    )
    total = await repository.count_events(**filters)

    return AuditEventListResponse(
        items=events,
        total=total,
        offset=offset,
        limit=limit,
    )
