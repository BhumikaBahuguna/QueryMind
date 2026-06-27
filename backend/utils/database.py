"""
QueryMind — Database Connection Manager

Manages the async connection pool to the PostgreSQL metadata database (Railway).
Uses asyncpg for high-performance async connections.

Usage in FastAPI endpoints:
    from utils.database import get_db

    @router.get('/example')
    async def example(db=Depends(get_db)):
        rows = await db.fetch('SELECT * FROM users')
        return rows
"""

import os
import asyncpg
from dotenv import load_dotenv

load_dotenv()

# Global connection pool — initialized once, reused across all requests
_pool: asyncpg.Pool | None = None


async def get_pool() -> asyncpg.Pool:
    """Get or create the global async connection pool.
    
    The pool maintains multiple connections to PostgreSQL, reusing them
    across requests for performance. Min 2, max 10 connections.
    """
    global _pool
    if _pool is None:
        database_url = os.getenv("DATABASE_URL")
        if not database_url:
            raise RuntimeError(
                "DATABASE_URL environment variable is not set. "
                "Add it to backend/.env with your Railway PostgreSQL connection string."
            )
        _pool = await asyncpg.create_pool(
            database_url,
            min_size=2,
            max_size=10,
            command_timeout=30,
        )
    return _pool


async def get_db():
    """FastAPI dependency — acquires a connection from the pool.
    
    Usage:
        @router.get('/example')
        async def example(db=Depends(get_db)):
            row = await db.fetchrow('SELECT * FROM users WHERE id=$1', user_id)
    
    The connection is automatically returned to the pool when the request completes.
    """
    pool = await get_pool()
    async with pool.acquire() as connection:
        yield connection


async def close_pool():
    """Close the connection pool gracefully on application shutdown."""
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None
