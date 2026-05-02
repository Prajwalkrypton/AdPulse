from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import structlog
import time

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

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request timing middleware
@app.middleware("http")
async def add_timing_header(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    duration_ms = (time.perf_counter() - start) * 1000
    response.headers["X-Response-Time"] = f"{duration_ms:.2f}ms"
    return response


# Global exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error("Unhandled exception", path=request.url.path, error=str(exc))
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )


# Health check (no auth required)
@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok", "env": settings.env}


# Mount all routers under /api/v1
PREFIX = "/api/v1"
app.include_router(auth.router,            prefix=PREFIX)
app.include_router(campaigns.router,       prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(ads.router,             prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(analytics.router,       prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(products.router,        prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(recommendations.router, prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(crm.router,             prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(payments.router,        prefix=PREFIX, dependencies=[Depends(get_current_user)])
app.include_router(pipeline.router,        prefix=PREFIX, dependencies=[Depends(get_current_user)])
