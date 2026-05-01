"""Simple Redis-backed rate limiter for FastAPI endpoints."""
from fastapi import HTTPException, Request
from app.db.redis_client import redis_client


async def rate_limit(request: Request, limit: int = 60, window: int = 60):
    """
    Sliding-window rate limiter. Raises 429 if limit exceeded.
    Defaults: 60 requests per 60-second window per IP.
    """
    client_ip = request.client.host if request.client else "unknown"
    path = request.url.path.replace("/", "_")
    key = f"rate_limit:{client_ip}:{path}"

    count = await redis_client.incr(key, ttl=window)
    if count > limit:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded: {limit} requests per {window}s",
        )
