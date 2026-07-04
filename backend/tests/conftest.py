"""
QueryMind — Test Configuration & Fixtures

All tests use mocked database connections and mocked AI services.
No external dependencies required — tests run fully offline.
"""

import os
import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport

# Set test environment BEFORE importing app modules
os.environ["JWT_SECRET"] = "test-secret-key-for-unit-tests-only"
os.environ["JWT_ALGORITHM"] = "HS256"
os.environ["ACCESS_TOKEN_EXPIRE_MINUTES"] = "15"
os.environ["ENCRYPTION_KEY"] = "dGVzdC1lbmNyeXB0aW9uLWtleS0xMjM0NTY3OA=="  # base64
os.environ["DATABASE_URL"] = "postgresql://test:test@localhost:5432/testdb"

from cryptography.fernet import Fernet

# Generate a proper Fernet key for tests
_test_fernet_key = Fernet.generate_key().decode()
os.environ["ENCRYPTION_KEY"] = _test_fernet_key

from utils.security import hash_password, create_access_token


# ─── Mock DB Connection ──────────────────────────────────────────────────────


class MockRecord(dict):
    """Mimics asyncpg.Record — supports both dict and attribute access."""

    def __getattr__(self, name):
        try:
            return self[name]
        except KeyError:
            raise AttributeError(name)


def make_record(**kwargs) -> MockRecord:
    """Create a MockRecord from keyword arguments."""
    return MockRecord(**kwargs)


class MockDBConnection:
    """Mock asyncpg connection for unit tests."""

    def __init__(self):
        self.fetchrow = AsyncMock(return_value=None)
        self.fetch = AsyncMock(return_value=[])
        self.execute = AsyncMock(return_value="OK")
        self.fetchval = AsyncMock(return_value=None)


# ─── Fixtures ─────────────────────────────────────────────────────────────────


@pytest.fixture
def mock_db():
    """Return a fresh MockDBConnection for each test."""
    return MockDBConnection()


@pytest.fixture
def test_user():
    """Standard test user data."""
    return {
        "id": 1,
        "email": "test@example.com",
        "name": "Test User",
        "role": "VIEWER",
        "password_hash": hash_password("securepassword123"),
    }


@pytest.fixture
def test_user_2():
    """Second test user for isolation tests."""
    return {
        "id": 2,
        "email": "other@example.com",
        "name": "Other User",
        "role": "VIEWER",
        "password_hash": hash_password("otherpassword123"),
    }


@pytest.fixture
def auth_token(test_user):
    """Generate a valid JWT access token for the test user."""
    return create_access_token({"sub": str(test_user["id"]), "role": test_user["role"]})


@pytest.fixture
def auth_token_user2(test_user_2):
    """Generate a valid JWT access token for the second test user."""
    return create_access_token({"sub": str(test_user_2["id"]), "role": test_user_2["role"]})


@pytest.fixture
def auth_headers(auth_token):
    """Authorization headers for the test user."""
    return {"Authorization": f"Bearer {auth_token}"}


@pytest.fixture
def auth_headers_user2(auth_token_user2):
    """Authorization headers for the second test user."""
    return {"Authorization": f"Bearer {auth_token_user2}"}


@pytest_asyncio.fixture
async def client(mock_db, test_user):
    """Async test client with mocked database dependency."""
    from main import app
    from utils.database import get_db

    async def override_get_db():
        yield mock_db

    app.dependency_overrides[get_db] = override_get_db

    # Also mock the rate limiter to not interfere with tests
    with patch("utils.rate_limiter.limiter") as mock_limiter:
        mock_limiter.limit = lambda *a, **kw: lambda fn: fn

        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac

    app.dependency_overrides.clear()
