"""
QueryMind — Security Utilities

Handles password hashing (bcrypt) and JWT token creation/verification.

Password hashing:
    - Uses bcrypt via passlib with automatic salting
    - Passwords are never stored or logged in plain text

JWT tokens:
    - Access token: short-lived (default 15 minutes)
    - Refresh token: long-lived (default 7 days)
    - Payload contains user_id (as 'sub') and role
"""

import os
from datetime import datetime, timedelta, timezone

from jose import jwt, JWTError
from passlib.context import CryptContext
from dotenv import load_dotenv

load_dotenv()

# bcrypt context — automatically handles salting and cost factor
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    """Hash a plain-text password using bcrypt.
    
    The salt is generated automatically by bcrypt.
    Result format: $2b$12$<salt><hash>
    """
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain-text password against a bcrypt hash.
    
    Returns True if the password matches, False otherwise.
    """
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict) -> str:
    """Create a short-lived JWT access token.
    
    Args:
        data: Dictionary with at minimum {'sub': user_id, 'role': user_role}
    
    Returns:
        Encoded JWT string.
    
    Token expires after ACCESS_TOKEN_EXPIRE_MINUTES (default: 15 minutes).
    """
    to_encode = data.copy()
    expire_minutes = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "15"))
    expire = datetime.now(timezone.utc) + timedelta(minutes=expire_minutes)
    to_encode.update({"exp": expire, "type": "access"})
    
    return jwt.encode(
        to_encode,
        os.getenv("JWT_SECRET"),
        algorithm=os.getenv("JWT_ALGORITHM", "HS256"),
    )


def create_refresh_token(data: dict) -> str:
    """Create a long-lived JWT refresh token.
    
    Args:
        data: Dictionary with at minimum {'sub': user_id}
    
    Returns:
        Encoded JWT string.
    
    Token expires after REFRESH_TOKEN_EXPIRE_DAYS (default: 7 days).
    """
    to_encode = data.copy()
    expire_days = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7"))
    expire = datetime.now(timezone.utc) + timedelta(days=expire_days)
    to_encode.update({"exp": expire, "type": "refresh"})
    
    return jwt.encode(
        to_encode,
        os.getenv("JWT_SECRET"),
        algorithm=os.getenv("JWT_ALGORITHM", "HS256"),
    )


def decode_token(token: str) -> dict:
    """Decode and verify a JWT token.
    
    Args:
        token: Encoded JWT string.
    
    Returns:
        Decoded payload dictionary with keys: sub, role, exp, type.
    
    Raises:
        JWTError: If the token is invalid, expired, or tampered with.
    """
    return jwt.decode(
        token,
        os.getenv("JWT_SECRET"),
        algorithms=[os.getenv("JWT_ALGORITHM", "HS256")],
    )
