"""
MinIO Object Storage Service

Uploads raw files and generated images to MinIO buckets.
Gracefully falls back to a mock URL when MinIO is not configured.

Bucket layout:
  raw/{market_id}/{source_id}/{filename}      — original uploads
  gallery/{market_id}/{session_id}/{filename}  — generated ad images
  exports/{session_id}/{filename}             — final ad exports
"""

from __future__ import annotations

import io
import logging
from datetime import timedelta
from typing import Optional

logger = logging.getLogger(__name__)

_client = None   # lazy-initialised minio.Minio instance


def _get_client():
    global _client
    if _client is not None:
        return _client
    try:
        from app.config import settings
        if not settings.minio_endpoint:
            return None
        from minio import Minio  # type: ignore[import-not-found]
        _client = Minio(
            settings.minio_endpoint,
            access_key=settings.minio_access_key,
            secret_key=settings.minio_secret_key,
            secure=settings.minio_secure,
        )
        return _client
    except Exception as exc:
        logger.warning("MinIO client init failed: %s", exc)
        return None


def _ensure_bucket(client, bucket: str) -> None:
    try:
        if not client.bucket_exists(bucket):
            client.make_bucket(bucket)
    except Exception as exc:
        logger.warning("Could not ensure bucket %s: %s", bucket, exc)


def upload_file(
    *,
    data: bytes,
    object_path: str,
    content_type: str = "application/octet-stream",
    bucket: str = "adpulse",
) -> Optional[str]:
    """
    Upload bytes to MinIO.
    Returns the object path on success, None on failure.
    Falls back gracefully when MinIO is not configured.
    """
    client = _get_client()
    if client is None:
        logger.debug("MinIO not configured — skipping upload for %s", object_path)
        return None
    try:
        _ensure_bucket(client, bucket)
        client.put_object(
            bucket,
            object_path,
            io.BytesIO(data),
            length=len(data),
            content_type=content_type,
        )
        return object_path
    except Exception as exc:
        logger.error("MinIO upload failed [%s/%s]: %s", bucket, object_path, exc)
        return None


def get_presigned_url(
    *,
    object_path: str,
    bucket: str = "adpulse",
    expires_hours: int = 1,
) -> Optional[str]:
    """
    Return a pre-signed GET URL valid for `expires_hours`.
    Returns None when MinIO is not configured.
    """
    client = _get_client()
    if client is None:
        return None
    try:
        url = client.presigned_get_object(
            bucket,
            object_path,
            expires=timedelta(hours=expires_hours),
        )
        return url
    except Exception as exc:
        logger.error("MinIO presign failed [%s/%s]: %s", bucket, object_path, exc)
        return None


def raw_path(market_id: str, source_id: str, filename: str) -> str:
    return f"raw/{market_id}/{source_id}/{filename}"


def gallery_path(market_id: str, session_id: str, filename: str) -> str:
    return f"gallery/{market_id}/{session_id}/{filename}"


def export_path(session_id: str, filename: str) -> str:
    return f"exports/{session_id}/{filename}"
