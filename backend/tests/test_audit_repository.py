import pytest
from sqlalchemy.ext.asyncio import (
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import StaticPool

from app.core.passwords import hash_password
from app.db.database import Base
from app.models.audit import AuditEventType, AuditOutcome
from app.models.user import User, UserRole
from app.repositories.audit import AuditRepository


@pytest.mark.anyio
async def test_records_and_filters_audit_events() -> None:
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        poolclass=StaticPool,
    )
    session_factory = async_sessionmaker(
        engine,
        expire_on_commit=False,
    )

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    try:
        async with session_factory() as session:
            actor = User(
                username="administrator",
                display_name="Administrator",
                password_hash=hash_password("administrator password"),
                role=UserRole.ADMINISTRATOR.value,
            )
            session.add(actor)
            await session.flush()
            repository = AuditRepository(session)

            created = await repository.record_event(
                event_type=AuditEventType.ROUTER_CREATED,
                actor=actor,
                source_ip="127.0.0.1",
                target_type="router",
                target_id=7,
                target_label="Core Router",
                details={"changed_fields": ["name", "management_ip"]},
            )
            await repository.record_event(
                event_type=AuditEventType.LOGIN_FAILED,
                outcome=AuditOutcome.FAILURE,
                actor_username="unknown",
            )
            await session.commit()

            assert created.actor_username == "administrator"
            assert created.actor_role == "administrator"
            assert created.target_id == "7"

            router_events = await repository.list_events(
                offset=0,
                limit=20,
                event_type=AuditEventType.ROUTER_CREATED,
            )
            assert [event.id for event in router_events] == [created.id]
            assert await repository.count_events(
                outcome=AuditOutcome.FAILURE,
            ) == 1
    finally:
        await engine.dispose()


@pytest.mark.anyio
async def test_rejects_sensitive_audit_detail_keys() -> None:
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        poolclass=StaticPool,
    )
    session_factory = async_sessionmaker(engine)

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    try:
        async with session_factory() as session:
            repository = AuditRepository(session)

            with pytest.raises(ValueError, match="Sensitive audit detail"):
                await repository.record_event(
                    event_type=AuditEventType.USER_UPDATED,
                    details={
                        "changes": {
                            "password_hash": "must-not-be-recorded",
                        },
                    },
                )
    finally:
        await engine.dispose()
