"""
QueryMind — SQL Validation Tests

Tests for SQL syntax validation and statement type detection via sqlglot.
"""

import pytest

from services.query_service import validate_sql, assess_risk
from services.demo_service import _validate_demo_isolation


class TestValidateSQL:
    """Tests for validate_sql function."""

    def test_valid_select_passes(self):
        """A valid SELECT query must return valid=True."""
        result = validate_sql("SELECT id, name FROM employees WHERE salary > 50000", "postgres")
        assert result["valid"] is True
        assert result["errors"] == []

    def test_syntax_error_returns_invalid(self):
        """SELEKT (typo) must be caught as invalid SQL."""
        result = validate_sql("SELEKT * FROM users", "postgres")
        assert result["valid"] is False
        assert len(result["errors"]) > 0

    def test_empty_sql_returns_invalid(self):
        """An empty or whitespace-only SQL string must fail validation."""
        result = validate_sql("", "postgres")
        assert result["valid"] is False

    def test_statement_type_select(self):
        """Statement type for SELECT must be identified correctly."""
        result = validate_sql("SELECT * FROM users", "postgres")
        assert result["valid"] is True
        assert "Select" in result["parsed_type"]

    def test_statement_type_insert(self):
        """Statement type for INSERT must be identified correctly."""
        result = validate_sql("INSERT INTO users (name) VALUES ('John')", "postgres")
        assert result["valid"] is True
        assert "Insert" in result["parsed_type"]

    def test_statement_type_update(self):
        """Statement type for UPDATE must be identified correctly."""
        result = validate_sql("UPDATE users SET name='Jane' WHERE id=1", "postgres")
        assert result["valid"] is True
        assert "Update" in result["parsed_type"]

    def test_statement_type_delete(self):
        """Statement type for DELETE must be identified correctly."""
        result = validate_sql("DELETE FROM users WHERE id=1", "postgres")
        assert result["valid"] is True
        assert "Delete" in result["parsed_type"]

    def test_statement_type_drop(self):
        """Statement type for DROP must be identified correctly."""
        result = validate_sql("DROP TABLE users", "postgres")
        assert result["valid"] is True
        assert "Drop" in result["parsed_type"]


class TestAssessRisk:
    """Tests for assess_risk function."""

    def test_select_is_safe(self):
        """SELECT queries must be classified as safe."""
        assert assess_risk("SELECT * FROM users") == "safe"

    def test_delete_is_dangerous(self):
        """DELETE queries must be classified as dangerous."""
        assert assess_risk("DELETE FROM users WHERE id=1") == "dangerous"

    def test_drop_is_dangerous(self):
        """DROP TABLE must be classified as dangerous."""
        assert assess_risk("DROP TABLE users") == "dangerous"

    def test_truncate_is_dangerous(self):
        """TRUNCATE must be classified as dangerous."""
        assert assess_risk("TRUNCATE TABLE users") == "dangerous"

    def test_update_with_where_is_moderate(self):
        """UPDATE with WHERE clause must be moderate."""
        assert assess_risk("UPDATE users SET name='x' WHERE id=1") == "moderate"

    def test_update_without_where_is_dangerous(self):
        """UPDATE without WHERE clause must be dangerous."""
        assert assess_risk("UPDATE users SET active=false") == "dangerous"

    def test_insert_is_moderate(self):
        """INSERT must be classified as moderate."""
        assert assess_risk("INSERT INTO users (name) VALUES ('John')") == "moderate"

    def test_create_is_moderate(self):
        """CREATE TABLE must be classified as moderate."""
        assert assess_risk("CREATE TABLE test (id INT)") == "moderate"

    def test_comment_prefixed_delete_is_dangerous(self):
        """Leading SQL comments must not bypass dangerous risk detection."""
        assert assess_risk("-- remove inactive\nDELETE FROM users WHERE id=1") == "dangerous"

    def test_block_comment_prefixed_insert_is_moderate(self):
        """Leading block comments must not bypass moderate risk detection."""
        assert assess_risk("/* add user */ INSERT INTO users (name) VALUES ('A')") == "moderate"


class TestDemoIsolation:
    """Tests for demo schema isolation guard."""

    def test_allows_demo_table_query(self):
        _validate_demo_isolation("SELECT name, salary FROM employees", "demo_user_1")

    def test_allows_current_schema_table_listing(self):
        _validate_demo_isolation(
            "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()",
            "demo_user_1",
        )

    def test_blocks_public_schema_metadata_query(self):
        with pytest.raises(ValueError):
            _validate_demo_isolation(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'",
                "demo_user_1",
            )

    def test_blocks_direct_public_table_access(self):
        with pytest.raises(ValueError):
            _validate_demo_isolation("SELECT * FROM public.users", "demo_user_1")

    def test_blocks_other_user_demo_schema(self):
        with pytest.raises(ValueError):
            _validate_demo_isolation("SELECT * FROM demo_user_2.employees", "demo_user_1")

    def test_blocks_set_search_path(self):
        with pytest.raises(ValueError):
            _validate_demo_isolation("SET search_path TO public", "demo_user_1")
