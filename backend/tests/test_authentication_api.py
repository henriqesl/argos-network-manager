from collections.abc import AsyncIterator
from datetime import datetime, timezone

import httpx
import pytest
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import StaticPool

from app.core.passwords import hash_password
from app.db.database import Base, get_database_session
from app.main import app
from app.models.user import User, UserRole
from app.models.alert import Alert, AlertStatus, AlertType
from app.models.router import Router

TEST_PASSWORD = "correct horse battery staple"


@pytest.fixture
async def auth_client() -> AsyncIterator[
    tuple[httpx.AsyncClient, async_sessionmaker[AsyncSession]]
]:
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

    async def override_database_session() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_database_session] = (
        override_database_session
    )

    transport = httpx.ASGITransport(app=app)

    try:
        async with httpx.AsyncClient(
            transport=transport,
            base_url="https://testserver",
        ) as client:
            yield client, session_factory
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()


async def create_user(
    session_factory: async_sessionmaker[AsyncSession],
    *,
    username: str,
    role: UserRole,
    is_active: bool = True,
) -> User:
    async with session_factory() as session:
        user = User(
            username=username,
            display_name=username.title(),
            password_hash=hash_password(TEST_PASSWORD),
            role=role.value,
            is_active=is_active,
        )
        session.add(user)
        await session.commit()
        await session.refresh(user)
        return user


async def log_in(
    client: httpx.AsyncClient,
    username: str,
) -> httpx.Response:
    return await client.post(
        "/api/auth/login",
        json={
            "username": username,
            "password": TEST_PASSWORD,
        },
    )


@pytest.mark.anyio
async def test_login_session_csrf_and_logout(
    auth_client: tuple[
        httpx.AsyncClient,
        async_sessionmaker[AsyncSession],
    ],
) -> None:
    client, session_factory = auth_client
    await create_user(
        session_factory,
        username="admin",
        role=UserRole.ADMINISTRATOR,
    )

    assert (await client.get("/api/routers")).status_code == 401

    login_response = await log_in(client, "ADMIN")

    assert login_response.status_code == 200
    assert login_response.json()["user"] == {
        "id": 1,
        "username": "admin",
        "display_name": "Admin",
        "role": "administrator",
        "is_active": True,
        "last_login_at": login_response.json()["user"]["last_login_at"],
    }
    assert "password" not in login_response.text

    cookies = login_response.headers.get_list("set-cookie")
    session_cookie = next(
        cookie for cookie in cookies if cookie.startswith("argos_session=")
    )
    csrf_cookie = next(
        cookie for cookie in cookies if cookie.startswith("argos_csrf=")
    )
    assert "HttpOnly" in session_cookie
    assert "Secure" in session_cookie
    assert "SameSite=strict" in session_cookie
    assert "HttpOnly" not in csrf_cookie

    session_response = await client.get("/api/auth/session")
    assert session_response.status_code == 200
    assert session_response.json()["user"]["username"] == "admin"

    assert (await client.post("/api/auth/logout")).status_code == 403

    csrf_token = client.cookies.get("argos_csrf")
    logout_response = await client.post(
        "/api/auth/logout",
        headers={"X-CSRF-Token": csrf_token},
    )

    assert logout_response.status_code == 204
    assert (await client.get("/api/auth/session")).status_code == 401


@pytest.mark.anyio
async def test_rejects_invalid_inactive_and_locked_accounts(
    auth_client: tuple[
        httpx.AsyncClient,
        async_sessionmaker[AsyncSession],
    ],
) -> None:
    client, session_factory = auth_client
    await create_user(
        session_factory,
        username="operator",
        role=UserRole.OPERATOR,
    )
    await create_user(
        session_factory,
        username="inactive",
        role=UserRole.VIEWER,
        is_active=False,
    )

    unknown_response = await client.post(
        "/api/auth/login",
        json={
            "username": "unknown",
            "password": "invalid password value",
        },
    )
    inactive_response = await log_in(client, "inactive")

    assert unknown_response.status_code == 401
    assert inactive_response.status_code == 401
    assert unknown_response.json() == inactive_response.json()

    for _ in range(5):
        response = await client.post(
            "/api/auth/login",
            json={
                "username": "operator",
                "password": "invalid password value",
            },
        )
        assert response.status_code == 401

    locked_response = await log_in(client, "operator")
    assert locked_response.status_code == 429
    assert locked_response.headers["retry-after"] == "900"


@pytest.mark.anyio
async def test_enforces_viewer_operator_and_administrator_roles(
    auth_client: tuple[
        httpx.AsyncClient,
        async_sessionmaker[AsyncSession],
    ],
) -> None:
    client, session_factory = auth_client

    for username, role in (
        ("viewer", UserRole.VIEWER),
        ("operator", UserRole.OPERATOR),
        ("administrator", UserRole.ADMINISTRATOR),
    ):
        await create_user(
            session_factory,
            username=username,
            role=role,
        )

    await log_in(client, "viewer")
    csrf_token = client.cookies.get("argos_csrf")
    assert (await client.get("/api/monitoring/status")).status_code == 200
    viewer_poll = await client.post(
        "/api/monitoring/poll",
        headers={"X-CSRF-Token": csrf_token},
    )
    assert viewer_poll.status_code == 403

    client.cookies.clear()
    await log_in(client, "operator")
    csrf_token = client.cookies.get("argos_csrf")
    operator_poll = await client.post(
        "/api/monitoring/poll",
        headers={"X-CSRF-Token": csrf_token},
    )
    assert operator_poll.status_code == 202

    operator_create = await client.post(
        "/api/routers",
        headers={"X-CSRF-Token": csrf_token},
        json={
            "name": "Router",
            "management_ip": "10.200.0.2",
            "api_port": 8729,
            "username": "argos-api",
            "password": "router password",
        },
    )
    assert operator_create.status_code == 403

    client.cookies.clear()
    await log_in(client, "administrator")
    csrf_token = client.cookies.get("argos_csrf")
    administrator_poll = await client.post(
        "/api/monitoring/poll",
        headers={"X-CSRF-Token": csrf_token},
    )
    assert administrator_poll.status_code == 202


