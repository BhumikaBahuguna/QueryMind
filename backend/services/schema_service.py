"""
QueryMind — Schema Extraction Service

Handles:
    - Testing database connections (PostgreSQL / MySQL)
    - Extracting schema structure from information_schema
    - Caching schema in QueryMind's metadata database

CRITICAL SECURITY PROPERTY:
    This service reads ONLY structural metadata (table names, column names, data types,
    primary keys, foreign keys). It NEVER reads actual data rows from the user's database.
    This is verified at the code level — there is no SELECT on user data here.
"""

import json
from urllib.parse import urlparse

import asyncpg
import aiomysql


async def test_connection(connection_string: str) -> dict:
    """Test if a database connection string is valid and reachable.
    
    Args:
        connection_string: PostgreSQL or MySQL connection URL.
    
    Returns:
        dict with keys: success (bool), message (str), dialect (str).
    """
    parsed = urlparse(connection_string)
    scheme = parsed.scheme.lower()
    
    try:
        if scheme in ("postgresql", "postgres"):
            conn = await asyncpg.connect(connection_string, timeout=5)
            version = await conn.fetchval("SELECT version()")
            await conn.close()
            return {
                "success": True,
                "message": f"Connected successfully. {version.split(',')[0]}",
                "dialect": "postgresql",
            }
        elif scheme == "mysql":
            conn = await aiomysql.connect(
                host=parsed.hostname,
                port=parsed.port or 3306,
                user=parsed.username,
                password=parsed.password or "",
                db=parsed.path.lstrip("/"),
                connect_timeout=5,
            )
            async with conn.cursor() as cur:
                await cur.execute("SELECT VERSION()")
                version = await cur.fetchone()
            conn.close()
            return {
                "success": True,
                "message": f"Connected successfully. MySQL {version[0]}",
                "dialect": "mysql",
            }
        else:
            return {
                "success": False,
                "message": f"Unsupported database scheme: {scheme}. Use postgresql:// or mysql://",
                "dialect": "unknown",
            }
    except asyncpg.InvalidCatalogNameError as e:
        return {"success": False, "message": f"Database not found: {e}", "dialect": scheme}
    except asyncpg.InvalidPasswordError:
        return {"success": False, "message": "Invalid username or password.", "dialect": scheme}
    except Exception as e:
        return {"success": False, "message": f"Connection failed: {str(e)}", "dialect": scheme}


async def extract_schema(connection_string: str) -> list[dict]:
    """Extract table and column structure from a database.
    
    Reads ONLY from information_schema — structural metadata only.
    Never reads actual data rows from user tables.
    
    Args:
        connection_string: PostgreSQL or MySQL connection URL.
    
    Returns:
        List of dicts, each with:
            - table_name (str)
            - columns (list of dicts with: name, type, is_pk, is_fk)
    """
    parsed = urlparse(connection_string)
    scheme = parsed.scheme.lower()
    
    if scheme in ("postgresql", "postgres"):
        return await _extract_postgresql_schema(connection_string)
    elif scheme == "mysql":
        return await _extract_mysql_schema(parsed)
    else:
        raise ValueError(f"Unsupported database scheme: {scheme}")


async def _extract_postgresql_schema(connection_string: str) -> list[dict]:
    """Extract schema from a PostgreSQL database via information_schema."""
    conn = await asyncpg.connect(connection_string, timeout=10)
    
    try:
        rows = await conn.fetch("""
            SELECT 
                c.table_name,
                c.column_name,
                c.data_type,
                (pk.column_name IS NOT NULL) AS is_pk,
                (fk.column_name IS NOT NULL) AS is_fk
            FROM information_schema.columns c
            LEFT JOIN (
                SELECT ku.table_name, ku.column_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage ku 
                    ON tc.constraint_name = ku.constraint_name
                    AND tc.table_schema = ku.table_schema
                WHERE tc.constraint_type = 'PRIMARY KEY'
                    AND tc.table_schema = 'public'
            ) pk ON c.table_name = pk.table_name AND c.column_name = pk.column_name
            LEFT JOIN (
                SELECT ku.table_name, ku.column_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage ku 
                    ON tc.constraint_name = ku.constraint_name
                    AND tc.table_schema = ku.table_schema
                WHERE tc.constraint_type = 'FOREIGN KEY'
                    AND tc.table_schema = 'public'
            ) fk ON c.table_name = fk.table_name AND c.column_name = fk.column_name
            WHERE c.table_schema = 'public'
            ORDER BY c.table_name, c.ordinal_position
        """)
    finally:
        await conn.close()
    
    # Group columns by table
    tables: dict[str, list] = {}
    for row in rows:
        table_name = row["table_name"]
        if table_name not in tables:
            tables[table_name] = []
        tables[table_name].append({
            "name": row["column_name"],
            "type": row["data_type"],
            "is_pk": row["is_pk"],
            "is_fk": row["is_fk"],
        })
    
    return [
        {"table_name": name, "columns": cols}
        for name, cols in tables.items()
    ]


async def _extract_mysql_schema(parsed) -> list[dict]:
    """Extract schema from a MySQL database via information_schema."""
    conn = await aiomysql.connect(
        host=parsed.hostname,
        port=parsed.port or 3306,
        user=parsed.username,
        password=parsed.password or "",
        db=parsed.path.lstrip("/"),
        connect_timeout=10,
    )
    
    db_name = parsed.path.lstrip("/")
    
    try:
        async with conn.cursor(aiomysql.DictCursor) as cur:
            await cur.execute("""
                SELECT 
                    c.TABLE_NAME AS table_name,
                    c.COLUMN_NAME AS column_name,
                    c.DATA_TYPE AS data_type,
                    CASE WHEN c.COLUMN_KEY = 'PRI' THEN 1 ELSE 0 END AS is_pk,
                    CASE WHEN c.COLUMN_KEY = 'MUL' THEN 1 ELSE 0 END AS is_fk
                FROM information_schema.columns c
                WHERE c.TABLE_SCHEMA = %s
                ORDER BY c.TABLE_NAME, c.ORDINAL_POSITION
            """, (db_name,))
            rows = await cur.fetchall()
    finally:
        conn.close()
    
    # Group columns by table
    tables: dict[str, list] = {}
    for row in rows:
        table_name = row["table_name"]
        if table_name not in tables:
            tables[table_name] = []
        tables[table_name].append({
            "name": row["column_name"],
            "type": row["data_type"],
            "is_pk": bool(row["is_pk"]),
            "is_fk": bool(row["is_fk"]),
        })
    
    return [
        {"table_name": name, "columns": cols}
        for name, cols in tables.items()
    ]


async def cache_schema(connection_id: int, schema_tables: list[dict], db) -> int:
    """Cache extracted schema in QueryMind's metadata database.
    
    Deletes any existing cached schema for this connection, then inserts fresh data.
    Embeddings (vector column) are left NULL — they will be populated in Phase 5
    when the RAG pipeline is built.
    
    Args:
        connection_id: The user_connections.id to associate the cache with.
        schema_tables: List of table dicts from extract_schema().
        db: asyncpg connection to QueryMind's metadata DB.
    
    Returns:
        Number of tables cached.
    """
    # Clear existing cache for this connection
    await db.execute(
        "DELETE FROM schema_cache WHERE connection_id = $1", connection_id
    )
    
    # Insert each table's schema
    for table in schema_tables:
        await db.execute(
            """
            INSERT INTO schema_cache (connection_id, table_name, column_data)
            VALUES ($1, $2, $3)
            """,
            connection_id,
            table["table_name"],
            json.dumps(table["columns"]),
        )
    
    return len(schema_tables)
