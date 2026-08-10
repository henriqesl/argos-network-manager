from datetime import datetime
from enum import Enum

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class AlertType(str, Enum):
    ROUTER_OFFLINE = "router_offline"
    CPU_HIGH = "cpu_high"
    MEMORY_HIGH = "memory_high"
    POLLING_FAILURES = "polling_failures"
    CERTIFICATE_EXPIRING = "certificate_expiring"
    ROUTEROS_OUTDATED = "routeros_outdated"
    WIREGUARD_PEER_INACTIVE = "wireguard_peer_inactive"


class AlertSeverity(str, Enum):
    WARNING = "warning"
    CRITICAL = "critical"


class AlertStatus(str, Enum):
    OPEN = "open"
    ACKNOWLEDGED = "acknowledged"
    RESOLVED = "resolved"


class Alert(Base):
    """A detected operational incident and its lifecycle."""

    __tablename__ = "alerts"
    __table_args__ = (
        CheckConstraint(
            "alert_type IN ('router_offline', 'cpu_high', "
            "'memory_high', 'polling_failures', "
            "'certificate_expiring', 'routeros_outdated', "
            "'wireguard_peer_inactive')",
            name="ck_alerts_alert_type",
        ),
        CheckConstraint(
            "severity IN ('warning', 'critical')",
            name="ck_alerts_severity",
        ),
        CheckConstraint(
            "status IN ('open', 'acknowledged', 'resolved')",
            name="ck_alerts_status",
        ),
        CheckConstraint(
            "(status = 'resolved' AND active_slot IS NULL) OR "
            "(status != 'resolved' AND active_slot = 1)",
            name="ck_alerts_active_slot",
        ),
        UniqueConstraint(
            "router_id",
            "alert_type",
            "active_slot",
            name="uq_alerts_router_type_active",
        ),
        Index("ix_alerts_status_triggered", "status", "last_triggered_at"),
        Index("ix_alerts_router_triggered", "router_id", "last_triggered_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    router_id: Mapped[int] = mapped_column(
        ForeignKey("routers.id", ondelete="CASCADE"), nullable=False
    )
    router_name: Mapped[str] = mapped_column(String(100), nullable=False)
    alert_type: Mapped[str] = mapped_column(String(32), nullable=False)
    severity: Mapped[str] = mapped_column(String(16), nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default=AlertStatus.OPEN.value
    )
    active_slot: Mapped[int | None] = mapped_column(
        Integer, nullable=True, default=1
    )
    observed_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    threshold_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    observed_text: Mapped[str | None] = mapped_column(String(50), nullable=True)
    threshold_text: Mapped[str | None] = mapped_column(String(50), nullable=True)
    first_triggered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    last_triggered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    acknowledged_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    acknowledged_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    resolved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(),
        onupdate=func.now()
    )
