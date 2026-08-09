from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import delete, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserSession


@dataclass(frozen=True, slots=True)
class ActiveSession:
    """Authenticated user and the matching persisted session."""

    user: User
    session: UserSession


class UserSessionRepository:
    """Persist and validate opaque user sessions."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create_session(
        self,
        *,
        user_id: int,
        token_hash: str,
        csrf_token_hash: str,
        now: datetime,
        expires_at: datetime,
    ) -> UserSession:
        user_session = UserSession(
            user_id=user_id,
            token_hash=token_hash,
            csrf_token_hash=csrf_token_hash,
            last_seen_at=now,
            expires_at=expires_at,
        )
        self._session.add(user_session)
        await self._session.flush()
        return user_session

    async def get_active_session(
        self,
        *,
        token_hash: str,
        now: datetime,
        idle_since: datetime,
    ) -> ActiveSession | None:
        statement = (
            select(UserSession, User)
            .join(User, User.id == UserSession.user_id)
            .where(
                UserSession.token_hash == token_hash,
                UserSession.revoked_at.is_(None),
                UserSession.expires_at > now,
                UserSession.last_seen_at >= idle_since,
                User.is_active.is_(True),
            )
        )
        row = (await self._session.execute(statement)).one_or_none()

        if row is None:
            return None

        return ActiveSession(user=row[1], session=row[0])

    async def touch_if_stale(
        self,
        *,
        session_id: int,
        touched_before: datetime,
        now: datetime,
    ) -> bool:
        result = await self._session.execute(
            update(UserSession)
            .where(
                UserSession.id == session_id,
                UserSession.last_seen_at < touched_before,
                UserSession.revoked_at.is_(None),
            )
            .values(last_seen_at=now)
            .execution_options(synchronize_session=False)
        )
        return bool(result.rowcount)

    async def revoke_session(
        self,
        *,
        session_id: int,
        revoked_at: datetime,
    ) -> bool:
        result = await self._session.execute(
            update(UserSession)
            .where(
                UserSession.id == session_id,
                UserSession.revoked_at.is_(None),
            )
            .values(revoked_at=revoked_at)
        )
        return bool(result.rowcount)

    async def revoke_user_sessions(
        self,
        *,
        user_id: int,
        revoked_at: datetime,
    ) -> int:
        result = await self._session.execute(
            update(UserSession)
            .where(
                UserSession.user_id == user_id,
                UserSession.revoked_at.is_(None),
            )
            .values(revoked_at=revoked_at)
        )
        return int(result.rowcount or 0)

    async def purge_inactive_sessions(
        self,
        *,
        now: datetime,
        idle_since: datetime,
    ) -> int:
        result = await self._session.execute(
            delete(UserSession).where(
                or_(
                    UserSession.revoked_at.is_not(None),
                    UserSession.expires_at <= now,
                    UserSession.last_seen_at < idle_since,
                )
            )
        )
        return int(result.rowcount or 0)
