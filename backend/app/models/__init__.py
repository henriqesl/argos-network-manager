"""Register every SQLAlchemy model on the shared metadata."""

from app.models.alert import Alert
from app.models.audit import AuditEvent
from app.models.notification import AlertNotification
from app.models.observability import RouterMetricSample, WireGuardPeerState
from app.models.polling_worker import PollingWorkerRecord
from app.models.router import Router
from app.models.user import User, UserSession


__all__ = [
    "Alert",
    "AlertNotification",
    "AuditEvent",
    "PollingWorkerRecord",
    "Router",
    "RouterMetricSample",
    "User",
    "UserSession",
    "WireGuardPeerState",
]
