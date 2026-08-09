from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    Response,
    status,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import (
    AuthContext,
    get_auth_context,
    require_csrf_token,
)
from app.core.config import settings
from app.core.passwords import hash_password, verify_password
from app.core.request_context import get_request_source_ip
from app.core.session_tokens import (
    generate_session_token,
    hash_session_token,
)
from app.db.database import get_database_session
from app.models.audit import AuditEventType, AuditOutcome
from app.repositories.audit import AuditRepository
from app.repositories.user import UserRepository
from app.repositories.user_session import UserSessionRepository
from app.schemas.auth import LoginRequest, LoginResponse, UserResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])
DUMMY_PASSWORD_HASH = hash_password("argos-invalid-login-placeholder")


def _set_session_cookies(
    response: Response,
    *,
    session_token: str,
    csrf_token: str,
    maximum_age: int,
) -> None:
    response.set_cookie(
        key=settings.session_cookie_name,
        value=session_token,
        max_age=maximum_age,
        path="/",
        secure=settings.session_cookie_secure,
        httponly=True,
        samesite="strict",
    )
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=csrf_token,
        max_age=maximum_age,
        path="/",
        secure=settings.session_cookie_secure,
        httponly=False,
        samesite="strict",
    )


def _clear_session_cookies(response: Response) -> None:
    response.delete_cookie(
        settings.session_cookie_name,
        path="/",
        secure=settings.session_cookie_secure,
        httponly=True,
        samesite="strict",
    )
    response.delete_cookie(
        settings.csrf_cookie_name,
        path="/",
        secure=settings.session_cookie_secure,
        httponly=False,
        samesite="strict",
    )


def _is_locked_until(
    locked_until: datetime | None,
    now: datetime,
) -> bool:
    if locked_until is None:
        return False

    if locked_until.tzinfo is None:
        locked_until = locked_until.replace(tzinfo=timezone.utc)

    return locked_until > now


@router.post("/login", response_model=LoginResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    database_session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> LoginResponse:
    """Create a revocable browser session from valid credentials."""

    now = datetime.now(timezone.utc)
    user_repository = UserRepository(database_session)
    session_repository = UserSessionRepository(database_session)
    audit_repository = AuditRepository(database_session)
    source_ip = get_request_source_ip(request)
    await user_repository.clear_expired_lockouts(now)
    await session_repository.purge_inactive_sessions(
        now=now,
        idle_since=now - timedelta(
            minutes=settings.session_idle_timeout_minutes
        ),
    )
    user = await user_repository.get_by_username(payload.username)
    plaintext_password = payload.password.get_secret_value()

    if user is None:
        verify_password(
            plaintext_password,
            DUMMY_PASSWORD_HASH,
        )
        await audit_repository.record_event(
            event_type=AuditEventType.LOGIN_FAILED,
            outcome=AuditOutcome.FAILURE,
            actor_username=payload.username,
            source_ip=source_ip,
            target_type="user",
            target_label=payload.username,
            details={"reason": "unknown_username"},
        )
        await database_session.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    password_valid, replacement_hash = verify_password(
        plaintext_password,
        user.password_hash,
    )

    if _is_locked_until(user.locked_until, now):
        await audit_repository.record_event(
            event_type=AuditEventType.LOGIN_FAILED,
            outcome=AuditOutcome.FAILURE,
            actor=user,
            source_ip=source_ip,
            target_type="user",
            target_id=user.id,
            target_label=user.username,
            details={"reason": "account_locked"},
        )
        await database_session.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Login temporarily locked. Try again later.",
            headers={"Retry-After": str(settings.login_lockout_minutes * 60)},
        )

    if not password_valid or not user.is_active:
        if user.is_active:
            await user_repository.record_failed_login(
                user,
                now=now,
                maximum_attempts=settings.login_max_failed_attempts,
                lockout_minutes=settings.login_lockout_minutes,
            )
        await audit_repository.record_event(
            event_type=AuditEventType.LOGIN_FAILED,
            outcome=AuditOutcome.FAILURE,
            actor=user,
            source_ip=source_ip,
            target_type="user",
            target_id=user.id,
            target_label=user.username,
            details={
                "reason": (
                    "invalid_credentials"
                    if user.is_active
                    else "inactive_account"
                ),
            },
        )
        await database_session.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    await user_repository.record_successful_login(
        user,
        now=now,
        replacement_password_hash=replacement_hash,
    )
    session_token = generate_session_token()
    csrf_token = generate_session_token()
    expires_at = now + timedelta(
        hours=settings.session_absolute_timeout_hours
    )
    await session_repository.create_session(
        user_id=user.id,
        token_hash=hash_session_token(session_token),
        csrf_token_hash=hash_session_token(csrf_token),
        now=now,
        expires_at=expires_at,
    )
    await audit_repository.record_event(
        event_type=AuditEventType.LOGIN_SUCCEEDED,
        actor=user,
        source_ip=source_ip,
        target_type="user",
        target_id=user.id,
        target_label=user.username,
    )
    await database_session.commit()

    maximum_age = settings.session_absolute_timeout_hours * 3600
    _set_session_cookies(
        response,
        session_token=session_token,
        csrf_token=csrf_token,
        maximum_age=maximum_age,
    )

    return LoginResponse(
        user=UserResponse.model_validate(user),
        expires_at=expires_at,
    )


@router.get("/session", response_model=LoginResponse)
async def get_session(
    context: Annotated[AuthContext, Depends(get_auth_context)],
) -> LoginResponse:
    """Return the current authenticated session."""

    return LoginResponse(
        user=UserResponse.model_validate(context.user),
        expires_at=context.session.expires_at,
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    response: Response,
    context: Annotated[AuthContext, Depends(require_csrf_token)],
    database_session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> None:
    """Revoke the current session and clear browser cookies."""

    repository = UserSessionRepository(database_session)
    await repository.revoke_session(
        session_id=context.session.id,
        revoked_at=datetime.now(timezone.utc),
    )
    await AuditRepository(database_session).record_event(
        event_type=AuditEventType.LOGOUT,
        actor=context.user,
        source_ip=get_request_source_ip(request),
        target_type="user",
        target_id=context.user.id,
        target_label=context.user.username,
    )
    await database_session.commit()
    _clear_session_cookies(response)
