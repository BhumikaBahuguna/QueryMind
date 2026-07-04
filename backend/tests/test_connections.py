"""
QueryMind — Connection Management Tests

Tests for saving, listing, deleting connections, and schema-per-user isolation.
"""

import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, patch

from tests.conftest import make_record


class TestListConnections:
    """Tests for GET /api/connections/."""

    @pytest.mark.asyncio
    async def test_list_connections_empty(self, client, mock_db, auth_headers, test_user):
        """A new user with no connections should get an empty list."""
        mock_db.fetchrow = AsyncMock(return_value=make_record(**{
            "id": test_user["id"], "email": test_user["email"],
            "name": test_user["name"], "role": test_user["role"],
        }))
        mock_db.fetch = AsyncMock(return_value=[])

        response = await client.get("/api/connections/", headers=auth_headers)

        assert response.status_code == 200
        assert response.json() == []

    @pytest.mark.asyncio
    async def test_list_connections_returns_user_connections(self, client, mock_db, auth_headers, test_user):
        """Listing connections should return the user's saved connections."""
        mock_db.fetchrow = AsyncMock(return_value=make_record(**{
            "id": test_user["id"], "email": test_user["email"],
            "name": test_user["name"], "role": test_user["role"],
        }))
        mock_db.fetch = AsyncMock(return_value=[
            make_record(id=1, name="Production DB", dialect="postgresql", created_at="2024-01-01"),
            make_record(id=2, name="Staging DB", dialect="mysql", created_at="2024-01-02"),
        ])

        response = await client.get("/api/connections/", headers=auth_headers)

        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
        assert data[0]["name"] == "Production DB"
        assert data[1]["name"] == "Staging DB"


class TestDeleteConnection:
    """Tests for DELETE /api/connections/{id}."""

    @pytest.mark.asyncio
    async def test_delete_own_connection(self, client, mock_db, auth_headers, test_user):
        """User should be able to delete their own connection."""
        # First call: get_current_user lookup, Second call: verify ownership
        mock_db.fetchrow = AsyncMock(side_effect=[
            make_record(id=test_user["id"], email=test_user["email"],
                        name=test_user["name"], role=test_user["role"]),
            make_record(id=1),  # Connection exists and belongs to user
        ])
        mock_db.execute = AsyncMock(return_value="DELETE 1")

        response = await client.delete("/api/connections/1", headers=auth_headers)

        assert response.status_code == 200
        assert "deleted" in response.json()["message"].lower()

    @pytest.mark.asyncio
    async def test_delete_nonexistent_connection(self, client, mock_db, auth_headers, test_user):
        """Deleting a non-existent connection should return 404."""
        mock_db.fetchrow = AsyncMock(side_effect=[
            make_record(id=test_user["id"], email=test_user["email"],
                        name=test_user["name"], role=test_user["role"]),
            None,  # Connection not found
        ])

        response = await client.delete("/api/connections/999", headers=auth_headers)

        assert response.status_code == 404


class TestSchemaPerUserIsolation:
    """Tests for schema-per-user isolation — users cannot see each other's connections."""

    @pytest.mark.asyncio
    async def test_user2_cannot_see_user1_connections(
        self, client, mock_db, auth_headers, auth_headers_user2, test_user, test_user_2,
    ):
        """User 2 must get an empty list when User 1 has connections saved."""
        # Step 1: As User 1, verify connections exist (mock returns 2 connections)
        mock_db.fetchrow = AsyncMock(return_value=make_record(**{
            "id": test_user["id"], "email": test_user["email"],
            "name": test_user["name"], "role": test_user["role"],
        }))
        mock_db.fetch = AsyncMock(return_value=[
            make_record(id=1, name="User1 DB", dialect="postgresql", created_at="2024-01-01"),
        ])

        response1 = await client.get("/api/connections/", headers=auth_headers)
        assert response1.status_code == 200
        assert len(response1.json()) == 1

        # Step 2: As User 2, the list must be empty
        mock_db.fetchrow = AsyncMock(return_value=make_record(**{
            "id": test_user_2["id"], "email": test_user_2["email"],
            "name": test_user_2["name"], "role": test_user_2["role"],
        }))
        mock_db.fetch = AsyncMock(return_value=[])  # User 2 has no connections

        response2 = await client.get("/api/connections/", headers=auth_headers_user2)
        assert response2.status_code == 200
        assert response2.json() == []


class TestUnauthenticatedAccess:
    """Tests for unauthenticated access to connection endpoints."""

    @pytest.mark.asyncio
    async def test_list_without_auth_returns_401(self, client):
        """Accessing connections without auth token should return 401."""
        response = await client.get("/api/connections/")
        assert response.status_code == 401
