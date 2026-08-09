from pwdlib import PasswordHash
from pwdlib.exceptions import UnknownHashError

password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    """Hash a password using the recommended Argon2id settings."""

    return password_hash.hash(password)


def verify_password(
    password: str,
    encoded_hash: str,
) -> tuple[bool, str | None]:
    """Verify a password and return a replacement hash when needed."""

    try:
        return password_hash.verify_and_update(
            password,
            encoded_hash,
        )
    except UnknownHashError:
        return False, None
