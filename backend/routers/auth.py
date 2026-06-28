"""
QueryMind — Authentication Router

Endpoints:
    POST /api/auth/register  — Create a new user account
    POST /api/auth/login     — Authenticate and receive JWT tokens
    GET  /api/auth/me        — Get current user profile (protected)

The get_current_user dependency is imported by other routers to protect endpoints.
"""

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr

from utils.rate_limiter import limiter

from utils.database import get_db
from utils.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
)

router = APIRouter()

# OAuth2 scheme — tells FastAPI to look for Bearer token in Authorization header
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


# ─── Request/Response Models ──────────────────────────────────────────────────


class RegisterRequest(BaseModel):
    """Registration request body."""
    email: EmailStr
    password: str
    name: str


class LoginResponse(BaseModel):
    """Response returned after successful login or registration."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: dict


class UserResponse(BaseModel):
    """Public user profile — never includes password hash."""
    id: int
    email: str
    name: str
    role: str


# ─── Auth Dependency (used by all protected endpoints) ────────────────────────


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db=Depends(get_db),
) -> dict:
    """FastAPI dependency — extracts and validates the current user from JWT.
    
    Usage in other routers:
        from routers.auth import get_current_user
        
        @router.get('/protected')
        async def protected_endpoint(user=Depends(get_current_user)):
            return {'user_id': user['id'], 'role': user['role']}
    
    Raises:
        HTTPException 401: If token is missing, invalid, expired, or user not found.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        payload = decode_token(token)
        user_id = int(payload.get("sub"))
        if user_id is None:
            raise credentials_exception
    except Exception:
        raise credentials_exception
    
    user = await db.fetchrow(
        "SELECT id, email, name, role FROM users WHERE id=$1", user_id
    )
    if user is None:
        raise credentials_exception
    
    return dict(user)


# ─── Endpoints ────────────────────────────────────────────────────────────────


@router.post("/register", response_model=LoginResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
async def register(request: Request, req: RegisterRequest, db=Depends(get_db)):
    """Register a new user account.
    
    - Validates email uniqueness
    - Hashes password with bcrypt (never stored in plain text)
    - Creates user with default role VIEWER
    - Returns JWT access + refresh tokens immediately (auto-login)
    
    Request body:
        {
            "email": "user@example.com",
            "password": "securepassword",
            "name": "John Doe"
        }
    """
    # Check if email is already registered
    existing = await db.fetchrow("SELECT id FROM users WHERE email=$1", req.email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )
    
    # Validate password length
    if len(req.password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters",
        )
    
    # Create the user
    user = await db.fetchrow(
        """
        INSERT INTO users (email, password_hash, name)
        VALUES ($1, $2, $3)
        RETURNING id, email, name, role
        """,
        req.email,
        hash_password(req.password),
        req.name,
    )
    
    # Generate tokens
    token_data = {"sub": str(user["id"]), "role": user["role"]}
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)
    
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": dict(user),
    }


@router.post("/login", response_model=LoginResponse)
@limiter.limit("10/minute")
async def login(
    request: Request,
    form: OAuth2PasswordRequestForm = Depends(),
    db=Depends(get_db),
):
    """Authenticate a user and return JWT tokens.
    
    Uses OAuth2PasswordRequestForm which expects:
        - username (we use email as username)
        - password
    
    This format is compatible with FastAPI's Swagger UI /docs page,
    allowing you to test auth directly from the browser.
    """
    # Look up user by email (username field contains email)
    user = await db.fetchrow("SELECT * FROM users WHERE email=$1", form.username)
    
    if not user or not verify_password(form.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Generate tokens
    token_data = {"sub": str(user["id"]), "role": user["role"]}
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)
    
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "email": user["email"],
            "name": user["name"],
            "role": user["role"],
        },
    }


@router.get("/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    """Get the current authenticated user's profile.
    
    Requires a valid Bearer token in the Authorization header.
    Returns the user's id, email, name, and role — never the password hash.
    """
    return user
