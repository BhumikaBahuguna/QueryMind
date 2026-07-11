"""
QueryMind — Database Connections Router

Endpoints:
    POST   /api/connections/test      — Test a connection string without saving
    POST   /api/connections/          — Save a new database connection (encrypted)
    GET    /api/connections/          — List all saved connections for the current user
    GET    /api/connections/{id}/schema — Get cached schema for a connection
    POST   /api/connections/{id}/refresh — Re-extract and refresh cached schema
    DELETE /api/connections/{id}      — Delete a saved connection

All endpoints require authentication (Bearer token).
Connection strings are encrypted with AES-256 before storage.
"""

import json

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from routers.auth import get_current_user
from utils.database import get_db
from utils.encryption import encrypt_connection_string, decrypt_connection_string
from services.schema_service import test_connection, extract_schema, cache_schema

router = APIRouter()


# ─── Request/Response Models ──────────────────────────────────────────────────


class TestConnectionRequest(BaseModel):
    """Request to test a database connection string."""
    connection_string: str


class SaveConnectionRequest(BaseModel):
    """Request to save a new database connection."""
    name: str
    connection_string: str


class ConnectionResponse(BaseModel):
    """A saved connection — never includes the actual connection string."""
    id: int
    name: str
    dialect: str
    created_at: str


# ─── Endpoints ────────────────────────────────────────────────────────────────


@router.post("/test")
async def test_db_connection(
    req: TestConnectionRequest,
    user: dict = Depends(get_current_user),
):
    """Test a database connection string without saving it.
    
    Attempts to connect with a 5-second timeout.
    Returns success status, database version, and detected dialect.
    """
    result = await test_connection(req.connection_string)
    return result


@router.post("/", status_code=status.HTTP_201_CREATED)
async def save_connection(
    req: SaveConnectionRequest,
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Save a new database connection.
    
    Flow:
        1. Test the connection (must succeed)
        2. Encrypt the connection string with AES-256
        3. Store the ciphertext in the database
        4. Extract schema from the connected database
        5. Cache the schema in QueryMind's metadata DB
    
    The plain-text connection string is never stored anywhere.
    """
    # Step 1: Test the connection
    test_result = await test_connection(req.connection_string)
    if not test_result["success"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Connection failed: {test_result['message']}",
        )
    
    dialect = test_result["dialect"]
    
    # Step 2: Encrypt the connection string
    encrypted = encrypt_connection_string(req.connection_string)
    
    # Step 3: Store in database
    conn_row = await db.fetchrow(
        """
        INSERT INTO user_connections (user_id, name, dialect, encrypted_conn)
        VALUES ($1, $2, $3, $4)
        RETURNING id, name, dialect, created_at
        """,
        user["id"],
        req.name,
        dialect,
        encrypted,
    )
    
    # Step 4-5: Extract and cache schema
    try:
        schema_tables = await extract_schema(req.connection_string)
        tables_cached = await cache_schema(conn_row["id"], schema_tables, db)
    except Exception as e:
        # Connection was saved successfully but schema extraction failed
        # This is non-fatal — user can refresh schema later
        return {
            "connection": {
                "id": conn_row["id"],
                "name": conn_row["name"],
                "dialect": conn_row["dialect"],
                "created_at": str(conn_row["created_at"]),
            },
            "schema": {
                "tables_cached": 0,
                "warning": f"Schema extraction failed: {str(e)}. Use /refresh to retry.",
            },
        }
    
    return {
        "connection": {
            "id": conn_row["id"],
            "name": conn_row["name"],
            "dialect": conn_row["dialect"],
            "created_at": str(conn_row["created_at"]),
        },
        "schema": {
            "tables_cached": tables_cached,
        },
    }


@router.get("/")
async def list_connections(
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """List all saved connections for the current user.
    
    Returns connection metadata only — never the encrypted or plain-text
    connection strings.
    """
    rows = await db.fetch(
        """
        SELECT id, name, dialect, created_at
        FROM user_connections
        WHERE user_id = $1
        ORDER BY created_at DESC
        """,
        user["id"],
    )
    
    return [
        {
            "id": row["id"],
            "name": row["name"],
            "dialect": row["dialect"],
            "created_at": str(row["created_at"]),
        }
        for row in rows
    ]


@router.get("/{connection_id}/schema")
async def get_schema(
    connection_id: int,
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Get the cached schema for a specific connection.
    
    Returns table names and column structures from the schema cache.
    This is the same structure that gets sent to the LLM for query generation.
    """
    # Verify the connection belongs to this user
    conn = await db.fetchrow(
        "SELECT id FROM user_connections WHERE id = $1 AND user_id = $2",
        connection_id,
        user["id"],
    )
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Connection not found",
        )
    
    rows = await db.fetch(
        """
        SELECT table_name, column_data
        FROM schema_cache
        WHERE connection_id = $1
        ORDER BY table_name
        """,
        connection_id,
    )
    
    return {
        "connection_id": connection_id,
        "tables": [
            {
                "table_name": row["table_name"],
                "columns": json.loads(row["column_data"])
                if isinstance(row["column_data"], str)
                else row["column_data"],
            }
            for row in rows
        ],
        "table_count": len(rows),
    }


@router.post("/{connection_id}/refresh")
async def refresh_schema(
    connection_id: int,
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Re-extract and refresh the cached schema for a connection.
    
    Use this when the user's database structure has changed
    (new tables, columns added/removed, etc.).
    """
    # Verify the connection belongs to this user
    conn_row = await db.fetchrow(
        "SELECT id, encrypted_conn FROM user_connections WHERE id = $1 AND user_id = $2",
        connection_id,
        user["id"],
    )
    if not conn_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Connection not found",
        )
    
    # Decrypt the connection string (in memory only)
    connection_string = decrypt_connection_string(conn_row["encrypted_conn"])
    
    # Re-extract schema
    schema_tables = await extract_schema(connection_string)
    
    # Re-cache (deletes old cache, inserts new)
    tables_cached = await cache_schema(connection_id, schema_tables, db)
    
    # connection_string goes out of scope here — Python GC handles cleanup
    
    return {
        "connection_id": connection_id,
        "tables_cached": tables_cached,
        "message": f"Schema refreshed successfully. {tables_cached} tables cached.",
    }


@router.delete("/{connection_id}", status_code=status.HTTP_200_OK)
async def delete_connection(
    connection_id: int,
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Delete a saved connection and its cached schema.
    
    The ON DELETE CASCADE on schema_cache.connection_id ensures
    the cached schema is automatically deleted with the connection.
    """
    # Verify the connection belongs to this user
    conn = await db.fetchrow(
        "SELECT id FROM user_connections WHERE id = $1 AND user_id = $2",
        connection_id,
        user["id"],
    )
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Connection not found",
        )

    # Step 1: delete history rows for this connection
    await db.execute(
        "DELETE FROM query_history WHERE connection_id = $1 AND user_id = $2",
        connection_id,
        user["id"],
    )
    # Step 2: delete schema cache for this connection
    await db.execute(
        "DELETE FROM schema_cache WHERE connection_id = $1",
        connection_id,
    )
    # Step 3: now safe to delete the connection itself
    await db.execute(
        "DELETE FROM user_connections WHERE id = $1 AND user_id = $2",
        connection_id,
        user["id"],
    )

    return {"message": "Connection deleted successfully"}
