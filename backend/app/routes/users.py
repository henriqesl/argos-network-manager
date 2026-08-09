from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import (
    AuthContext,
    require_administrator,
    require_csrf_token,
)
from app.core.passwords import hash_password
from app.core.request_context import get_request_source_ip
from app.db.database import get_database_session
from app.models.audit import AuditEventType
from app.models.user import UserRole
from app.repositories.audit import AuditRepository
from app.repositories.user import UserRepository
from app.repositories.user_session import UserSessionRepository
from app.schemas.auth import UserCreate, UserResponse, UserUpdate

router = APIRouter(
    prefix="/users",
    tags=["Users"],
    dependencies=[Depends(require_administrator)],
)


@router.get("", response_model=list[UserResponse])
async def list_users(
    database_session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> list[UserResponse]:
    """List ARGOS accounts for administrator management."""

    users = await UserRepository(database_session).list_users()
    return [UserResponse.model_validate(user) for user in users]


@router.post(
    "",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_csrf_token)],
)
async def create_user(
    payload: UserCreate,
    request: Request,
    context: Annotated[AuthContext, Depends(require_administrator)],
    database_session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> UserResponse:
    """Create an ARGOS account with a selected role."""

    repository = UserRepository(database_session)

    if await repository.get_by_username(payload.username):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username already exists.",
        )

    try:
        user = await repository.create_user(
            username=payload.username,
            display_name=payload.display_name,
            password_hash=hash_password(
                payload.password.get_secret_value()
            ),
            role=payload.role,
        )
        await AuditRepository(database_session).record_event(
            event_type=AuditEventType.USER_CREATED,
            actor=context.user,
            source_ip=get_request_source_ip(request),
            target_type="user",
            target_id=user.id,
            target_label=user.username,
            details={"role": payload.role.value},
        )
        await database_session.commit()
        await database_session.refresh(user)
    except IntegrityError as error:
        await database_session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username already exists.",
        ) from error

    return UserResponse.model_validate(user)


@router.patch(
    "/{user_id}",
    response_model=UserResponse,
    dependencies=[Depends(require_csrf_token)],
)
async def update_user(
    user_id: int,
    payload: UserUpdate,
    request: Request,
    context: Annotated[AuthContext, Depends(require_administrator)],
    database_session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> UserResponse:
    """Update an account without allowing administrator lockout."""

    repository = UserRepository(database_session)
    session_repository = UserSessionRepository(database_session)
    user = await repository.get_by_id(user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    updates = payload.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields were provided for update.",
        )

    if any(value is None for value in updates.values()):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="User properties cannot be null.",
        )

    removes_administrator_access = (
        updates.get("is_active") is False
        or (
            "role" in updates
            and updates["role"] != UserRole.ADMINISTRATOR
        )
    )

    if user.id == context.user.id and removes_administrator_access:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You cannot remove your own administrator access.",
        )

    if (
        user.role == UserRole.ADMINISTRATOR.value
        and user.is_active
        and removes_administrator_access
        and await repository.count_active_administrators() <= 1
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="At least one active administrator is required.",
        )

    changed_fields = sorted(updates)
    previous_role = user.role
    previous_active = user.is_active
    password = updates.pop("password", None)
    role = updates.get("role")

    if role is not None:
        updates["role"] = role.value

    if password is not None:
        updates["password_hash"] = hash_password(
            password.get_secret_value()
        )

    user = await repository.update_user(user, updates)

    if password is not None or updates.get("is_active") is False:
        await session_repository.revoke_user_sessions(
            user_id=user.id,
            revoked_at=datetime.now(timezone.utc),
        )

    await AuditRepository(database_session).record_event(
        event_type=AuditEventType.USER_UPDATED,
        actor=context.user,
        source_ip=get_request_source_ip(request),
        target_type="user",
        target_id=user.id,
        target_label=user.username,
        details={
            "changed_fields": changed_fields,
            "role_before": previous_role,
            "role_after": user.role,
            "active_before": previous_active,
            "active_after": user.is_active,
        },
    )

    await database_session.commit()
    await database_session.refresh(user)
    return UserResponse.model_validate(user)
