"""
QueryMind — FastAPI Application Entry Point

This is the main entry point for the backend API server.
Start with: uvicorn main:app --reload

Routers are registered incrementally as each phase is completed.
"""

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from routers import auth, connections
from utils.database import close_pool

load_dotenv()

app = FastAPI(
    title="QueryMind API",
    description="AI-Powered SQL Query Generator & Database Assistant",
    version="2.0.0",
)

# CORS — allow frontend to make requests to this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        os.getenv("FRONTEND_URL", "http://localhost:3000"),
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Register Routers ────────────────────────────────────────────────────────
# Routers are added as each phase is completed.

app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])

app.include_router(connections.router, prefix="/api/connections", tags=["Connections"])
# Phase 6: app.include_router(query.router, prefix="/api/query", tags=["Query"])
# Phase 6: app.include_router(history.router, prefix="/api/history", tags=["History"])


# ─── Lifecycle Events ────────────────────────────────────────────────────────


@app.on_event("shutdown")
async def shutdown():
    """Close the database connection pool gracefully on server shutdown."""
    await close_pool()


# ─── Health Check ─────────────────────────────────────────────────────────────


@app.get("/health", tags=["Health"])
async def health_check():
    """Simple health check endpoint."""
    return {"status": "healthy", "service": "QueryMind API"}
