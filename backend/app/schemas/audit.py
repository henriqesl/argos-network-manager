from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.models.audit import AuditEventType, AuditOutcome


class AuditEventResponse(BaseModel):
    """Safe audit event returned to an administrator."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_type: AuditEventType
    outcome: AuditOutcome
    actor_user_id: int | None
    actor_username: str | None
    actor_role: str | None
    source_ip: str | None
    target_type: str | None
    target_id: str | None
    target_label: str | None
    details: dict[str, Any]
    created_at: datetime


class AuditEventListResponse(BaseModel):
    """Paginated collection of audit events."""

    items: list[AuditEventResponse]
    total: int = Field(ge=0)
    offset: int = Field(ge=0)
    limit: int = Field(ge=1, le=200)
