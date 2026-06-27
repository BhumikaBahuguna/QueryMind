"""
QueryMind — AES-256 Fernet Encryption Utilities

Encrypts and decrypts database connection strings using the Fernet symmetric
encryption scheme (AES-256-CBC with HMAC-SHA256 authentication).

Security properties:
    - Connection strings are encrypted at rest in the database
    - Decrypted values exist only in memory during active use
    - The encryption key is stored in an environment variable, never in code
    - If the key is lost or changed, all encrypted data becomes unrecoverable

CRITICAL: The ENCRYPTION_KEY must be generated once and never changed.
          Changing it permanently breaks all previously encrypted connection strings.
"""

import os

from cryptography.fernet import Fernet, InvalidToken
from dotenv import load_dotenv

load_dotenv()


def _get_fernet() -> Fernet:
    """Get a Fernet instance using the ENCRYPTION_KEY from environment.
    
    Raises:
        RuntimeError: If ENCRYPTION_KEY is not set or is invalid.
    """
    key = os.getenv("ENCRYPTION_KEY")
    if not key:
        raise RuntimeError(
            "ENCRYPTION_KEY environment variable is not set. "
            "Generate one with: python -c \"from cryptography.fernet import Fernet; "
            "print(Fernet.generate_key().decode())\""
        )
    try:
        return Fernet(key.encode())
    except Exception as e:
        raise RuntimeError(f"Invalid ENCRYPTION_KEY format: {e}")


def encrypt_connection_string(plain_text: str) -> str:
    """Encrypt a database connection string for storage.
    
    Args:
        plain_text: The raw connection string (e.g., postgresql://user:pass@host:5432/db)
    
    Returns:
        Base64-encoded ciphertext string safe for database storage.
    """
    fernet = _get_fernet()
    return fernet.encrypt(plain_text.encode()).decode()


def decrypt_connection_string(cipher_text: str) -> str:
    """Decrypt a stored connection string for use.
    
    Args:
        cipher_text: The encrypted string from the database.
    
    Returns:
        The original plain-text connection string.
    
    Raises:
        ValueError: If the ciphertext is invalid or the key has changed.
    """
    fernet = _get_fernet()
    try:
        return fernet.decrypt(cipher_text.encode()).decode()
    except InvalidToken:
        raise ValueError(
            "Failed to decrypt connection string. "
            "This usually means the ENCRYPTION_KEY has changed since the connection was saved. "
            "The original connection string is unrecoverable."
        )
