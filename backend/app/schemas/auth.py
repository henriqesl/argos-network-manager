import re
from datetime import datetime

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    SecretStr,
    field_validator,
)

from app.models.user import UserRole

USERNAME_PATTERN = re.compile(r"^[a-z0-9][a-z0-9._-]{2,63}$")


def normalize_username(value: str) -> str:
    """Normalize and validate an ARGOS username."""

    normalized = value.strip().lower()

    if not USERNAME_PATTERN.fullmatch(normalized):
        raise ValueError(
            "Username must contain 3 to 64 lowercase letters, "
            "numbers, dots, underscores or hyphens."
        )

    return normalized


class LoginRequest(BaseModel):
    """Credentials accepted by the login endpoint."""

    username: str
    password: SecretStr = Field(min_length=12, max_length=128)

    @field_validator("username")
    @classmethod
    def validate_username(cls, value: str) -> str:
        return normalize_username(value)


class UserResponse(BaseModel):
    """Safe user data exposed to authenticated clients."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    display_name: str
    role: UserRole
    is_active: bool
    last_login_at: datetime | None


class LoginResponse(BaseModel):
    """Session metadata returned after authentication."""

    user: UserResponse
    expires_at: datetime


class UserCreate(BaseModel):
    """Administrator request for a new ARGOS account."""

    username: str
    display_name: str = Field(min_length=2, max_length=100)
    password: SecretStr = Field(min_length=12, max_length=128)
    role: UserRole

    @field_validator("username")
    @classmethod
    def validate_username(cls, value: str) -> str:
        return normalize_username(value)

    @field_validator("display_name")
    @classmethod
    def normalize_display_name(cls, value: str) -> str:
        return value.strip()


class UserUpdate(BaseModel):
    """Safe account properties editable by administrators."""

    display_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=100,
    )
    password: SecretStr | None = Field(
        default=None,
        min_length=12,
        max_length=128,
    )
    role: UserRole | None = None
    is_active: bool | None = None

    @field_validator("display_name")
    @classmethod
    def normalize_display_name(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None
