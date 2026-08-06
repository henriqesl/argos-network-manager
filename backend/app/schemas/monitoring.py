from datetime import datetime
from enum import Enum

from pydantic import BaseModel


class PollingWorkerStatus(str, Enum):
    """Possible persisted states of the standalone poller."""

    DISABLED = "disabled"
    RUNNING = "running"
    STALE = "stale"
    STOPPED = "stopped"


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
