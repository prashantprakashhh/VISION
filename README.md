# VISION — AI-Powered Exam Preparation

VISION is a full-stack learning platform for competitive-exam preparation. It combines adaptive practice, AI-assisted question generation, evidence-aware coaching, mock exams, teacher workflows, gamified achievements, collaborative study channels, and role-based administration in one workspace.

> The repository contains a Next.js web application and a FastAPI service. Google OAuth 2.0 provides identity, while short-lived server-issued tokens protect communication with the Python API.

## Highlights

### For students

- Adaptive dashboards, readiness signals, scorecards, and learning analytics
- Timed mock exams with autosave, hints, explanations, and detailed results
- Evidence-aware Socratic coaching and configurable AI tutor personas
- Focus sessions, achievements, points, streaks, and learning games
- Discord-inspired study servers with channels, persistent messages, member presence, reactions, search, AI tutor commands, and private/public rooms

### For teachers

- Generate exam-style question sets from web research or uploaded documents
- Create, edit, publish, and assign mock exams
- Enroll learners and monitor assignment outcomes
- Review student performance and teaching signals

### For administrators

- Role and user management
- Mock and platform oversight
- AI-run observability, quality evaluation, and update review
- Operational analytics and health monitoring

## Technology

| Area | Stack |
|---|---|
| Web | Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui |
| Authentication | Google OAuth 2.0, Auth.js, HTTP-only JWT sessions |
| Web data | Prisma 7 with SQLite/libSQL locally |
| API | FastAPI, Pydantic, SQLAlchemy 2 async |
| Production data | PostgreSQL/Neon, pgvector, Alembic |
| AI | Google Gemini, Anthropic Claude, sentence-transformers |
| Files | Cloudinary |
| Observability | Prometheus instrumentation, structured logging, optional Sentry |
| Deployment | Next.js-compatible hosting for the web app; Railway configuration for FastAPI |

## Architecture

```mermaid
flowchart LR
    U[Student / Teacher / Admin] --> W[Next.js web app]
    W --> O[Google OAuth 2.0]
    W --> P[(Prisma / SQLite or libSQL)]
    W -->|Short-lived audience-restricted JWT| A[FastAPI service]
    A --> D[(SQLite local / PostgreSQL production)]
    A --> V[(pgvector index)]
    W --> G[Gemini / Claude]
    A --> G
    W --> C[Cloudinary]
    A --> C
```

Browser clients authenticate with Google through the Next.js application. Backend bearer tokens are minted only on the server, expire quickly, and are restricted by issuer and audience. The browser never receives backend service credentials.

## Repository layout

```text
app/          Next.js routes, dashboards, and route handlers
backend/      FastAPI application, models, schemas, routers, and services
components/   Shared React UI and feature components
lib/          Authentication, authorization, AI, RAG, and domain utilities
prisma/       Prisma schema, migrations, and seed script
scripts/      Backfills, AI evaluation, architecture tests, and secret scanning
docs/         Architecture and product documentation
infra/        Infrastructure helpers, including pgvector setup
public/       Static assets, PWA service worker, and offline resources
```

## Prerequisites

- Node.js 20 or newer
- npm
- Python 3.12
- A Google Cloud OAuth web client
- A Gemini API key for AI features
- Optional: Anthropic, Cloudinary, PostgreSQL/Neon, pgvector, Redis, and Sentry credentials

## Local setup

### 1. Install the web application

```bash
npm install
cp .env.local.example .env.local
npx prisma generate
npx prisma db push
```

Fill in `.env.local` with local credentials. At minimum, configure:

```env
GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
GEMINI_API_KEY=your_gemini_api_key
AUTH_SECRET=replace_with_a_long_random_secret
NEXTAUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
BACKEND_URL=http://localhost:8000
```

Generate a strong application secret with:

```bash
openssl rand -hex 48
```

### 2. Configure Google OAuth

