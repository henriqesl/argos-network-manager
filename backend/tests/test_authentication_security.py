from app.core.passwords import hash_password, verify_password
from app.core.session_tokens import (
    generate_session_token,
    hash_session_token,
)


def test_hashes_and_verifies_password_with_argon2id() -> None:
    password = "correct horse battery staple"

    encoded_hash = hash_password(password)
    is_valid, replacement_hash = verify_password(
        password,
        encoded_hash,
    )

    assert encoded_hash.startswith("$argon2id$")
    assert password not in encoded_hash
    assert is_valid is True
    assert replacement_hash is None


def test_rejects_invalid_password_and_unknown_hash() -> None:
    encoded_hash = hash_password("valid password")

    assert verify_password("invalid password", encoded_hash)[0] is False
    assert verify_password("password", "not-a-password-hash") == (
        False,
        None,
    )


def test_generates_unique_opaque_tokens_and_hashes_them() -> None:
    first_token = generate_session_token()
    second_token = generate_session_token()

    assert first_token != second_token
    assert len(first_token) >= 43
    assert hash_session_token(first_token) != first_token
    assert len(hash_session_token(first_token)) == 64
    assert hash_session_token(first_token) == hash_session_token(first_token)
