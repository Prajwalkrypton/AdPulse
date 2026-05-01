"""AES-256-GCM encryption for OAuth tokens stored in the database."""
import os
import base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from app.config import settings


def _get_key() -> bytes:
    """Decode the hex-encoded 32-byte encryption key from settings."""
    raw = settings.encryption_key
    if not raw or raw == "REPLACE_ME_64_CHAR_HEX":
        raise RuntimeError("ENCRYPTION_KEY not configured in backend/.env")
    key_bytes = bytes.fromhex(raw)
    if len(key_bytes) != 32:
        raise ValueError("ENCRYPTION_KEY must be exactly 64 hex chars (32 bytes)")
    return key_bytes


def encrypt_token(plaintext: str) -> str:
    """Encrypt a string token. Returns a base64-encoded string (nonce + ciphertext)."""
    key = _get_key()
    aesgcm = AESGCM(key)
    nonce = os.urandom(12)          # 96-bit nonce for GCM
    ciphertext = aesgcm.encrypt(nonce, plaintext.encode(), None)
    combined = nonce + ciphertext
    return base64.urlsafe_b64encode(combined).decode()


def decrypt_token(encrypted: str) -> str:
    """Decrypt a token previously encrypted with encrypt_token."""
    key = _get_key()
    aesgcm = AESGCM(key)
    combined = base64.urlsafe_b64decode(encrypted.encode())
    nonce = combined[:12]
    ciphertext = combined[12:]
    plaintext = aesgcm.decrypt(nonce, ciphertext, None)
    return plaintext.decode()
