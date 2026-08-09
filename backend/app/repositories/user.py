from datetime import datetime, timedelta

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserRole


class UserRepository:
    """Persist and query ARGOS user accounts."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, user_id: int) -> User | None:
        return await self._session.get(User, user_id)

    async def get_by_username(self, username: str) -> User | None:
        return await self._session.scalar(
            select(User).where(User.username == username)
        )

    async def count_users(self) -> int:
        return int(
            await self._session.scalar(
                select(func.count()).select_from(User)
            )
            or 0
        )

    async def list_users(self) -> list[User]:
        result = await self._session.scalars(
            select(User).order_by(User.username)
        )
        return list(result.all())

    async def create_user(
        self,
        *,
        username: str,
        display_name: str,
        password_hash: str,
        role: UserRole,
    ) -> User:
        user = User(
            username=username,
            display_name=display_name,
            password_hash=password_hash,
            role=role.value,
        )
        self._session.add(user)
        await self._session.flush()
        return user

    async def record_failed_login(
        self,
        user: User,
        *,
        now: datetime,
        maximum_attempts: int,
        lockout_minutes: int,
    ) -> None:
        user.failed_login_attempts += 1

        if user.failed_login_attempts >= maximum_attempts:
            user.locked_until = now + timedelta(
                minutes=lockout_minutes
            )

        await self._session.flush()

    async def record_successful_login(
        self,
        user: User,
        *,
        now: datetime,
        replacement_password_hash: str | None,
    ) -> None:
        user.last_login_at = now
        user.failed_login_attempts = 0
        user.locked_until = None

        if replacement_password_hash is not None:
            user.password_hash = replacement_password_hash

        await self._session.flush()

    async def deactivate_user(self, user: User) -> None:
        user.is_active = False
        await self._session.flush()

    async def update_user(
        self,
        user: User,
        updates: dict[str, object],
    ) -> User:
        for field, value in updates.items():
            setattr(user, field, value)

        await self._session.flush()
        return user

    async def count_active_administrators(self) -> int:
        return int(
            await self._session.scalar(
                select(func.count())
                .select_from(User)
                .where(
                    User.is_active.is_(True),
                    User.role == UserRole.ADMINISTRATOR.value,
                )
            )
            or 0
        )

    async def clear_expired_lockouts(self, now: datetime) -> int:
        result = await self._session.execute(
            update(User)
            .where(
                User.locked_until.is_not(None),
                User.locked_until <= now,
            )
            .values(
                failed_login_attempts=0,
                locked_until=None,
            )
        )
        return int(result.rowcount or 0)
