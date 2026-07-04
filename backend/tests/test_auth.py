"""
QueryMind — Authentication Tests

Tests for register, login, password hashing, and JWT token generation.
"""

import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, patch

from tests.conftest import make_record
from utils.security import hash_password, verify_password, create_access_token, decode_token


class TestPasswordHashing:
    """Tests for bcrypt password hashing."""

    def test_hash_starts_with_bcrypt_prefix(self):
        """Bcrypt hashes must start with $2b$ to confirm bcrypt is being used."""
        hashed = hash_password("mysecurepassword")
        assert hashed.startswith("$2b$")

    def test_hash_is_not_plaintext(self):
        """The hash must NOT be the same as the original password."""
        password = "mysecurepassword"
        hashed = hash_password(password)
        assert hashed != password

    def test_verify_correct_password(self):
        """verify_password must return True for the correct password."""
        password = "testpassword123"
        hashed = hash_password(password)
        assert verify_password(password, hashed) is True

    def test_verify_wrong_password(self):
        """verify_password must return False for a wrong password."""
        hashed = hash_password("correctpassword")
        assert verify_password("wrongpassword", hashed) is False


class TestJWT:
    """Tests for JWT token creation and decoding."""

    def test_login_returns_valid_jwt(self):
        """A token created with create_access_token must decode correctly."""
        token = create_access_token({"sub": "42", "role": "VIEWER"})
        payload = decode_token(token)
        assert payload["sub"] == "42"
        assert payload["role"] == "VIEWER"
        assert payload["type"] == "access"

    def test_jwt_contains_correct_user_id(self):
        """The 'sub' claim must match the user_id passed during creation."""
        token = create_access_token({"sub": "99", "role": "EDITOR"})
        payload = decode_token(token)
        assert payload["sub"] == "99"

    def test_jwt_contains_expiration(self):
        """JWT must contain an 'exp' claim."""
        token = create_access_token({"sub": "1", "role": "VIEWER"})
        payload = decode_token(token)
        assert "exp" in payload


class TestRegisterEndpoint:
    """Tests for POST /api/auth/register."""

    @pytest.mark.asyncio
    async def test_register_success(self, client, mock_db):
        """Successful registration returns 201 with access token."""
        # Mock: no existing user, insert returns new user
        mock_db.fetchrow = AsyncMock(side_effect=[
            None,  # SELECT for existing user — not found
            make_record(id=1, email="new@example.com", name="New User", role="VIEWER"),
        ])

        response = await client.post("/api/auth/register", json={
            "email": "new@example.com",
            "password": "securepassword123",
            "name": "New User",
        })

        assert response.status_code == 201
        data = response.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"
        assert data["user"]["email"] == "new@example.com"

    @pytest.mark.asyncio
    async def test_register_duplicate_email(self, client, mock_db):
        """Registering with an existing email returns 400."""
        mock_db.fetchrow = AsyncMock(return_value=make_record(id=1))

        response = await client.post("/api/auth/register", json={
            "email": "existing@example.com",
            "password": "securepassword123",
            "name": "Duplicate",
        })

        assert response.status_code == 400
        assert "already registered" in response.json()["detail"]

    @pytest.mark.asyncio
    async def test_register_short_password(self, client, mock_db):
        """Password shorter than 8 chars returns 400."""
        mock_db.fetchrow = AsyncMock(return_value=None)  # No existing user

        response = await client.post("/api/auth/register", json={
            "email": "new@example.com",
            "password": "short",
            "name": "Test",
        })

        assert response.status_code == 400


class TestLoginEndpoint:
    """Tests for POST /api/auth/login."""

    @pytest.mark.asyncio
    async def test_login_success(self, client, mock_db, test_user):
        """Successful login returns access_token and refresh_token."""
        mock_db.fetchrow = AsyncMock(return_value=make_record(**test_user))

        response = await client.post("/api/auth/login", data={
            "username": test_user["email"],
            "password": "securepassword123",
        })

        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "refresh_token" in data
        assert data["user"]["email"] == test_user["email"]

    @pytest.mark.asyncio
    async def test_login_wrong_password(self, client, mock_db, test_user):
        """Login with wrong password returns 401."""
        mock_db.fetchrow = AsyncMock(return_value=make_record(**test_user))

        response = await client.post("/api/auth/login", data={
            "username": test_user["email"],
            "password": "wrongpassword",
        })

        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_login_nonexistent_user(self, client, mock_db):
        """Login with non-existent email returns 401."""
        mock_db.fetchrow = AsyncMock(return_value=None)

        response = await client.post("/api/auth/login", data={
            "username": "nobody@example.com",
            "password": "password123",
        })

        assert response.status_code == 401

    @pytest.mark.asyncio
    async def test_login_jwt_decodes_correctly(self, client, mock_db, test_user):
        """The JWT returned on login must decode with the correct user_id in sub."""
        mock_db.fetchrow = AsyncMock(return_value=make_record(**test_user))

        response = await client.post("/api/auth/login", data={
            "username": test_user["email"],
            "password": "securepassword123",
        })

        data = response.json()
        payload = decode_token(data["access_token"])
        assert payload["sub"] == str(test_user["id"])
        assert payload["role"] == test_user["role"]
