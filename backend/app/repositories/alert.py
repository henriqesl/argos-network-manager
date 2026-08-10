from datetime import datetime

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.alert import Alert, AlertSeverity, AlertStatus, AlertType


class AlertRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, alert_id: int) -> Alert | None:
        return await self._session.get(Alert, alert_id)

    async def get_active(
        self, router_id: int, alert_type: AlertType
    ) -> Alert | None:
        return await self._session.scalar(
            select(Alert).where(
                Alert.router_id == router_id,
                Alert.alert_type == alert_type.value,
                Alert.active_slot == 1,
            )
        )

    async def open_or_refresh(
        self,
        *,
        router_id: int,
        router_name: str,
        alert_type: AlertType,
        severity: AlertSeverity,
        observed_value: float | None,
        threshold_value: float | None,
        observed_text: str | None,
        threshold_text: str | None,
        triggered_at: datetime,
    ) -> Alert:
        alert = await self.get_active(router_id, alert_type)
        if alert is None:
            alert = Alert(
                router_id=router_id,
                router_name=router_name,
                alert_type=alert_type.value,
                severity=severity.value,
                status=AlertStatus.OPEN.value,
                active_slot=1,
                observed_value=observed_value,
                threshold_value=threshold_value,
                observed_text=observed_text,
                threshold_text=threshold_text,
                first_triggered_at=triggered_at,
                last_triggered_at=triggered_at,
            )
            self._session.add(alert)
        else:
            alert.router_name = router_name
            alert.severity = severity.value
            alert.observed_value = observed_value
            alert.threshold_value = threshold_value
            alert.observed_text = observed_text
            alert.threshold_text = threshold_text
            alert.last_triggered_at = triggered_at
        await self._session.flush()
        return alert

    async def resolve_active(
        self,
        *,
        router_id: int,
        alert_type: AlertType,
        resolved_at: datetime,
    ) -> Alert | None:
        alert = await self.get_active(router_id, alert_type)
        if alert is not None:
            alert.status = AlertStatus.RESOLVED.value
            alert.active_slot = None
            alert.resolved_at = resolved_at
            await self._session.flush()
        return alert

    async def resolve_all_for_router(
        self, *, router_id: int, resolved_at: datetime
    ) -> list[Alert]:
        result = await self._session.scalars(
            select(Alert).where(
                Alert.router_id == router_id,
                Alert.active_slot == 1,
            )
        )
        alerts = list(result)
        for alert in alerts:
            alert.status = AlertStatus.RESOLVED.value
            alert.active_slot = None
            alert.resolved_at = resolved_at
        await self._session.flush()
        return alerts

    async def acknowledge(
        self, alert: Alert, *, user_id: int, acknowledged_at: datetime
    ) -> Alert:
        alert.status = AlertStatus.ACKNOWLEDGED.value
        alert.acknowledged_by_user_id = user_id
        alert.acknowledged_at = acknowledged_at
        await self._session.flush()
        return alert

    async def list_alerts(
        self,
        *,
        offset: int,
        limit: int,
        status: AlertStatus | None = None,
        alert_type: AlertType | None = None,
        severity: AlertSeverity | None = None,
        router_id: int | None = None,
        active_only: bool = False,
    ) -> list[Alert]:
        statement = self._filtered_statement(
            status=status, alert_type=alert_type, severity=severity,
            router_id=router_id, active_only=active_only
        )
        result = await self._session.scalars(
            statement.order_by(
                Alert.last_triggered_at.desc(), Alert.id.desc()
            ).offset(offset).limit(limit)
        )
        return list(result)

    async def count_alerts(self, **filters: object) -> int:
        statement = self._filtered_statement(**filters).with_only_columns(
            func.count(Alert.id)
        ).order_by(None)
        return int(await self._session.scalar(statement) or 0)

    @staticmethod
    def _filtered_statement(
        *,
        status: AlertStatus | None = None,
        alert_type: AlertType | None = None,
        severity: AlertSeverity | None = None,
        router_id: int | None = None,
        active_only: bool = False,
    ) -> Select[tuple[Alert]]:
        statement = select(Alert)
        if status is not None:
            statement = statement.where(Alert.status == status.value)
        if alert_type is not None:
            statement = statement.where(Alert.alert_type == alert_type.value)
        if severity is not None:
            statement = statement.where(Alert.severity == severity.value)
        if router_id is not None:
            statement = statement.where(Alert.router_id == router_id)
        if active_only:
            statement = statement.where(Alert.active_slot == 1)
        return statement
