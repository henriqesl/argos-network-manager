from collections.abc import Mapping, Sequence
from typing import Any

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditEvent, AuditEventType, AuditOutcome
from app.models.user import User


SENSITIVE_KEY_PARTS = {
    "authorization",
    "credential",
    "password",
    "secret",
    "token",
}


def assert_safe_audit_details(value: Any) -> None:
    """Reject audit metadata whose keys may contain credentials."""

    if isinstance(value, Mapping):
        for key, nested_value in value.items():
            normalized_key = str(key).lower()

            if any(part in normalized_key for part in SENSITIVE_KEY_PARTS):
                raise ValueError(
                    f"Sensitive audit detail key is not allowed: {key}"
                )

            assert_safe_audit_details(nested_value)
    elif isinstance(value, Sequence) and not isinstance(
        value,
        (str, bytes, bytearray),
    ):
        for nested_value in value:
            assert_safe_audit_details(nested_value)


class AuditRepository:
    """Persist and query append-only audit events."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def record_event(
        self,
        *,
        event_type: AuditEventType,
        outcome: AuditOutcome = AuditOutcome.SUCCESS,
        actor: User | None = None,
        actor_username: str | None = None,
        source_ip: str | None = None,
        target_type: str | None = None,
        target_id: str | int | None = None,
        target_label: str | None = None,
        details: dict[str, Any] | None = None,
    ) -> AuditEvent:
        """Add an event to the current transaction without committing it."""

        safe_details = details or {}
        assert_safe_audit_details(safe_details)

        event = AuditEvent(
            event_type=event_type.value,
            outcome=outcome.value,
            actor_user_id=actor.id if actor else None,
            actor_username=actor.username if actor else actor_username,
            actor_role=actor.role if actor else None,
            source_ip=source_ip,
            target_type=target_type,
            target_id=str(target_id) if target_id is not None else None,
            target_label=target_label,
            details=safe_details,
        )
        self._session.add(event)
        await self._session.flush()
        return event

    async def list_events(
        self,
        *,
        offset: int,
        limit: int,
        event_type: AuditEventType | None = None,
        outcome: AuditOutcome | None = None,
        actor_user_id: int | None = None,
        target_type: str | None = None,
    ) -> list[AuditEvent]:
        """Return filtered events in reverse chronological order."""

        statement = self._filtered_statement(
            event_type=event_type,
            outcome=outcome,
            actor_user_id=actor_user_id,
            target_type=target_type,
        )
        result = await self._session.scalars(
            statement
            .order_by(AuditEvent.created_at.desc(), AuditEvent.id.desc())
            .offset(offset)
            .limit(limit)
        )
        return list(result)

    async def count_events(
        self,
        *,
        event_type: AuditEventType | None = None,
        outcome: AuditOutcome | None = None,
        actor_user_id: int | None = None,
        target_type: str | None = None,
    ) -> int:
        """Count events matching the supplied filters."""

        statement = self._filtered_statement(
            event_type=event_type,
            outcome=outcome,
            actor_user_id=actor_user_id,
            target_type=target_type,
        ).with_only_columns(func.count(AuditEvent.id)).order_by(None)
        return int(await self._session.scalar(statement) or 0)

    @staticmethod
    def _filtered_statement(
        *,
        event_type: AuditEventType | None,
        outcome: AuditOutcome | None,
        actor_user_id: int | None,
        target_type: str | None,
    ) -> Select[tuple[AuditEvent]]:
        statement = select(AuditEvent)

        if event_type is not None:
            statement = statement.where(
                AuditEvent.event_type == event_type.value
            )
        if outcome is not None:
            statement = statement.where(
                AuditEvent.outcome == outcome.value
            )
        if actor_user_id is not None:
            statement = statement.where(
                AuditEvent.actor_user_id == actor_user_id
            )
        if target_type is not None:
            statement = statement.where(
                AuditEvent.target_type == target_type
            )

        return statement
