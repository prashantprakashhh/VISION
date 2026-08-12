from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


def _make_engine():
    from core.config import get_settings
    from sqlalchemy.pool import NullPool, AsyncAdaptedQueuePool
    settings = get_settings()
    is_sqlite = settings.DATABASE_URL.startswith("sqlite")
    kwargs: dict = {"echo": settings.DEBUG}
    if is_sqlite:
        # SQLite doesn't support connection pooling params
        kwargs["poolclass"] = NullPool
    else:
        kwargs.update(
            poolclass=AsyncAdaptedQueuePool,
            pool_size=10,
            max_overflow=20,
            pool_pre_ping=True,
            pool_recycle=300,
        )
    return create_async_engine(settings.DATABASE_URL, **kwargs)


def _make_session_factory():
    return async_sessionmaker(
        bind=_make_engine(),
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
        autocommit=False,
    )


# Lazy singletons — created on first use, not at import time
_engine = None
_session_factory = None


def get_engine():
    global _engine
    if _engine is None:
        _engine = _make_engine()
    return _engine


def get_session_factory():
    global _session_factory
    if _session_factory is None:
        _session_factory = async_sessionmaker(
            bind=get_engine(),
            class_=AsyncSession,
            expire_on_commit=False,
            autoflush=False,
            autocommit=False,
        )
    return _session_factory


async def get_db() -> AsyncSession:  # type: ignore[misc]
    factory = get_session_factory()
    async with factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()

