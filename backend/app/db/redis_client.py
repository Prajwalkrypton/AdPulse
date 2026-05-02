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
        if self._client is None and settings.use_mock_data:
            return None
        return await self.client.get(key)

    async def set(self, key: str, value: str, ttl: int | None = None):
        if self._client is None and settings.use_mock_data:
            return
        if ttl:
            await self.client.setex(key, ttl, value)
        else:
            await self.client.set(key, value)

    async def delete(self, key: str):
        await self.client.delete(key)

    async def exists(self, key: str) -> bool:
        return bool(await self.client.exists(key))

    async def incr(self, key: str, ttl: int | None = None) -> int:
        val = await self.client.incr(key)
        if ttl and val == 1:
            await self.client.expire(key, ttl)
        return val


redis_client = RedisClient()
