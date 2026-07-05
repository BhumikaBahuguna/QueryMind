"""
QueryMind — Query Generation & Execution Tests

Tests for query generation, execution, and AI service interaction.
All AI responses are mocked — no external API calls.
"""

import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, patch, call

from tests.conftest import make_record


class TestQueryGenerate:
    """Tests for POST /api/query/generate."""

    @pytest.mark.asyncio
    async def test_generate_success(self, client, mock_db, auth_headers, test_user):
        """Successful query generation returns SQL and explanation."""
        # Mock get_current_user
        mock_db.fetchrow = AsyncMock(side_effect=[
            make_record(id=test_user["id"], email=test_user["email"],
                        name=test_user["name"], role=test_user["role"]),
            make_record(id=1, dialect="postgresql"),  # Connection lookup
        ])
        mock_db.fetch = AsyncMock(return_value=[
            make_record(table_name="employees", column_data=[
                {"name": "id", "type": "integer", "is_pk": True, "is_fk": False},
                {"name": "name", "type": "varchar", "is_pk": False, "is_fk": False},
                {"name": "salary", "type": "numeric", "is_pk": False, "is_fk": False},
            ]),
        ])

        mock_ai_result = {
            "sql": "SELECT name, salary FROM employees ORDER BY salary DESC LIMIT 5",
            "explanation": "This query gets the top 5 highest paid employees.",
            "risk_level": "safe",
            "suggestions": [],
            "provider_used": "gemini",
        }

        with patch("routers.query.generate_sql", new_callable=AsyncMock, return_value=mock_ai_result):
            response = await client.post("/api/query/generate", json={
                "question": "Show top 5 highest paid employees",
                "connection_id": 1,
            }, headers=auth_headers)

        assert response.status_code == 200
        data = response.json()
        assert "sql" in data
        assert "SELECT" in data["sql"]
        assert data["provider_used"] == "gemini"

    @pytest.mark.asyncio
    async def test_generate_no_schema_returns_400(self, client, mock_db, auth_headers, test_user):
        """Generating query without cached schema returns 400."""
        mock_db.fetchrow = AsyncMock(side_effect=[
            make_record(id=test_user["id"], email=test_user["email"],
                        name=test_user["name"], role=test_user["role"]),
            make_record(id=1, dialect="postgresql"),
        ])
        mock_db.fetch = AsyncMock(return_value=[])  # No cached schema

        response = await client.post("/api/query/generate", json={
            "question": "Show all users",
            "connection_id": 1,
        }, headers=auth_headers)

        assert response.status_code == 400
        assert "schema" in response.json()["detail"].lower()

    @pytest.mark.asyncio
    async def test_ai_called_with_schema_not_data(self, client, mock_db, auth_headers, test_user):
        """The AI service must be called with schema structure, NOT actual data rows."""
        mock_db.fetchrow = AsyncMock(side_effect=[
            make_record(id=test_user["id"], email=test_user["email"],
                        name=test_user["name"], role=test_user["role"]),
            make_record(id=1, dialect="postgresql"),
        ])

        schema_data = [
            make_record(table_name="users", column_data=[
                {"name": "id", "type": "integer", "is_pk": True, "is_fk": False},
                {"name": "email", "type": "varchar", "is_pk": False, "is_fk": False},
            ]),
        ]
        mock_db.fetch = AsyncMock(return_value=schema_data)

        mock_ai_result = {
            "sql": "SELECT * FROM users",
            "explanation": "Gets all users",
            "risk_level": "safe",
            "suggestions": [],
            "provider_used": "gemini",
        }

        with patch("routers.query.generate_sql", new_callable=AsyncMock, return_value=mock_ai_result) as mock_gen:
            await client.post("/api/query/generate", json={
                "question": "Show all users",
                "connection_id": 1,
            }, headers=auth_headers)

            # Verify the mock was called
            mock_gen.assert_called_once()

            # Inspect the call arguments
            call_kwargs = mock_gen.call_args
            schema_tables_arg = call_kwargs.kwargs.get("schema_tables") or call_kwargs[1].get("schema_tables")
            if schema_tables_arg is None:
                # Try positional
                schema_tables_arg = call_kwargs[0][1] if len(call_kwargs[0]) > 1 else None

            # The schema must contain table_name and columns (structure), not actual row data
            assert schema_tables_arg is not None
            for table in schema_tables_arg:
                assert "table_name" in table
                assert "columns" in table
                # Verify columns contain schema metadata, not data values
                for col in table["columns"]:
                    assert "name" in col
                    assert "type" in col


