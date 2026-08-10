from datetime import datetime
from enum import Enum

from pydantic import BaseModel


class PollingWorkerStatus(str, Enum):
    """Possible persisted states of the standalone poller."""

    DISABLED = "disabled"
    RUNNING = "running"
    STALE = "stale"
    STOPPED = "stopped"


class MetricRange(str, Enum):
    ONE_HOUR = "1h"
    ONE_DAY = "24h"
    SEVEN_DAYS = "7d"
    THIRTY_DAYS = "30d"


class PollingSummaryResponse(BaseModel):
    """Summary returned after a router polling batch."""

    total: int
    online: int
    offline: int
    errors: int


class PollingRequestResponse(BaseModel):
    """Result returned after queuing polling work."""

    queued: int
    requested_at: datetime


class MonitoringStatusResponse(BaseModel):
    """Database-backed monitoring scheduler status."""

    polling_enabled: bool
    polling_mode: str
    worker_status: PollingWorkerStatus
    worker_id: str | None
    worker_started_at: datetime | None
    worker_last_heartbeat_at: datetime | None
    cycle_in_progress: bool
    active_routers: int
    due_routers: int
    leased_routers: int
    poll_interval_seconds: int
    last_started_at: datetime | None
    last_finished_at: datetime | None
    alert_webhook_enabled: bool
    alert_notifications_pending: int
    alert_notifications_dead: int


class MetricPointResponse(BaseModel):
    collected_at: datetime
    availability_percent: float
    cpu_usage_percent: float | None
    memory_usage_percent: float | None
    uptime_seconds: int | None
    poll_duration_ms: float | None
    wireguard_peer_count: int | None
    wireguard_active_peer_count: int | None
    wireguard_rx_bytes: int | None
    wireguard_tx_bytes: int | None


class MetricHistoryResponse(BaseModel):
    router_id: int
    range: MetricRange
    from_at: datetime
    to_at: datetime
    sample_count: int
    points: list[MetricPointResponse]


class WireGuardPeerResponse(BaseModel):
    display_name: str
    interface_name: str | None
    disabled: bool
    active: bool
    last_handshake_seconds: int | None
    rx_bytes: int
    tx_bytes: int
    collected_at: datetime


class WireGuardTelemetryResponse(BaseModel):
    router_id: int
    available: bool
    active_threshold_seconds: int
    peer_count: int
    active_peer_count: int
    peers: list[WireGuardPeerResponse]
