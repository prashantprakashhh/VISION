# VISION

**A curriculum knowledge graph that drives exam preparation.** VISION models every syllabus it supports (CBSE Class 1–12, ICSE Class 1–10, ISC Class 11–12, and the major competitive exams) as a typed, validated graph of topics and prerequisites. Practice, mocks, coaching, and analytics all read from and write back to that graph, so a weak score is traced to the prerequisite that actually caused it.

## What it does

| | |
|---|---|
| **Curriculum graph** | 1,230 topics · 2,512 prerequisite edges · 541 cross-board alignments, derived from one source of truth and checked by SHACL-style shapes (`npm run kg:validate`). Exportable as Turtle or JSON-LD with PROV-O provenance (`/api/graph/export`). Ontology in `public/ontology/`. |
| **Graph explorer** | Interactive prerequisite and dependent paths per topic, with learner mastery overlaid. |
| **Mock generation** | Board → class → subject → chapter selection for school exams, exam → section for competitive ones. Questions are generated against syllabus nodes and grounded with retrieval. |
| **Practice & mocks** | Timed exams with autosave, a question palette, flagging, and keyboard shortcuts. Every response updates topic mastery. |
| **Coach** | Evidence-aware Socratic coaching that walks back along prerequisite edges instead of handing out answers. |
| **Persona tutors** | Research-grounded famous or original tutors with portraits, streamed answers, and per-topic sessions. |
| **Study rooms** | Shared rooms with persistent messages and an AI participant. |
| **Teachers & admins** | Publish and assign mocks, follow cohort outcomes, and audit AI runs and quality evaluations. |

## Technology

| Area | Stack |
|---|---|
| Web | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS |
| Auth | Google OAuth 2.0 via Auth.js; short-lived audience-bound JWTs for the API |
| Web data | Prisma 7 on SQLite/libSQL |
| Knowledge graph | Typed TS curriculum model → derived graph → shape validation → RDF (Turtle / JSON-LD), SKOS + PROV-O |
| AI | Google Gemini (structured output, grounding, streaming), graph-aware retrieval |
| Service API | FastAPI + async SQLAlchemy: persona tutors and study rooms |
| Media | Cloudinary |

## Architecture

```mermaid
flowchart LR
    U[Student / Teacher / Admin] --> W[Next.js app]
    W --> O[Google OAuth]
    W --> KG[Curriculum graph<br/>validated · RDF export]
    W --> P[(Prisma · SQLite/libSQL)]
    W --> G[Gemini]
    W -->|short-lived JWT| A[FastAPI: personas + rooms]
    A --> D[(SQLite dev / PostgreSQL prod)]
    A --> G
    A --> C[Cloudinary]
```

## Repository layout

```text
app/            Routes, dashboards, and API route handlers
components/     UI and feature components
lib/curriculum/ Boards, syllabi, graph derivation, validation, RDF serialisation
lib/            Auth, AI, retrieval, learner model, domain utilities
backend/        FastAPI service (personas, study rooms)
prisma/         Schema, migrations, seed
scripts/        KG validation, AI architecture tests and evaluation, backfills, secret scan
public/         Ontology files, PWA assets
```

## Prerequisites

- Node.js 20 or newer
- npm
- Python 3.12
- A Google Cloud OAuth web client
- A Gemini API key for AI features
- Optional: Cloudinary, PostgreSQL/Neon and Sentry credentials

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

- `.env.local.example`: Next.js, OAuth, AI, storage and retrieval settings
- `backend/.env.example`: FastAPI, database, AI, storage and observability settings

Real environment files are excluded by `.gitignore`. Never commit `.env`, `.env.local`, `backend/.env`, credentials, private keys, local databases, or generated build directories.

## Useful commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production web application |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Run TypeScript validation |
| `cd backend && python -m pytest -q` | Run API tests |
| `npm run check` | Lint, type-check, KG validation, AI tests and evaluation |
| `npm run kg:validate` | Derive the curriculum graph and run the shapes (`--verbose` lists unclassified topics) |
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
- `public/ontology/vision.ttl`, `vision-shapes.ttl` — ontology and shapes
- `backend/README.md` — FastAPI endpoints, environment, and deployment details

## Deployment notes

- Build the web app with `npm run build` and configure all production environment variables in the hosting provider.
- Set the production Google OAuth origin and callback URL to the deployed domain.
- Deploy `backend/` separately. `backend/railway.toml` starts Uvicorn using Railway's assigned port.
- Use PostgreSQL/Neon and Alembic migrations for production backend data.
- Keep `AUTH_SECRET` synchronized between the web and API deployments. If `AI_MESSAGE_SIGNING_KEY` is configured, keep that value synchronized as well.
- Never expose server-only values through variables prefixed with `NEXT_PUBLIC_`.
