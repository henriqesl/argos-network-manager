from typing import Annotated

from datetime import datetime, timezone

from app.core.config import settings
from app.polling.policies import calculate_initial_poll_at

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    Request,
    status,
)
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.credential_cipher import (
    CredentialCipher,
    get_credential_cipher,
)
from app.auth.dependencies import (
    AuthContext,
    require_administrator,
    require_csrf_token,
    require_viewer,
)

from app.db.database import get_database_session
from app.core.request_context import get_request_source_ip
from app.models.audit import AuditEventType
from app.repositories.audit import AuditRepository
from app.repositories.alert import AlertRepository
from app.repositories.router import RouterRepository
from app.repositories.observability import ObservabilityRepository
from app.repositories.notification import AlertNotificationRepository
from app.schemas.router import (
    RouterCreate,
    RouterListResponse,
    RouterResponse,
    RouterUpdate,
)

from app.services.routeros import (
    RouterOSConnectionError,
    RouterOSDataError,
    RouterOSTLSConfigurationError,
    collect_router_snapshot,
)
from app.services.observability import summarize_wireguard_peers


router = APIRouter(
    prefix="/routers",
    tags=["Routers"],
    dependencies=[Depends(require_viewer)],
)


@router.get(
    "",
    response_model=RouterListResponse,
)
async def list_routers(
    session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
    offset: Annotated[
        int,
        Query(ge=0),
    ] = 0,
    limit: Annotated[
        int,
        Query(ge=1, le=500),
    ] = 100,
) -> RouterListResponse:
    """Return a paginated list of registered routers."""

    repository = RouterRepository(session)

    routers = await repository.list_routers(
        offset=offset,
        limit=limit,
    )

    total = await repository.count_routers()

    return RouterListResponse(
        items=routers,
        total=total,
        offset=offset,
        limit=limit,
    )


@router.get(
    "/{router_id}",
    response_model=RouterResponse,
)
async def get_router(
    router_id: int,
    session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> RouterResponse:
    """Return the details of a registered router."""

    repository = RouterRepository(session)

    router_record = await repository.get_by_id(router_id)

    if router_record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Router not found.",
        )

    return RouterResponse.model_validate(router_record)


@router.post(
    "",
    response_model=RouterResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_administrator),
        Depends(require_csrf_token),
    ],
)
async def create_router(
    payload: RouterCreate,
    request: Request,
    context: Annotated[AuthContext, Depends(require_administrator)],
    session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
    credential_cipher: Annotated[
        CredentialCipher,
        Depends(get_credential_cipher),
    ],
) -> RouterResponse:
    """Validate and register a router with encrypted credentials."""

    repository = RouterRepository(session)

    existing_router = await repository.get_by_management_ip(
        payload.management_ip
    )

    if existing_router is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "A router with this management IP "
                "is already registered."
            ),
        )

    plaintext_password = payload.password.get_secret_value()

    try:
        router_snapshot = await collect_router_snapshot(
            management_ip=payload.management_ip,
            api_port=payload.api_port,
            username=payload.username,
            password=plaintext_password,
        )

    except RouterOSTLSConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=(
                "RouterOS TLS trust is not configured "
                "on the ARGOS server."
            ),
        ) from exc

    except (RouterOSConnectionError, RouterOSDataError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                "ARGOS could not establish a trusted "
                "RouterOS API connection."
            ),
        ) from exc

    password_ciphertext = credential_cipher.encrypt(
        plaintext_password
    )

    try:
        router_record = await repository.create_router(
            name=payload.name,
            management_ip=payload.management_ip,
            public_ip=payload.public_ip,
            api_port=payload.api_port,
            username=payload.username,
            password_ciphertext=password_ciphertext,
            model=router_snapshot.model,
            identity=router_snapshot.identity,
            routeros_version=router_snapshot.routeros_version,
            certificate_expires_at=(
                router_snapshot.certificate_expires_at
            ),
            cpu_usage_percent=router_snapshot.cpu_usage_percent,
            memory_usage_percent=(
                router_snapshot.memory_usage_percent
            ),
            uptime_seconds=router_snapshot.uptime_seconds,
            checked_at=router_snapshot.checked_at,
        )

        router_record.next_poll_at = calculate_initial_poll_at(
            now=router_snapshot.checked_at,
            router_id=router_record.id,
            stagger_window_seconds=(
                settings.poll_initial_stagger_seconds
            ),
        )

        observability_repository = ObservabilityRepository(session)
        wireguard_summary = None
        if router_snapshot.wireguard_peers is not None:
            wireguard_summary = summarize_wireguard_peers(
                router_snapshot.wireguard_peers,
                active_threshold=(
                    settings.wireguard_active_handshake_seconds
                ),
            )
            router_record.wireguard_peer_count = (
                wireguard_summary.peer_count
            )
            router_record.wireguard_active_peer_count = (
                wireguard_summary.active_peer_count
            )
            router_record.wireguard_rx_bytes = wireguard_summary.rx_bytes
            router_record.wireguard_tx_bytes = wireguard_summary.tx_bytes
            router_record.wireguard_last_collected_at = (
                router_snapshot.checked_at
            )
            await observability_repository.replace_wireguard_peers(
                router_id=router_record.id,
                peers=router_snapshot.wireguard_peers,
                collected_at=router_snapshot.checked_at,
            )

        await observability_repository.add_metric_sample(
            router_id=router_record.id,
            collected_at=router_snapshot.checked_at,
            status="online",
            cpu_usage_percent=router_snapshot.cpu_usage_percent,
            memory_usage_percent=router_snapshot.memory_usage_percent,
            uptime_seconds=router_snapshot.uptime_seconds,
            poll_duration_ms=0,
            wireguard_peer_count=(
                wireguard_summary.peer_count
                if wireguard_summary is not None
                else None
            ),
            wireguard_active_peer_count=(
                wireguard_summary.active_peer_count
                if wireguard_summary is not None
                else None
            ),
            wireguard_rx_bytes=(
                wireguard_summary.rx_bytes
                if wireguard_summary is not None
                else None
            ),
            wireguard_tx_bytes=(
                wireguard_summary.tx_bytes
                if wireguard_summary is not None
                else None
            ),
        )

        await session.flush()

        await AuditRepository(session).record_event(
            event_type=AuditEventType.ROUTER_CREATED,
            actor=context.user,
            source_ip=get_request_source_ip(request),
            target_type="router",
            target_id=router_record.id,
            target_label=router_record.name,
            details={
                "management_ip": router_record.management_ip,
                "api_port": router_record.api_port,
            },
        )

        await session.commit()
        await session.refresh(router_record)

    except IntegrityError as exc:
        await session.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "A router with this management IP "
                "is already registered."
            ),
        ) from exc

    return RouterResponse.model_validate(router_record)


