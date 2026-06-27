"""
QueryMind — Query History Router

Endpoints:
    GET  /api/history/           — List query history for the current user
    GET  /api/history/{id}       — Get a specific history entry
    DELETE /api/history/{id}     — Delete a specific history entry

All endpoints require authentication (Bearer token).
History stores SQL text and metadata — never result rows.
"""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel

from routers.auth import get_current_user
from utils.database import get_db

router = APIRouter()


@router.get("/")
async def list_history(
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    connection_id: int | None = Query(default=None),
):
    """List query history for the current user.
    
    Returns SQL text, execution metadata, and timestamps.
    Supports pagination via limit/offset and filtering by connection_id.
    
    Result rows are NEVER stored or returned in history — only:
        - sql_text
        - row_count
        - exec_time_ms
        - risk_level
        - created_at
    """
    if connection_id:
        rows = await db.fetch(
            """
            SELECT qh.id, qh.sql_text, qh.row_count, qh.exec_time_ms, 
                   qh.risk_level, qh.created_at, uc.name as connection_name
            FROM query_history qh
            JOIN user_connections uc ON qh.connection_id = uc.id
            WHERE qh.user_id = $1 AND qh.connection_id = $2
            ORDER BY qh.created_at DESC
            LIMIT $3 OFFSET $4
            """,
            user["id"],
            connection_id,
            limit,
            offset,
        )
    else:
        rows = await db.fetch(
            """
            SELECT qh.id, qh.sql_text, qh.row_count, qh.exec_time_ms,
                   qh.risk_level, qh.created_at, uc.name as connection_name
            FROM query_history qh
            JOIN user_connections uc ON qh.connection_id = uc.id
            WHERE qh.user_id = $1
            ORDER BY qh.created_at DESC
            LIMIT $2 OFFSET $3
            """,
            user["id"],
            limit,
            offset,
        )
    
    return {
        "history": [
            {
                "id": row["id"],
                "sql_text": row["sql_text"],
                "row_count": row["row_count"],
                "exec_time_ms": row["exec_time_ms"],
                "risk_level": row["risk_level"],
                "connection_name": row["connection_name"],
                "created_at": str(row["created_at"]),
            }
            for row in rows
        ],
        "limit": limit,
        "offset": offset,
    }


@router.get("/{history_id}")
async def get_history_entry(
    history_id: int,
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Get a specific query history entry."""
    row = await db.fetchrow(
        """
        SELECT qh.id, qh.sql_text, qh.row_count, qh.exec_time_ms,
               qh.risk_level, qh.created_at, uc.name as connection_name
        FROM query_history qh
        JOIN user_connections uc ON qh.connection_id = uc.id
        WHERE qh.id = $1 AND qh.user_id = $2
        """,
        history_id,
        user["id"],
    )
    
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="History entry not found",
        )
    
    return {
        "id": row["id"],
        "sql_text": row["sql_text"],
        "row_count": row["row_count"],
        "exec_time_ms": row["exec_time_ms"],
        "risk_level": row["risk_level"],
        "connection_name": row["connection_name"],
        "created_at": str(row["created_at"]),
    }


@router.delete("/{history_id}", status_code=status.HTTP_200_OK)
async def delete_history_entry(
    history_id: int,
    user: dict = Depends(get_current_user),
    db=Depends(get_db),
):
    """Delete a specific query history entry."""
    row = await db.fetchrow(
        "SELECT id FROM query_history WHERE id = $1 AND user_id = $2",
        history_id,
        user["id"],
    )
    
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="History entry not found",
        )
    
    await db.execute("DELETE FROM query_history WHERE id = $1", history_id)
    
    return {"message": "History entry deleted successfully"}
