from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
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


class RouterMetricSample(Base):
    """Immutable monitoring sample produced by an accepted poll."""

    __tablename__ = "router_metric_samples"
    __table_args__ = (
        Index(
            "ix_router_metric_samples_router_collected",
            "router_id",
            "collected_at",
        ),
        Index(
            "ix_router_metric_samples_collected_at",
            "collected_at",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    router_id: Mapped[int] = mapped_column(
        ForeignKey("routers.id", ondelete="CASCADE"), nullable=False
    )
    collected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    cpu_usage_percent: Mapped[float | None] = mapped_column(Float)
    memory_usage_percent: Mapped[float | None] = mapped_column(Float)
    uptime_seconds: Mapped[int | None] = mapped_column(BigInteger)
    poll_duration_ms: Mapped[int] = mapped_column(Integer, nullable=False)
    wireguard_peer_count: Mapped[int | None] = mapped_column(Integer)
    wireguard_active_peer_count: Mapped[int | None] = mapped_column(Integer)
    wireguard_rx_bytes: Mapped[int | None] = mapped_column(BigInteger)
    wireguard_tx_bytes: Mapped[int | None] = mapped_column(BigInteger)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class WireGuardPeerState(Base):
    """Current non-sensitive operational state of one WireGuard peer."""

    __tablename__ = "wireguard_peer_states"
    __table_args__ = (
        UniqueConstraint(
            "router_id",
            "peer_reference",
            name="uq_wireguard_peer_states_router_reference",
        ),
        Index(
            "ix_wireguard_peer_states_router_collected",
            "router_id",
            "collected_at",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    router_id: Mapped[int] = mapped_column(
        ForeignKey("routers.id", ondelete="CASCADE"), nullable=False
    )
    peer_reference: Mapped[str] = mapped_column(String(64), nullable=False)
    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    interface_name: Mapped[str | None] = mapped_column(String(100))
    disabled: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    last_handshake_seconds: Mapped[int | None] = mapped_column(Integer)
    rx_bytes: Mapped[int] = mapped_column(
        BigInteger, nullable=False, default=0
    )
    tx_bytes: Mapped[int] = mapped_column(
        BigInteger, nullable=False, default=0
    )
    collected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(),
        onupdate=func.now()
    )
