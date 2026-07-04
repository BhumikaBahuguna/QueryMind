"""
QueryMind — Encryption Tests

Tests for AES-256 Fernet encryption of database connection strings.
"""

import os
from unittest.mock import patch

import pytest
from cryptography.fernet import Fernet

from utils.encryption import encrypt_connection_string, decrypt_connection_string


class TestEncryption:
    """Tests for encrypt_connection_string and decrypt_connection_string."""

    def test_encrypt_returns_ciphertext_not_original(self):
        """Encrypted output must NOT be the same as the plain-text input."""
        plain = "postgresql://user:pass@host:5432/mydb"
        encrypted = encrypt_connection_string(plain)
        assert encrypted != plain
        assert len(encrypted) > 0

    def test_round_trip_decrypt_equals_original(self):
        """decrypt(encrypt(x)) must return the original string x."""
        plain = "postgresql://admin:s3cret@db.railway.app:5432/production"
        encrypted = encrypt_connection_string(plain)
        decrypted = decrypt_connection_string(encrypted)
        assert decrypted == plain

    def test_same_input_produces_different_ciphertext(self):
        """Fernet uses a random IV — same input must produce different ciphertext each time."""
        plain = "mysql://root:password@localhost:3306/testdb"
        encrypted_1 = encrypt_connection_string(plain)
        encrypted_2 = encrypt_connection_string(plain)
        assert encrypted_1 != encrypted_2
        # Both must still decrypt to the same value
        assert decrypt_connection_string(encrypted_1) == plain
        assert decrypt_connection_string(encrypted_2) == plain

    def test_decrypt_with_wrong_key_raises(self):
        """Decrypting with a different key must raise ValueError."""
        plain = "postgresql://user:pass@host:5432/db"
        encrypted = encrypt_connection_string(plain)

        # Generate a different Fernet key
        wrong_key = Fernet.generate_key().decode()

        with patch.dict(os.environ, {"ENCRYPTION_KEY": wrong_key}):
            with pytest.raises(ValueError, match="Failed to decrypt"):
                decrypt_connection_string(encrypted)

    def test_encrypt_empty_string(self):
        """Encrypting an empty string should still work (edge case)."""
        encrypted = encrypt_connection_string("")
        decrypted = decrypt_connection_string(encrypted)
        assert decrypted == ""

    def test_encrypt_special_characters(self):
        """Connection strings with special characters must round-trip correctly."""
        plain = "postgresql://user:p@ss%20w0rd!#$@host:5432/db?sslmode=require&connect_timeout=10"
        encrypted = encrypt_connection_string(plain)
        decrypted = decrypt_connection_string(encrypted)
        assert decrypted == plain