class TestQueryValidate:
    """Tests for POST /api/query/validate."""

    @pytest.mark.asyncio
    async def test_validate_valid_sql(self, client, mock_db, auth_headers, test_user):
        """Valid SQL should return valid=True."""
        mock_db.fetchrow = AsyncMock(return_value=make_record(
            id=test_user["id"], email=test_user["email"],
            name=test_user["name"], role=test_user["role"],
        ))

        response = await client.post("/api/query/validate", json={
            "sql": "SELECT * FROM users WHERE id = 1",
            "dialect": "postgresql",
        }, headers=auth_headers)

        assert response.status_code == 200
        data = response.json()
        assert data["valid"] is True
        assert data["risk_level"] == "safe"

    @pytest.mark.asyncio
    async def test_validate_dangerous_sql(self, client, mock_db, auth_headers, test_user):
        """A DELETE query should return risk_level=dangerous."""
        mock_db.fetchrow = AsyncMock(return_value=make_record(
            id=test_user["id"], email=test_user["email"],
            name=test_user["name"], role=test_user["role"],
        ))

        response = await client.post("/api/query/validate", json={
            "sql": "DELETE FROM users WHERE id = 1",
            "dialect": "postgresql",
        }, headers=auth_headers)

        assert response.status_code == 200
        data = response.json()
        assert data["risk_level"] == "dangerous"


class TestConnectionNotFound:
    """Tests for queries against non-existent connections."""

    @pytest.mark.asyncio
    async def test_generate_nonexistent_connection(self, client, mock_db, auth_headers, test_user):
        """Generating against a non-existent connection returns 404."""
        mock_db.fetchrow = AsyncMock(side_effect=[
            make_record(id=test_user["id"], email=test_user["email"],
                        name=test_user["name"], role=test_user["role"]),
            None,  # Connection not found
        ])

        response = await client.post("/api/query/generate", json={
            "question": "Show all users",
            "connection_id": 999,
        }, headers=auth_headers)

        assert response.status_code == 404


class TestChartInsight:
    """Tests for POST /api/query/chart-insight."""

    @pytest.mark.asyncio
    async def test_chart_insight_endpoint(self, client, mock_db, auth_headers, test_user):
        """Chart insight endpoint returns title and insight from mocked AI."""
        mock_db.fetchrow = AsyncMock(return_value=make_record(
            id=test_user["id"], email=test_user["email"],
            name=test_user["name"], role=test_user["role"],
        ))

        mock_ai_response = '{"title": "Employee Distribution by Department", "insight": "Engineering has the most employees at 45%."}'

        with patch("routers.chart.call_llm", new_callable=AsyncMock, return_value=mock_ai_response):
            response = await client.post("/api/query/chart-insight", json={
                "sql": "SELECT department, COUNT(*) FROM employees GROUP BY department",
                "columns": ["department", "count"],
                "row_count": 5,
            }, headers=auth_headers)

        assert response.status_code == 200
        data = response.json()
        assert "title" in data
        assert "insight" in data
        assert isinstance(data["title"], str)
        assert len(data["title"]) > 0

    @pytest.mark.asyncio
    async def test_chart_insight_fallback_on_ai_failure(self, client, mock_db, auth_headers, test_user):
        """Chart insight endpoint falls back gracefully when AI call fails."""
        mock_db.fetchrow = AsyncMock(return_value=make_record(
            id=test_user["id"], email=test_user["email"],
            name=test_user["name"], role=test_user["role"],
        ))

        with patch("routers.chart.call_llm", new_callable=AsyncMock, side_effect=RuntimeError("API down")):
            response = await client.post("/api/query/chart-insight", json={
                "sql": "SELECT name, salary FROM employees",
                "columns": ["name", "salary"],
                "row_count": 10,
            }, headers=auth_headers)

        assert response.status_code == 200
        data = response.json()
        assert data["title"] == "employees"
        assert "10 rows returned" in data["insight"]
