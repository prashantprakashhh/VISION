from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache
from pathlib import Path

_ENV_FILE = Path(__file__).parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=str(_ENV_FILE), env_file_encoding="utf-8", extra="ignore")

    # App
    APP_NAME: str = "VISION API"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = False

    # Database — Neon PostgreSQL
    DATABASE_URL: str  # postgresql+asyncpg://user:pass@host/db

    # Auth — Google OAuth is completed by the Next.js app. The frontend issues
    # short-lived HS256 bearer tokens to this API using the shared auth secret.
    AUTH_SECRET: str
    AUTH_TOKEN_ISSUER: str = "vision-web"
    AUTH_TOKEN_AUDIENCE: str = "vision-api"
    AI_MESSAGE_SIGNING_KEY: str = ""

    # AI
    GEMINI_API_KEY: str
    GEMINI_IMAGE_MODEL: str = "gemini-3.1-flash-image"
    ANTHROPIC_API_KEY: str = ""
    STABILITY_API_KEY: str = ""  # Optional persona-image fallback

    # Cloudinary
    CLOUDINARY_CLOUD_NAME: str
    CLOUDINARY_API_KEY: str
    CLOUDINARY_API_SECRET: str

    # Redis (optional — for rate limiting & celery)
    REDIS_URL: str = "redis://localhost:6379"

    # Sentry (optional)
    SENTRY_DSN: str = ""

    # CORS — frontend URLs
    CORS_ORIGINS: list[str] = [
        "http://localhost:3000",
        "https://vision.vercel.app",
    ]

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
