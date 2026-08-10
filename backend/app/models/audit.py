from datetime import datetime
from enum import Enum
from typing import Any

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class AuditEventType(str, Enum):
    """Stable identifiers for security and operational events."""

    LOGIN_SUCCEEDED = "login_succeeded"
    LOGIN_FAILED = "login_failed"
    LOGOUT = "logout"
    USER_CREATED = "user_created"
    USER_UPDATED = "user_updated"
    ROUTER_CREATED = "router_created"
    ROUTER_UPDATED = "router_updated"
    ROUTER_DEACTIVATED = "router_deactivated"
    POLL_REQUESTED = "poll_requested"
    ALERT_ACKNOWLEDGED = "alert_acknowledged"


class AuditOutcome(str, Enum):
    """Result recorded for an audited action."""

    SUCCESS = "success"
    FAILURE = "failure"


class AuditEvent(Base):
    """Append-only record of a security or operational action."""

    __tablename__ = "audit_events"
    __table_args__ = (
        CheckConstraint(
            "outcome IN ('success', 'failure')",
            name="ck_audit_events_outcome",
        ),
        Index(
            "ix_audit_events_event_created",
            "event_type",
            "created_at",
        ),
        Index(
            "ix_audit_events_actor_created",
            "actor_user_id",
            "created_at",
        ),
        Index(
            "ix_audit_events_target_created",
            "target_type",
            "target_id",
            "created_at",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    outcome: Mapped[str] = mapped_column(String(16), nullable=False)
    actor_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    actor_username: Mapped[str | None] = mapped_column(
        String(64), nullable=True
    )
    actor_role: Mapped[str | None] = mapped_column(
        String(20), nullable=True
    )
    source_ip: Mapped[str | None] = mapped_column(
        String(45), nullable=True
    )
    target_type: Mapped[str | None] = mapped_column(
        String(32), nullable=True
    )
    target_id: Mapped[str | None] = mapped_column(
        String(64), nullable=True
    )
    target_label: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )
    details: Mapped[dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
        default=dict,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        index=True,
    )
