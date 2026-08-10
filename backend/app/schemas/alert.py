from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.alert import AlertSeverity, AlertStatus, AlertType


class AlertResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    router_id: int
    router_name: str
    alert_type: AlertType
    severity: AlertSeverity
    status: AlertStatus
    observed_value: float | None
    threshold_value: float | None
    observed_text: str | None
    threshold_text: str | None
    first_triggered_at: datetime
    last_triggered_at: datetime
    acknowledged_at: datetime | None
    acknowledged_by_user_id: int | None
    resolved_at: datetime | None


class AlertListResponse(BaseModel):
    items: list[AlertResponse]
    total: int = Field(ge=0)
    offset: int = Field(ge=0)
    limit: int = Field(ge=1, le=200)
