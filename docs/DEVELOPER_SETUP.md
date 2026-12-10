# BLINDSPOT Developer Setup Guide

## Prerequisites

- Git
- Python 3.10+
- Node.js 20+ and npm (matching `frontend/package-lock.json`)

## 1. Environment Configuration

Copy `.env.example` to `.env` if you need custom overrides (optional for local development):

```bash
cp .env.example .env
```

Default local settings:
- `AUTH_REQUIRED=false` — Allows Members 2–4 to test endpoints and routes immediately without blocking on login tokens. Set `AUTH_REQUIRED=true` to test strict leadership auth gating.
- `ALLOW_DEMO_LOGIN=true` — Enables demo director sign-in on `/login` without exposing credentials in frontend bundles.
- `VITE_API_URL=/api` — Proxies `/api/*` to `http://127.0.0.1:8000` via `frontend/vite.config.ts`.

## 2. Backend Setup (FastAPI + SQLite)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate   # Windows: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m app.seed
uvicorn app.main:app --reload --port 8000
```

Verify backend health and tests:
- Health: `http://localhost:8000/api/health`
- Swagger docs: `http://localhost:8000/docs`
- Platform unit tests (from repo root):
  ```bash
  ./backend/.venv/bin/python -m unittest discover -s backend/tests -v
  ```

## 3. Frontend Setup (React 19 + TypeScript + Vite)

```bash
cd frontend
npm ci
npm run dev
```

Verify frontend quality checks:
```bash
cd frontend
npm run lint
npm run build
```

## 4. Regenerating Shared Synthetic Data (Do Not Edit Manually)

```bash
python3 scripts/generate_blindspot.py
```

## 5. Database Migrations & Adding Your Module Router

1. Member 1 SQL migrations live in `backend/migrations/` (`001_initial_departments.sql`, `002_platform_universities_and_referrals.sql`). Run `python -m app.seed` inside `backend/` to apply idempotent schema creation and seed `universities`, `departments`, and `referrals` without resetting existing data.
2. Implement your module's SQLAlchemy models in `backend/app/modules/<your_module>/models.py` using `Base` from `app.database`.
3. Implement your FastAPI `APIRouter` in `backend/app/modules/<your_module>/router.py` under `/api`.
4. Coordinate model imports (`app/models/__init__.py`) and router registration (`app/main.py`) with Member 1.

See [DATABASE.md](DATABASE.md) for the full 19-table schema and [SYNTHETIC_DATA.md](SYNTHETIC_DATA.md) for canonical seed metrics and negative-case fixtures.
