# QuizPrep Backend — FastAPI

Production-grade Python backend for QuizPrep. Replaces Next.js API routes.

## Stack
- **FastAPI** — async REST API, auto-generates `/docs` (Swagger) + `/redoc`
- **SQLAlchemy 2.0** (async) + **Neon PostgreSQL** + **pgvector** (RAG)
- **instructor** + **Gemini 3.5 Flash** — structured AI output, zero JSON parsing
- **Claude 3.5 Sonnet** — document-based MCQ generation
- **sentence-transformers** — local PDF embeddings (no API cost)
- **Google OAuth 2.0** — identity through the Next.js app with short-lived API tokens
- **Cloudinary** — PDF storage
- **Alembic** — DB migrations
- **Railway** — deployment (auto-deploys on `git push`)

## Quick Start

```bash
# 1. Python 3.12+ required
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 2. Copy and fill in env vars
cp .env.example .env
# Edit .env — fill in AUTH_SECRET, GEMINI_API_KEY at minimum
# For local dev, DATABASE_URL=sqlite+aiosqlite:///./quizprep_dev.db works out of the box

# 3. Create local SQLite tables (dev only)
python3.12 -c "
import asyncio, sys; sys.path.insert(0, '.')
from core.database import Base, get_engine
from models.models import *
async def go():
    e = get_engine()
    async with e.begin() as c: await c.run_sync(Base.metadata.create_all)
    await e.dispose()
asyncio.run(go())
"
# For production (Neon PostgreSQL): alembic upgrade head

# 4. Start dev server
uvicorn main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

## Environment Variables

See `.env.example` for all required vars.

| Variable | Where to get it |
|---|---|
| `DATABASE_URL` | Neon → your project → Connection string (use `postgresql+asyncpg://`) |
| `AUTH_SECRET` | Same random secret as the Next.js app; verifies short-lived API tokens |
| `AI_MESSAGE_SIGNING_KEY` | Shared random key for signed AI room messages |
| `GEMINI_API_KEY` | Google AI Studio |
| `ANTHROPIC_API_KEY` | Anthropic Console |
| `CLOUDINARY_*` | Cloudinary Dashboard |

## API Endpoints

All endpoints require an audience-restricted, short-lived `Authorization: Bearer <vision_api_jwt>` header issued server-side by the Next.js app.

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/sync-user` | Any | Upsert an authenticated Google user in the API database |
| POST | `/api/auth/set-role` | Any | Set role during onboarding |
| GET | `/api/mocks` | Teacher/Admin | List mocks |
| GET | `/api/mocks/{id}` | Any | Get mock with questions |
| PATCH | `/api/mocks/{id}` | Teacher/Admin | Update mock |
| DELETE | `/api/mocks/{id}` | Teacher/Admin | Delete mock |
| POST | `/api/generate/web` | Teacher/Admin | Generate MCQs via Gemini + Google Search |
| POST | `/api/generate/docs` | Teacher/Admin | Generate MCQs from uploaded PDFs (RAG) |
| GET | `/api/assignments` | Any | List assignments (role-filtered) |
| POST | `/api/assignments` | Teacher/Admin | Assign mock to students |
| POST | `/api/attempts` | Student | Start or submit an attempt |
| GET | `/api/attempts/{id}` | Student | Get attempt with results |
| GET | `/api/enrollments` | Teacher | List enrolled students |
| POST | `/api/enrollments` | Teacher | Enroll a student |
| DELETE | `/api/enrollments/{id}` | Teacher | Remove enrollment |
| GET | `/api/notifications` | Any | List notifications |
| PATCH | `/api/notifications` | Any | Mark read |
| POST | `/api/hints/{attempt_id}` | Student | Use a hint during exam |
| POST | `/api/upload` | Teacher/Admin | Upload PDF (auto-embeds for RAG) |
| GET | `/api/admin/users` | Admin | List all users |
| PATCH | `/api/admin/users` | Admin | Change user role |
| GET | `/api/admin/ai-updates` | Admin | List AI learning updates |
| PATCH | `/api/admin/ai-updates` | Admin | Accept/reject AI update |
| GET | `/health` | Public | Health check |
| GET | `/metrics` | Public | Prometheus metrics |

## Deploy to Railway

```bash
# From /backend directory
railway login
railway init
railway up
```

Set all `.env` variables in Railway Dashboard → Variables.

The `railway.toml` handles the rest: auto-builds with Nixpacks, starts with uvicorn.

## Frontend Integration

Frontend route handlers send short-lived API bearer tokens on backend requests. Browser code never receives this token.

```ts
// Next.js frontend example
const token = await getToken(); // server-side app auth helper
const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/mocks`, {
  headers: { Authorization: `Bearer ${token}` },
});
```
