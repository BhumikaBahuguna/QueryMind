"""
QueryMind — Query Execution Service

Handles:
    - SQL validation and parsing via sqlglot
    - Safe query execution against user's connected databases
    - Query history logging (stores SQL text + metadata, never result rows)
    - Risk level assessment for destructive operations

SECURITY PROPERTIES:
    1. Queries are validated with sqlglot before execution
    2. Result rows are returned to the user but NEVER stored in history
    3. Execution timeout prevents runaway queries
    4. Risk level classification warns users before destructive operations
"""

import time
import hashlib
import json
import decimal
import re
from urllib.parse import urlparse

import asyncpg
import aiomysql
import sqlglot

from utils.encryption import decrypt_connection_string


def validate_sql(sql: str, dialect: str = "postgres") -> dict:
    """Validate SQL syntax using sqlglot.
    
    Args:
        sql: The SQL query to validate.
        dialect: SQL dialect — "postgres" or "mysql".
    
    Returns:
        dict with keys: valid (bool), errors (list), parsed_type (str).
    """
    # Map our dialect names to sqlglot's dialect names
    sqlglot_dialect = "postgres" if dialect in ("postgresql", "postgres") else dialect
    
    try:
        parsed = sqlglot.parse(sql, dialect=sqlglot_dialect)
        
        if not parsed or parsed[0] is None:
            return {
                "valid": False,
                "errors": ["Failed to parse SQL — query may be empty or malformed."],
                "parsed_type": "unknown",
            }
        
        # Determine the statement type
        statement = parsed[0]
        stmt_type = type(statement).__name__
        
        return {
            "valid": True,
            "errors": [],
            "parsed_type": stmt_type,
        }
    except sqlglot.errors.ParseError as e:
        return {
            "valid": False,
            "errors": [str(e)],
            "parsed_type": "unknown",
        }
    except Exception as e:
        return {
            "valid": False,
            "errors": [f"Validation error: {str(e)}"],
            "parsed_type": "unknown",
        }


def _strip_leading_sql_comments(sql: str) -> str:
    """Remove leading SQL line (--) and block (/* ... */) comments."""
    return re.sub(r"^\s*(?:--[^\n]*(?:\n|$)|/\*[\s\S]*?\*/\s*)+", "", sql).strip()


def assess_risk(sql: str) -> str:
    """Assess the risk level of a SQL query.
    
    Risk levels:
        - safe: SELECT queries, read-only operations
        - moderate: INSERT, UPDATE with WHERE, CREATE TABLE
        - dangerous: DELETE, DROP, TRUNCATE, UPDATE without WHERE, ALTER TABLE
    
    Args:
        sql: The SQL query text.
    
    Returns:
        Risk level string: "safe", "moderate", or "dangerous".
    """
    sql_upper = _strip_leading_sql_comments(sql).upper()
    
    # Dangerous operations
    dangerous_keywords = ["DROP ", "TRUNCATE ", "ALTER TABLE", "GRANT ", "REVOKE "]
    for keyword in dangerous_keywords:
        if keyword in sql_upper:
            return "dangerous"
    
    # DELETE is always dangerous
    if sql_upper.startswith("DELETE"):
        return "dangerous"
    
    # UPDATE without WHERE is dangerous
    if sql_upper.startswith("UPDATE"):
        if "WHERE" not in sql_upper:
            return "dangerous"
        return "moderate"
    
    # INSERT is moderate
    if sql_upper.startswith("INSERT"):
        return "moderate"
    
    # CREATE is moderate
    if sql_upper.startswith("CREATE"):
        return "moderate"
    
    # SELECT and everything else is safe
    return "safe"


async def execute_query(
    connection_id: int,
    sql: str,
    db,
) -> dict:
    """Execute a SQL query against the user's connected database.
    
    Flow:
        1. Look up the connection's encrypted connection string
        2. Decrypt it (in memory only)
        3. Connect to the user's database
        4. Execute the query with a 30-second timeout
        5. Return results (column names + rows, max 500 rows)
    
    Args:
        connection_id: The user_connections.id to execute against.
        sql: The SQL query to execute.
        db: asyncpg connection to QueryMind's metadata DB (for looking up connection).
    
    Returns:
        dict with keys: columns, rows, row_count, exec_time_ms.
    
    Raises:
        ValueError: If the connection is not found.
    """
    # Look up the encrypted connection string
    conn_row = await db.fetchrow(
        "SELECT encrypted_conn, dialect FROM user_connections WHERE id = $1",
        connection_id,
    )
    if not conn_row:
        raise ValueError(f"Connection ID {connection_id} not found.")
    
    # Decrypt the connection string (in memory only)
    connection_string = decrypt_connection_string(conn_row["encrypted_conn"])
    dialect = conn_row["dialect"]
    
    # Execute the query
    start_time = time.time()
    
    try:
        if dialect in ("postgresql", "postgres"):
            result = await _execute_postgresql(connection_string, sql)
        elif dialect == "mysql":
            result = await _execute_mysql(connection_string, sql)
        else:
            raise ValueError(f"Unsupported dialect: {dialect}")
    finally:
        # connection_string goes out of scope — Python GC handles cleanup
        del connection_string
    
    exec_time_ms = int((time.time() - start_time) * 1000)
    result["exec_time_ms"] = exec_time_ms
    
    return result


