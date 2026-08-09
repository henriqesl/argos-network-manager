import hmac
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.session_tokens import hash_session_token
from app.db.database import get_database_session
from app.models.user import User, UserRole, UserSession
from app.repositories.user_session import UserSessionRepository


@dataclass(frozen=True, slots=True)
class AuthContext:
    """Current authenticated user and browser session."""

    user: User
    session: UserSession


def authentication_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required.",
    )


async def get_auth_context(
    request: Request,
    database_session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> AuthContext:
    """Authenticate an opaque cookie session from persistent state."""

    token = request.cookies.get(settings.session_cookie_name)

    if not token:
        raise authentication_error()

    now = datetime.now(timezone.utc)
    repository = UserSessionRepository(database_session)
    active = await repository.get_active_session(
        token_hash=hash_session_token(token),
        now=now,
        idle_since=now - timedelta(
            minutes=settings.session_idle_timeout_minutes
        ),
    )

    if active is None:
        raise authentication_error()

    touched = await repository.touch_if_stale(
        session_id=active.session.id,
        touched_before=now - timedelta(
            seconds=settings.session_touch_interval_seconds
        ),
        now=now,
    )

    if touched:
        await database_session.commit()

    return AuthContext(
        user=active.user,
        session=active.session,
    )


async def require_csrf_token(
    request: Request,
    context: Annotated[AuthContext, Depends(get_auth_context)],
) -> AuthContext:
    """Validate a double-submit CSRF token against persisted state."""

    cookie_token = request.cookies.get(settings.csrf_cookie_name)
    header_token = request.headers.get("X-CSRF-Token")

    if (
        not cookie_token
        or not header_token
        or not hmac.compare_digest(cookie_token, header_token)
        or not hmac.compare_digest(
            hash_session_token(header_token),
            context.session.csrf_token_hash,
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF validation failed.",
        )

    return context


async def require_viewer(
    context: Annotated[AuthContext, Depends(get_auth_context)],
) -> AuthContext:
    """Allow any authenticated ARGOS role."""

    return context


async def require_operator(
    context: Annotated[AuthContext, Depends(get_auth_context)],
) -> AuthContext:
    """Allow operators and administrators to mutate operations."""

    if context.user.role not in {
        UserRole.OPERATOR.value,
        UserRole.ADMINISTRATOR.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Operator permission required.",
        )

    return context


async def require_administrator(
    context: Annotated[AuthContext, Depends(get_auth_context)],
) -> AuthContext:
    """Allow only administrators to manage protected resources."""

    if context.user.role != UserRole.ADMINISTRATOR.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator permission required.",
        )

    return context
