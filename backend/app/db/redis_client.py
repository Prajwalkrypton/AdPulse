import redis.asyncio as aioredis
from app.config import settings
import structlog

logger = structlog.get_logger()


class RedisClient:
    def __init__(self):
        self._client: aioredis.Redis | None = None

    async def connect(self):
        if settings.use_mock_data:
            logger.info("Redis skipped in mock data mode")
            return
        try:
            self._client = aioredis.from_url(
                settings.redis_url,
                encoding="utf-8",
                decode_responses=True,
            )
            await self._client.ping()
            logger.info("Redis connected ✅", url=settings.redis_url)
        except Exception as e:
            logger.warning(f"⚠️  Redis unavailable ({e}) — caching disabled, start Docker to enable")
            self._client = None

    async def disconnect(self):
        if self._client:
            await self._client.aclose()

    @property
    def client(self) -> aioredis.Redis:
        if self._client is None:
            raise RuntimeError("Redis not connected — call connect() first")
        return self._client

    # -------------------------------------------------------------------------
    # Convenience helpers
    # -------------------------------------------------------------------------

    async def get(self, key: str) -> str | None:
        if self._client is None:
            return None
        try:
            return await self._client.get(key)
        except Exception:
            return None

    async def set(self, key: str, value: str, ttl: int | None = None):
        if self._client is None:
            return
        try:
            if ttl:
                await self._client.setex(key, ttl, value)
            else:
                await self._client.set(key, value)
        except Exception:
            pass

    async def delete(self, key: str):
        if self._client is None:
            return
        try:
            await self._client.delete(key)
        except Exception:
            pass

    async def exists(self, key: str) -> bool:
        if self._client is None:
            return False
        try:
            return bool(await self._client.exists(key))
        except Exception:
            return False

    async def incr(self, key: str, ttl: int | None = None) -> int:
        if self._client is None:
            return 0
        try:
            val = await self._client.incr(key)
            if ttl and val == 1:
                await self._client.expire(key, ttl)
            return val
        except Exception:
            return 0


redis_client = RedisClient()