async def _execute_postgresql(connection_string: str, sql: str) -> dict:
    """Execute a query against a PostgreSQL database."""
    conn = await asyncpg.connect(connection_string, timeout=10)
    
    try:
        # Use a statement timeout to prevent runaway queries
        await conn.execute("SET statement_timeout = '30s'")
        
        # Check if it's a SELECT-like query (returns rows)
        sql_stripped = _strip_leading_sql_comments(sql).upper()
        if sql_stripped.startswith(("SELECT", "WITH", "SHOW", "EXPLAIN", "VALUES")):
            rows = await conn.fetch(sql)
            
            if rows:
                columns = list(rows[0].keys())
                # Limit to 500 rows and convert to serializable format
                data = [
                    {k: _serialize_value(v) for k, v in dict(row).items()}
                    for row in rows[:500]
                ]
            else:
                columns = []
                data = []
            
            return {
                "columns": columns,
                "rows": data,
                "row_count": len(rows),
            }
        else:
            # Non-SELECT (INSERT, UPDATE, DELETE, etc.)
            result = await conn.execute(sql)
            # Parse affected row count from result like "DELETE 5"
            affected = 0
            if result:
                parts = result.split()
                if len(parts) >= 2 and parts[-1].isdigit():
                    affected = int(parts[-1])
            
            return {
                "columns": [],
                "rows": [],
                "row_count": affected,
            }
    finally:
        await conn.close()


async def _execute_mysql(connection_string: str, sql: str) -> dict:
    """Execute a query against a MySQL database."""
    parsed = urlparse(connection_string)
    
    conn = await aiomysql.connect(
        host=parsed.hostname,
        port=parsed.port or 3306,
        user=parsed.username,
        password=parsed.password or "",
        db=parsed.path.lstrip("/"),
        connect_timeout=10,
    )
    
    try:
        async with conn.cursor(aiomysql.DictCursor) as cur:
            # Set execution timeout
            await cur.execute("SET SESSION MAX_EXECUTION_TIME=30000")
            
            await cur.execute(sql)
            
            sql_stripped = _strip_leading_sql_comments(sql).upper()
            if sql_stripped.startswith(("SELECT", "WITH", "SHOW", "EXPLAIN", "DESCRIBE", "VALUES")):
                rows = await cur.fetchall()
                
                if rows:
                    columns = list(rows[0].keys())
                    data = [
                        {k: _serialize_value(v) for k, v in row.items()}
                        for row in rows[:500]
                    ]
                else:
                    columns = []
                    data = []
                
                return {
                    "columns": columns,
                    "rows": data,
                    "row_count": len(rows),
                }
            else:
                affected = cur.rowcount
                await conn.commit()
                
                return {
                    "columns": [],
                    "rows": [],
                    "row_count": affected,
                }
    finally:
        conn.close()


def _serialize_value(value):
    """Convert database values to JSON-serializable types."""
    if value is None:
        return None
    if isinstance(value, (int, float, str, bool)):
        return value
    if isinstance(value, decimal.Decimal):
        # Preserve as int if there's no fractional part, else float
        if value == int(value):
            return int(value)
        return float(value)
    if isinstance(value, bytes):
        return value.hex()
    # datetime, date, time, etc.
    return str(value)


async def log_query_history(
    user_id: int,
    connection_id: int,
    sql_text: str,
    row_count: int,
    exec_time_ms: int,
    risk_level: str,
    db,
) -> int:
    """Log a query execution to the history table.
    
    Stores SQL text and metadata. NEVER stores result rows.
    
    Args:
        user_id: The user who ran the query.
        connection_id: The connection it was run against.
        sql_text: The SQL query text.
        row_count: Number of rows returned/affected.
        exec_time_ms: Execution time in milliseconds.
        risk_level: Risk classification (safe/moderate/dangerous).
        db: asyncpg connection to QueryMind's metadata DB.
    
    Returns:
        The id of the new history row.
    """
    row = await db.fetchrow(
        """
        INSERT INTO query_history (user_id, connection_id, sql_text, row_count, exec_time_ms, risk_level)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id
        """,
        user_id,
        connection_id,
        sql_text,
        row_count,
        exec_time_ms,
        risk_level,
    )
    return row["id"]


async def log_audit(
    user_id: int,
    sql_text: str,
    rows_affected: int,
    exec_time_ms: int,
    risk_level: str,
    db,
) -> None:
    """Log a query execution to the audit log.
    
    Stores HASHED user_id and query text for privacy.
    This is a security/compliance trail that doesn't expose user identity.
    
    Args:
        user_id: The user (will be hashed before storage).
        sql_text: The SQL query (will be hashed before storage).
        rows_affected: Number of rows affected.
        exec_time_ms: Execution time in milliseconds.
        risk_level: Risk classification.
        db: asyncpg connection to QueryMind's metadata DB.
    """
    user_id_hash = hashlib.sha256(str(user_id).encode()).hexdigest()
    query_hash = hashlib.sha256(sql_text.encode()).hexdigest()
    
    await db.execute(
        """
        INSERT INTO audit_log (user_id_hash, query_hash, rows_affected, exec_time_ms, risk_level)
        VALUES ($1, $2, $3, $4, $5)
        """,
        user_id_hash,
        query_hash,
        rows_affected,
        exec_time_ms,
        risk_level,
    )
