"""
QueryMind — FastAPI Application Entry Point

This is the main entry point for the backend API server.
Start with: uvicorn main:app --reload

Routers are registered incrementally as each phase is completed.
"""

import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from dotenv import load_dotenv

from routers import auth, connections, query, history, demo, chart
from utils.database import close_pool
from utils.rate_limiter import limiter

load_dotenv()

app = FastAPI(
    title="QueryMind API",
    description="AI-Powered SQL Query Generator & Database Assistant",
    version="2.0.0",
)

# ─── Rate Limiter ─────────────────────────────────────────────────────────────
# Attach the slowapi limiter to the app so @limiter.limit() decorators work.

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ─── CORS ─────────────────────────────────────────────────────────────────────
# Allow frontend to make requests to this API.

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

# ─── Security Middleware ──────────────────────────────────────────────────────


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    """Add security headers to all responses.
    
    Headers added:
        - X-Content-Type-Options: nosniff — prevents MIME-type sniffing
        - X-Frame-Options: DENY — prevents clickjacking
        - X-XSS-Protection: 1; mode=block — legacy XSS protection
        - Referrer-Policy: strict-origin-when-cross-origin — limits referrer info
        - Cache-Control: no-store — prevents caching of API responses
    """
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Cache-Control"] = "no-store"
    return response


@app.middleware("http")
async def request_size_limiter(request: Request, call_next):
    """Reject requests with bodies larger than 1 MB.
    
    Prevents abuse via oversized payloads. Normal QueryMind requests
    (SQL queries, natural language questions) are well under this limit.
    """
    content_length = request.headers.get("content-length")
    if content_length and int(content_length) > 1_048_576:  # 1 MB
        return JSONResponse(
            status_code=413,
            content={"detail": "Request body too large. Maximum size is 1 MB."},
        )
    return await call_next(request)


# ─── Register Routers ────────────────────────────────────────────────────────
# Routers are added as each phase is completed.

app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])

app.include_router(connections.router, prefix="/api/connections", tags=["Connections"])
app.include_router(query.router, prefix="/api/query", tags=["Query"])
app.include_router(history.router, prefix="/api/history", tags=["History"])
app.include_router(demo.router, prefix="/api/demo", tags=["Demo Database"])
app.include_router(chart.router, prefix="/api/query", tags=["Chart"])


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
