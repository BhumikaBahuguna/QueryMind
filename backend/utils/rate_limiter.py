"""
QueryMind — Rate Limiter Configuration

Uses slowapi to enforce per-user rate limits on API endpoints.
Rate limits are keyed by the authenticated user's ID (from JWT),
not by IP address, so limits apply correctly even behind proxies.

Default limits:
    - Query generation/execution: 5 requests per 5 minutes per user
    - Authentication: 10 requests per minute per IP (brute-force protection)
    - General API: 60 requests per minute per IP
"""

from slowapi import Limiter
from slowapi.util import get_remote_address
from fastapi import Request

from utils.security import decode_token


def _get_user_id_from_request(request: Request) -> str:
    """Extract the user ID from the JWT Bearer token in the request.
    
    Used as the rate limit key function so limits are per-user, not per-IP.
    Falls back to IP address if no valid token is found.
    
    Args:
        request: The FastAPI Request object.
    
    Returns:
        String identifier for rate limiting (user ID or IP address).
    """
    try:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header.split(" ")[1]
            payload = decode_token(token)
            user_id = payload.get("sub")
            if user_id:
                return f"user:{user_id}"
    except Exception:
        pass
    
    # Fallback to IP address for unauthenticated requests
    return get_remote_address(request)


# Create the limiter instance — imported by main.py and routers
limiter = Limiter(key_func=_get_user_id_from_request)