@router.patch(
    "/{router_id}",
    response_model=RouterResponse,
    dependencies=[
        Depends(require_administrator),
        Depends(require_csrf_token),
    ],
)
async def update_router(
    router_id: int,
    payload: RouterUpdate,
    request: Request,
    context: Annotated[AuthContext, Depends(require_administrator)],
    session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> RouterResponse:
    """Update safe router properties."""

    repository = RouterRepository(session)

    router_record = await repository.get_by_id(router_id)

    if router_record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Router not found.",
        )

    updates = payload.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields were provided for update.",
        )

    changed_fields = sorted(updates)
    was_active = router_record.is_active

    if "is_active" in updates:
        if updates["is_active"] is False:
            updates["status"] = "disabled"
            updates["last_error"] = None
            updates["next_poll_at"] = None
            updates["poll_lease_until"] = None
            updates["poll_lease_owner"] = None

        elif router_record.is_active is False:
            now = datetime.now(timezone.utc)

            updates["status"] = "unknown"
            updates["last_error"] = None
            updates["consecutive_failures"] = 0
            updates["poll_lease_until"] = None
            updates["poll_lease_owner"] = None
            updates["next_poll_at"] = calculate_initial_poll_at(
                now=now,
                router_id=router_record.id,
                stagger_window_seconds=(
                    settings.poll_initial_stagger_seconds
                ),
            )
            

    router_record = await repository.update_router(
        router_record,
        updates,
    )

    was_deactivated = was_active and not router_record.is_active
    if was_deactivated:
        resolved_at = datetime.now(timezone.utc)
        resolved_alerts = await AlertRepository(session).resolve_all_for_router(
            router_id=router_record.id,
            resolved_at=resolved_at,
        )
        if settings.alert_webhook_url:
            notification_repository = AlertNotificationRepository(session)
            for alert in resolved_alerts:
                await notification_repository.enqueue(
                    alert=alert,
                    event_type="resolved",
                    occurred_at=resolved_at,
                )
    await AuditRepository(session).record_event(
        event_type=(
            AuditEventType.ROUTER_DEACTIVATED
            if was_deactivated
            else AuditEventType.ROUTER_UPDATED
        ),
        actor=context.user,
        source_ip=get_request_source_ip(request),
        target_type="router",
        target_id=router_record.id,
        target_label=router_record.name,
        details={
            "changed_fields": changed_fields,
            "active_before": was_active,
            "active_after": router_record.is_active,
        },
    )

    await session.commit()
    await session.refresh(router_record)

    return RouterResponse.model_validate(router_record)


@router.delete(
    "/{router_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[
        Depends(require_administrator),
        Depends(require_csrf_token),
    ],
)
async def deactivate_router(
    router_id: int,
    request: Request,
    context: Annotated[AuthContext, Depends(require_administrator)],
    session: Annotated[
        AsyncSession,
        Depends(get_database_session),
    ],
) -> None:
    """Deactivate a router without deleting its database record."""

    repository = RouterRepository(session)

    router_record = await repository.get_by_id(router_id)

    if router_record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Router not found.",
        )

    was_active = router_record.is_active

    if was_active:
        await repository.update_router(
            router_record,
            {
                "is_active": False,
                "status": "disabled",
                "last_error": None,
            },
        )
        resolved_at = datetime.now(timezone.utc)
        resolved_alerts = await AlertRepository(session).resolve_all_for_router(
            router_id=router_record.id,
            resolved_at=resolved_at,
        )
        if settings.alert_webhook_url:
            notification_repository = AlertNotificationRepository(session)
            for alert in resolved_alerts:
                await notification_repository.enqueue(
                    alert=alert,
                    event_type="resolved",
                    occurred_at=resolved_at,
                )

    await AuditRepository(session).record_event(
        event_type=AuditEventType.ROUTER_DEACTIVATED,
        actor=context.user,
        source_ip=get_request_source_ip(request),
        target_type="router",
        target_id=router_record.id,
        target_label=router_record.name,
        details={"already_inactive": not was_active},
    )
    await session.commit()
