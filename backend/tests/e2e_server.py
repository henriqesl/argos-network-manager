"""Start an isolated ARGOS API for browser tests."""

import asyncio
import os
from pathlib import Path
import sys

from cryptography.fernet import Fernet


BACKEND_DIR = Path(__file__).resolve().parents[1]
DATABASE_PATH = BACKEND_DIR / ".e2e-argos.db"
sys.path.insert(0, str(BACKEND_DIR))

for suffix in ("", "-shm", "-wal"):
    Path(f"{DATABASE_PATH}{suffix}").unlink(missing_ok=True)

os.environ.update(
    {
        "DATABASE_URL": (
            "sqlite+aiosqlite:///"
            f"{DATABASE_PATH.as_posix()}"
        ),
        "CREDENTIAL_ENCRYPTION_KEY": Fernet.generate_key().decode(),
        "DEBUG": "false",
        "SESSION_COOKIE_SECURE": "false",
        "MANAGEMENT_NETWORKS": '["10.200.0.0/24"]',
        "ALLOWED_ROUTER_API_PORTS": "[8729]",
        "POLLING_ENABLED": "false",
    }
)

import uvicorn  # noqa: E402

from app.core.passwords import hash_password  # noqa: E402
from app.db.database import AsyncSessionFactory, Base, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import User, UserRole  # noqa: E402


async def prepare_database() -> None:
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    async with AsyncSessionFactory() as session:
        session.add(
            User(
                username="e2e-admin",
                display_name="E2E Administrator",
                password_hash=hash_password(os.environ["ARGOS_E2E_PASSWORD"]),
                role=UserRole.ADMINISTRATOR.value,
                is_active=True,
            )
        )
        await session.commit()


if __name__ == "__main__":
    asyncio.run(prepare_database())
    uvicorn.run(app, host="127.0.0.1", port=8011, log_level="warning")
