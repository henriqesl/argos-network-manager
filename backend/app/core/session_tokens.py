import hashlib
import secrets

TOKEN_BYTES = 32


def generate_session_token() -> str:
    """Generate an opaque session or CSRF token with 256 bits of entropy."""

    return secrets.token_urlsafe(TOKEN_BYTES)


def hash_session_token(token: str) -> str:
    """Hash a high-entropy token before database storage."""

    return hashlib.sha256(token.encode("utf-8")).hexdigest()