@pytest.mark.anyio
async def test_administrator_manages_users_without_exposing_passwords(
    auth_client: tuple[
        httpx.AsyncClient,
        async_sessionmaker[AsyncSession],
    ],
) -> None:
    client, session_factory = auth_client
    administrator = await create_user(
        session_factory,
        username="administrator",
        role=UserRole.ADMINISTRATOR,
    )
    await log_in(client, "administrator")
    csrf_token = client.cookies.get("argos_csrf")

    create_response = await client.post(
        "/api/users",
        headers={"X-CSRF-Token": csrf_token},
        json={
            "username": " New.Viewer ",
            "display_name": "New Viewer",
            "password": "another secure password",
            "role": "viewer",
        },
    )

    assert create_response.status_code == 201
    created_user = create_response.json()
    assert created_user["username"] == "new.viewer"
    assert created_user["role"] == "viewer"
    assert "password" not in create_response.text

    list_response = await client.get("/api/users")
    assert list_response.status_code == 200
    assert len(list_response.json()) == 2

    update_response = await client.patch(
        f"/api/users/{created_user['id']}",
        headers={"X-CSRF-Token": csrf_token},
        json={"role": "operator"},
    )
    assert update_response.status_code == 200
    assert update_response.json()["role"] == "operator"

    self_deactivate_response = await client.patch(
        f"/api/users/{administrator.id}",
        headers={"X-CSRF-Token": csrf_token},
        json={"is_active": False},
    )
    assert self_deactivate_response.status_code == 409

    null_update_response = await client.patch(
        f"/api/users/{created_user['id']}",
        headers={"X-CSRF-Token": csrf_token},
        json={"role": None},
    )
    assert null_update_response.status_code == 422


@pytest.mark.anyio
async def test_non_administrator_cannot_list_users(
    auth_client: tuple[
        httpx.AsyncClient,
        async_sessionmaker[AsyncSession],
    ],
) -> None:
    client, session_factory = auth_client
    await create_user(
        session_factory,
        username="operator",
        role=UserRole.OPERATOR,
    )
    await log_in(client, "operator")

    response = await client.get("/api/users")

    assert response.status_code == 403


@pytest.mark.anyio
async def test_only_administrator_can_query_filtered_audit_history(
    auth_client: tuple[
        httpx.AsyncClient,
        async_sessionmaker[AsyncSession],
    ],
) -> None:
    client, session_factory = auth_client
    await create_user(
        session_factory,
        username="operator",
        role=UserRole.OPERATOR,
    )
    await create_user(
        session_factory,
        username="administrator",
        role=UserRole.ADMINISTRATOR,
    )

    await log_in(client, "operator")
    assert (await client.get("/api/audit")).status_code == 403

    client.cookies.clear()
    await log_in(client, "administrator")
    response = await client.get(
        "/api/audit",
        params={
            "event_type": "login_succeeded",
            "outcome": "success",
            "limit": 20,
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] == 2
    assert payload["offset"] == 0
    assert payload["limit"] == 20
    assert {
        event["actor_username"]
        for event in payload["items"]
    } == {"operator", "administrator"}
    assert all(
        event["event_type"] == "login_succeeded"
        for event in payload["items"]
    )
    assert "correct horse battery staple" not in response.text

    invalid_filter = await client.get(
        "/api/audit",
        params={"event_type": "not-an-event"},
    )
    assert invalid_filter.status_code == 422


@pytest.mark.anyio
async def test_roles_list_and_acknowledge_operational_alerts(
    auth_client: tuple[
        httpx.AsyncClient,
        async_sessionmaker[AsyncSession],
    ],
) -> None:
    client, session_factory = auth_client
    await create_user(session_factory, username="viewer", role=UserRole.VIEWER)
    operator = await create_user(
        session_factory, username="operator", role=UserRole.OPERATOR
    )
    now = datetime.now(timezone.utc)
    async with session_factory() as session:
        router = Router(
            name="Core Router", management_ip="10.200.0.20",
            api_port=8729, username="argos", password_ciphertext="encrypted"
        )
        session.add(router)
        await session.flush()
        alert = Alert(
            router_id=router.id, router_name=router.name,
            alert_type=AlertType.ROUTER_OFFLINE.value,
            severity="critical", status=AlertStatus.OPEN.value,
            active_slot=1, first_triggered_at=now,
            last_triggered_at=now,
        )
        session.add(alert)
        await session.commit()
        alert_id = alert.id

    await log_in(client, "viewer")
    response = await client.get("/api/alerts", params={"active_only": True})
    assert response.status_code == 200
    assert response.json()["items"][0]["router_name"] == "Core Router"
    csrf_token = client.cookies.get("argos_csrf")
    forbidden = await client.post(
        f"/api/alerts/{alert_id}/acknowledge",
        headers={"X-CSRF-Token": csrf_token},
    )
    assert forbidden.status_code == 403

    client.cookies.clear()
    await log_in(client, "operator")
    csrf_token = client.cookies.get("argos_csrf")
    acknowledged = await client.post(
        f"/api/alerts/{alert_id}/acknowledge",
        headers={"X-CSRF-Token": csrf_token},
    )
    assert acknowledged.status_code == 200
    assert acknowledged.json()["status"] == "acknowledged"
    assert acknowledged.json()["acknowledged_by_user_id"] == operator.id