In Google Cloud Console, create an OAuth 2.0 **Web application** client and configure:

- Authorized JavaScript origin: `http://localhost:3000`
- Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`

If the consent screen is in testing mode, add the Google accounts that may sign in as test users.

### 3. Install the FastAPI service

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

For local development, use SQLite in `backend/.env`:

```env
DATABASE_URL=sqlite+aiosqlite:///./quizprep_dev.db
AUTH_SECRET=the_exact_same_value_used_by_the_web_app
AUTH_TOKEN_ISSUER=vision-web
AUTH_TOKEN_AUDIENCE=vision-api
GEMINI_API_KEY=your_gemini_api_key
```

Create local API tables:

```bash
python - <<'PY'
import asyncio
from core.database import Base, get_engine
from models.models import *

async def go():
    engine = get_engine()
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    await engine.dispose()

asyncio.run(go())
PY
```

For production PostgreSQL, use the asyncpg URL described in `backend/.env.example` and run:

```bash
alembic upgrade head
```

### 4. Run both services

Start FastAPI from `backend/`:

```bash
uvicorn main:app --reload --port 8000
```

Start Next.js from the repository root in another terminal:

```bash
npm run dev
```

Open:

- Web application: http://localhost:3000
- API health: http://localhost:8000/health
- Swagger documentation: http://localhost:8000/docs

## Environment files

Use the committed templates as the source of truth:

- `.env.local.example` — Next.js, OAuth, AI, storage, and retrieval configuration
- `backend/.env.example` — FastAPI, database, AI, storage, and observability configuration

Real environment files are excluded by `.gitignore`. Never commit `.env`, `.env.local`, `backend/.env`, credentials, private keys, local databases, or generated build directories.

## Useful commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production web application |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Run TypeScript validation |
| `npm run security:secrets` | Scan every Git-eligible file for secrets |
| `npm run ai:test` | Run AI architecture checks |
| `npm run ai:evaluate` | Run AI quality evaluation |
| `npm run db:migrate` | Create/apply a Prisma development migration |
| `npm run db:studio` | Open Prisma Studio |
| `npm run seed:admin` | Promote/configure the seeded administrator |
| `npm run semantic:backfill` | Backfill semantic metadata |
| `npm run vector:backfill` | Backfill the vector index |
| `npm run achievements:backfill` | Backfill achievement accounts and transactions |

## Security

The project includes several layers of protection:

- Google OAuth rather than locally stored passwords
- HTTP-only, secure production cookies with SameSite protection
- Page, API, role, ownership, and membership authorization checks
- Short-lived backend JWTs with issuer and audience validation
- Signed AI room messages
- Rate limits on AI and generation endpoints
- Input, evidence, and SVG sanitization
- Content Security Policy and restrictive browser security headers
- Secret scanning before commit or push

Run this before every push:

```bash
npm run security:secrets
```

If a credential is ever printed publicly or committed, revoke and rotate it at the provider immediately; removing it from the latest commit is not sufficient.

## Data and AI documentation

- `docs/semantic-rag.md` — semantic retrieval and graph-enhanced RAG
- `docs/achievement-points.md` — achievement and points model
- `backend/README.md` — FastAPI endpoints, environment, and deployment details

## Deployment notes

- Build the web app with `npm run build` and configure all production environment variables in the hosting provider.
- Set the production Google OAuth origin and callback URL to the deployed domain.
- Deploy `backend/` separately. `backend/railway.toml` starts Uvicorn using Railway's assigned port.
- Use PostgreSQL/Neon and Alembic migrations for production backend data.
- Keep `AUTH_SECRET` synchronized between the web and API deployments. If `AI_MESSAGE_SIGNING_KEY` is configured, keep that value synchronized as well.
- Never expose server-only values through variables prefixed with `NEXT_PUBLIC_`.

## Project status

VISION is under active development. APIs, database migrations, AI models, and deployment settings should be reviewed before a production release.
