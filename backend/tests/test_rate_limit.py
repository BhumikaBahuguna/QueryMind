"""
QueryMind — Rate Limiter Tests

Tests for rate limit configuration and risk classification logic.
"""

import pytest

from services.query_service import assess_risk


class TestRateLimitConfig:
    """Tests for rate limit string formatting."""

    def test_rate_limit_string_format(self):
        """The query generation endpoint must use '5/5minutes' rate limit string."""
        from routers.query import generate_query
        # The decorator stores limit info — check the source for the string
        import inspect
        source = inspect.getsource(generate_query)
        assert "5/5minutes" in source

    def test_rate_limit_execute_endpoint(self):
        """The query execute endpoint must also use '5/5minutes'."""
        from routers.query import execute_query_endpoint
        import inspect
        source = inspect.getsource(execute_query_endpoint)
        assert "5/5minutes" in source


class TestRiskClassification:
    """Tests for risk classification logic based on SQL patterns."""

    def test_select_is_safe(self):
        """SELECT queries are safe — read-only operations."""
        assert assess_risk("SELECT * FROM users") == "safe"

    def test_delete_is_dangerous(self):
        """DELETE is always dangerous regardless of WHERE clause."""
        assert assess_risk("DELETE FROM users WHERE id = 1") == "dangerous"

    def test_drop_is_dangerous(self):
        """DROP TABLE is always dangerous."""
        assert assess_risk("DROP TABLE users") == "dangerous"

    def test_truncate_is_dangerous(self):
        """TRUNCATE is always dangerous."""
        assert assess_risk("TRUNCATE TABLE users") == "dangerous"

    def test_update_without_where_is_dangerous(self):
        """UPDATE without WHERE is dangerous — affects all rows."""
        assert assess_risk("UPDATE users SET active = false") == "dangerous"

    def test_update_with_where_is_moderate(self):
        """UPDATE with WHERE is moderate — limited scope."""
        assert assess_risk("UPDATE users SET active = false WHERE id = 1") == "moderate"

    def test_insert_is_moderate(self):
        """INSERT is moderate — adds data but doesn't destroy."""
        assert assess_risk("INSERT INTO users (name) VALUES ('John')") == "moderate"

    def test_alter_table_is_dangerous(self):
        """ALTER TABLE is dangerous — structural change."""
        assert assess_risk("ALTER TABLE users ADD COLUMN age INT") == "dangerous"

    def test_grant_is_dangerous(self):
        """GRANT is dangerous — privilege escalation."""
        assert assess_risk("GRANT ALL ON users TO public") == "dangerous"
