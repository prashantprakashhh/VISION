# VISION service API (FastAPI)

Owns the two real-time, AI-heavy features of VISION. Everything else (auth, mocks, generation, the curriculum knowledge graph, learner model, coach) lives in the Next.js app.

| Area | What it does |
|---|---|
| **Persona tutors** | Grounded persona research (Gemini + Google Search), structured profile generation, portrait generation, and streaming NDJSON tutoring chat with per-session transcripts. |
| **Study rooms** | Rooms, membership, persisted messages, and HMAC-signed AI participant messages. |

## Stack
- FastAPI + async SQLAlchemy 2.0 (SQLite for dev, PostgreSQL in production)
- `google-genai` (Gemini) for persona research, profiles, portraits and chat
- Cloudinary for persona portraits (optional Stability fallback, DiceBear last resort)
- Alembic for production migrations
- Auth: short-lived HS256 bearer tokens minted by the Next.js server (shared `AUTH_SECRET`)

## Quick start

```bash
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # fill AUTH_SECRET, GEMINI_API_KEY, CLOUDINARY_*
uvicorn main:app --reload --port 8000
```

API docs (non-production): http://localhost:8000/docs · Tests: `python -m pytest -q`

For a fresh local SQLite database, create tables once:

```bash
python -c "import asyncio; from core.database import Base, get_engine; import models.models
async def go():
    e = get_engine()
    async with e.begin() as c: await c.run_sync(Base.metadata.create_all)
    await e.dispose()
asyncio.run(go())"
```

Production (PostgreSQL): `alembic upgrade head`.

## Environment

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | `sqlite+aiosqlite:///./quizprep_dev.db` or `postgresql+asyncpg://…` |
| `AUTH_SECRET` | Same secret as the Next.js app; verifies API tokens |
| `AI_MESSAGE_SIGNING_KEY` | Shared key for signed AI study-room messages |
| `GEMINI_API_KEY` | Google AI Studio |
| `STABILITY_API_KEY` | Optional portrait fallback |
| `CLOUDINARY_*` | Portrait storage |

## Endpoints

All require `Authorization: Bearer <vision_api_jwt>`; the Next.js API routes proxy to these.

| Method | Path | Description |
|---|---|---|
| POST | `/api/persona/create` | Create a famous or original persona tutor |
| GET | `/api/persona/list` | List personas with session activity |
| DELETE | `/api/persona/{id}` | Delete a persona and its sessions |
| GET | `/api/persona/{id}/sessions` | Session summaries |
| POST | `/api/persona/{id}/session` | Start a session (optional `topic`) |
| GET / DELETE | `/api/persona/{id}/session/{sid}` | Read or delete a session |
| POST | `/api/persona/{id}/chat` | Streamed reply (`application/x-ndjson`: `delta`, `done`, `error`) |
| GET / POST | `/api/study-rooms/` | List / create rooms |
| GET | `/api/study-rooms/{id}` | Room detail with members |
| POST | `/api/study-rooms/{id}/join` · `/leave` | Membership |
| GET / POST | `/api/study-rooms/{id}/messages` | Read / post messages |
| POST | `/api/study-rooms/{id}/ai-message` | Signed AI message (server-to-server) |
| GET | `/health` | Liveness |
