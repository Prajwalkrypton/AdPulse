import asyncio
import sys

if sys.platform == "win32":
    asyncio.set_event_loop_policy(
        asyncio.WindowsSelectorEventLoopPolicy()
    )
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException
from contextlib import asynccontextmanager
import re
import structlog
import time
import httpx

from app.config import settings
from app.db.redis_client import redis_client
from app.routers import (
    auth,
    campaigns,
    ads,
    analytics,
    products,
    recommendations,
    crm,
    payments,
    pipeline,
    chat,
    images,
    twitter_analytics,
    ingestion,
    templates,
    workflow,
    gallery,
    boilerplates,
    assistant,
    twitter_seed,
)
from app.services.clerk_auth import get_current_user
from fastapi import Depends


logger = structlog.get_logger()

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("\n")
    print("  ╔══════════════════════════════════════╗")
    print("  ║   🚀  AdPulse Backend  v1.0.0        ║")
    print("  ║   ⚡  FastAPI + Supabase + Redis      ║")
    print(f"  ║   🌍  ENV: {settings.env:<27}║")
    print(f"  ║   🧪  Mock data: {'ON ' if settings.use_mock_data else 'OFF':<25}║")
    print("  ║   📖  Docs → http://localhost:8000/docs ║")
    print("  ╚══════════════════════════════════════╝")
    print()
    await redis_client.connect()
    logger.info("Redis connected ✅")
    yield
    await redis_client.disconnect()
    logger.info("AdPulse API shut down 👋")

app = FastAPI(
    title="AdPulse API",
    description="AI-powered marketing automation backend",
    version="1.0.0",
    docs_url="/docs" if settings.debug else None,
    redoc_url="/redoc" if settings.debug else None,
    lifespan=lifespan,
)

# ==========================================
# 1. TIMING MIDDLEWARE (INNER LAYER)
# ==========================================
@app.middleware("http")
async def add_timing_header(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration_ms = (time.perf_counter() - start) * 1000
    response.headers["X-Response-Time"] = f"{duration_ms:.2f}ms"
    return response

# ==========================================
# 2. EXCEPTION HANDLERS (MIDDLE LAYER)
# ==========================================
_ORIGIN_PATTERN = re.compile(r"https?://(localhost|127\.0\.0\.1)(:\d+)?$")

def _cors_origin(request: Request) -> str:
    origin = request.headers.get("origin", "")
    return origin if _ORIGIN_PATTERN.match(origin) else "http://localhost:5173"

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error("Unhandled exception", path=request.url.path, error=str(exc))
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
        headers={"Access-Control-Allow-Origin": _cors_origin(request), "Access-Control-Allow-Credentials": "true"},
    )

@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers={"Access-Control-Allow-Origin": _cors_origin(request), "Access-Control-Allow-Credentials": "true"},
    )

# ==========================================
# 3. CORS MIDDLEWARE (OUTERMOST LAYER)
# ==========================================
# Regex matches ANY localhost / 127.0.0.1 port (5173, 4173, 8080, etc.)
# so the dev server never has a preflight failure regardless of the port.
_ORIGIN_REGEX = r"https?://(localhost|127\.0\.0\.1|172\.\d+\.\d+\.\d+)(:\d+)?"
app.add_middleware(
    CORSMiddleware,
    allow_origins=[],                  # handled entirely by the regex below
    allow_origin_regex=_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Response-Time"],
)

# ==========================================
# 4. ROUTERS
# ==========================================
@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok", "env": settings.env}


@app.get("/api/v1/health/detailed", tags=["Health"])
async def health_detailed():
    mock = settings.use_mock_data
    services: dict = {}

    # Redis — skipped in mock mode (not connected)
    if mock:
        services["redis"] = "mocked"
    else:
        try:
            # pylint: disable=protected-access
            if redis_client._client is not None:
                await redis_client._client.ping()
                services["redis"] = "ok"
            else:
                services["redis"] = "down"
        except Exception:
            services["redis"] = "down"

    # Airflow — quick HTTP ping
    if mock:
        services["airflow"] = "mocked"
    else:
        try:
            async with httpx.AsyncClient(timeout=settings.airflow_health_timeout_seconds) as client:
                r = await client.get(f"{settings.airflow_base_url}/health")
                services["airflow"] = "ok" if r.status_code == 200 else "degraded"
        except Exception:
            services["airflow"] = "down"

    # Kafka
    services["kafka"] = "mocked" if mock else ("enabled" if settings.kafka_enabled else "disabled")

    # Celery shares the Redis broker
    services["celery"] = "mocked" if mock else services["redis"]

    return {
        "env": settings.env,
        "mock_mode": mock,
        "services": services,
    }

PREFIX = "/api/v1"
app.include_router(auth.router,            prefix=PREFIX)
app.include_router(campaigns.router,       prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(ads.router,             prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(analytics.router,       prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(products.router,        prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(recommendations.router, prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(crm.router,             prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(payments.router,        prefix=PREFIX)
app.include_router(pipeline.router,        prefix=PREFIX)   # public — infra status, not user data
app.include_router(chat.router,            prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(images.router,          prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(twitter_analytics.router, prefix=PREFIX)
app.include_router(ingestion.router,         prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(templates.router,         prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(workflow.router,          prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(gallery.router,           prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(boilerplates.router,     prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(assistant.router,         prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(twitter_seed.router,      prefix=PREFIX)   # remove after onboarding

# Mount local static files for image fallback
import os
if not os.path.exists('static/uploads'):
    os.makedirs('static/uploads', exist_ok=True)
from fastapi.staticfiles import StaticFiles
app.mount('/static', StaticFiles(directory='static'), name='static')
