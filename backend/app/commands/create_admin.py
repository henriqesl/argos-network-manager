import argparse
import asyncio
import getpass

from sqlalchemy.exc import IntegrityError

from app.core.passwords import hash_password
from app.db.database import AsyncSessionFactory
from app.models.user import UserRole
from app.repositories.user import UserRepository
from app.schemas.auth import normalize_username


async def create_administrator(
    *,
    username: str,
    display_name: str,
    password: str,
) -> None:
    """Create one administrator from a trusted server shell."""

    normalized_username = normalize_username(username)
    normalized_display_name = display_name.strip()

    if not 2 <= len(normalized_display_name) <= 100:
        raise ValueError("Display name must contain 2 to 100 characters.")

    if not 12 <= len(password) <= 128:
        raise ValueError("Password must contain 12 to 128 characters.")

    async with AsyncSessionFactory() as session:
        repository = UserRepository(session)

        if await repository.get_by_username(normalized_username):
            raise ValueError("Username already exists.")

        try:
            await repository.create_user(
                username=normalized_username,
                display_name=normalized_display_name,
                password_hash=hash_password(password),
                role=UserRole.ADMINISTRATOR,
            )
            await session.commit()
        except IntegrityError:
            await session.rollback()
            raise ValueError("Username already exists.") from None


def main() -> None:
    """Prompt securely and create an administrator account."""

    parser = argparse.ArgumentParser(
        description="Create an ARGOS administrator account."
    )
    parser.add_argument("--username", required=True)
    parser.add_argument("--display-name", required=True)
    arguments = parser.parse_args()
    password = getpass.getpass("Password: ")
    confirmation = getpass.getpass("Confirm password: ")

    if password != confirmation:
        raise SystemExit("Passwords do not match.")

    try:
        asyncio.run(
            create_administrator(
                username=arguments.username,
                display_name=arguments.display_name,
                password=password,
            )
        )
    except ValueError as error:
        raise SystemExit(str(error)) from None

    print(f"Administrator '{normalize_username(arguments.username)}' created.")


if __name__ == "__main__":
    main()
