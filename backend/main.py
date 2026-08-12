"""
VISION FastAPI application entry point.
"""
from __future__ import annotations

import sentry_sdk
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from prometheus_fastapi_instrumentator import Instrumentator
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

from core.config import get_settings
from core.logging import setup_logging, logger
from routers import ai_updates, assignments, attempts, enrollments, generate, hints, mocks, notifications, personas, study_rooms, upload, users

settings = get_settings()

# ─── Logging ─────────────────────────────────────────────────────────────────
setup_logging(debug=settings.DEBUG)

# ─── Sentry ──────────────────────────────────────────────────────────────────
if settings.SENTRY_DSN and settings.is_production:
    sentry_sdk.init(
        dsn=settings.SENTRY_DSN,
        traces_sample_rate=0.2,
        environment=settings.ENVIRONMENT,
    )

# ─── Rate limiter ─────────────────────────────────────────────────────────────
limiter = Limiter(key_func=get_remote_address, default_limits=["200/minute"])

# ─── App ──────────────────────────────────────────────────────────────────────
app = FastAPI(
    title       = settings.APP_NAME,
    version     = settings.APP_VERSION,
    description = "VISION Backend API — AI-powered competitive exam preparation",
    docs_url    = "/docs"  if not settings.is_production else None,
    redoc_url   = "/redoc" if not settings.is_production else None,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)  # type: ignore[arg-type]

# ─── CORS ────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins     = settings.CORS_ORIGINS,
    allow_credentials = True,
    allow_methods     = ["*"],
    allow_headers     = ["*"],
)

# ─── Prometheus metrics ───────────────────────────────────────────────────────
Instrumentator().instrument(app).expose(app, endpoint="/metrics", include_in_schema=False)

# ─── Routers ─────────────────────────────────────────────────────────────────
app.include_router(users.router)
app.include_router(mocks.router)
app.include_router(generate.router)
app.include_router(assignments.router)
app.include_router(attempts.router)
app.include_router(enrollments.router)
app.include_router(notifications.router)
app.include_router(hints.router)
app.include_router(upload.router)
app.include_router(ai_updates.router)
app.include_router(personas.router)
app.include_router(study_rooms.router)

# ─── Health check ─────────────────────────────────────────────────────────────
@app.get("/health", include_in_schema=False)
async def health():
    return {"status": "ok", "version": settings.APP_VERSION}


# ─── Global error handler ────────────────────────────────────────────────────
@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.error("Unhandled exception for %s", str(request.url), exc_info=exc)
    return JSONResponse(
        status_code=500,
        content={"error": "Internal server error. Please try again."},
    )
