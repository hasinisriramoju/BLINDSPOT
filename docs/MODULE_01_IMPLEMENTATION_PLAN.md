# Module 01 — Leadership Command Center & Platform Implementation Plan

**Owner**: Member 1 (`feature/platform`)  
**Status**: Implementation & Prompt 9C Guided Decision Mode Complete on `feature/platform` (React 19 + Vite + TypeScript + FastAPI + SQLite)  
**Stack Baseline Note**: The original Master Specification proposed Next.js + Supabase PostgreSQL + Vercel. Per team repository baseline, Member 1 retains **React 19 + Vite + TypeScript + Tailwind CSS v4 + Recharts + FastAPI + SQLAlchemy + SQLite** and preserves full compatibility with teammate branches.  
**Source of Truth**: `data/seed/*.json`, `docs/API_CONTRACTS.md`, `docs/DATA_SPECIFICATION.md`, `docs/DESIGN_SYSTEM.md`, `docs/TEAM_RESPONSIBILITIES.md`, `docs/BLINDSPOT_Master_Project_Specification.txt`

---

## 1. Current Repository Assessment

1. **Existing Working Infrastructure**:
   - **Backend** (`backend/app/`): FastAPI app (`main.py`), SQLAlchemy + SQLite (`database.py`, `PRAGMA foreign_keys=ON`), `Department` model (`models/department.py`), `seed.py` (seeds `D001`–`D012` from `data/seed/university.json`), and working endpoints `GET /api/health`, `GET /api/departments`, `GET /api/baseline`.
   - **Frontend** (`frontend/src/`): React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (`index.css`), React Router v7 (`App.tsx`), `AppLayout.tsx`, `Sidebar.tsx`, shared UI primitives (`components/ui/{Badge,Button,Card,PageHeader}.tsx`), `ModulePlaceholder.tsx`, Axios client (`services/api.ts`), and `/api` proxy (`vite.config.ts`).
2. **Missing Infrastructure**:
   - `GET /api/dashboard` endpoint and `backend/app/modules/dashboard/` implementation (currently only `__init__.py`).
   - `Referral` model and seeding of `data/seed/referrals.json` in `seed.py`.
   - Toggleable leadership authentication & access control (`backend/app/core/auth.py` + login UI).
   - Responsive mobile navigation drawer in `Sidebar.tsx` / `AppLayout.tsx`.
   - `DashboardSummary` TypeScript contract in `types/index.ts` and typed API helpers in `services/api.ts`.
   - Full `DashboardPage.tsx` implementation (currently renders `ModulePlaceholder`).
   - Automated backend tests in `backend/tests/` (currently only `.gitkeep`).
3. **Existing Routes**:
   - Frontend (`App.tsx`): `/`, `/listening`, `/demand`, `/human-effort`, `/simulator`, `/ticketing`, `/recovery` (with `*` redirecting to `/`).
   - Backend (`main.py`): `GET /api/health`, `GET /api/departments`, `GET /api/baseline`.
4. **Existing Database Schema**:
   - Only `departments` (`id: str PK`, `name: str`) is defined and seeded in `backend/blindspot.db`.
5. **Existing Synthetic Seed Data (`data/seed/`)**:
   - Deterministic dataset (`seed=78` via `scripts/generate_blindspot.py`): `university.json`, `referrals.json` (500 previous + 700 current for `D001`), `booking_records.json` (420 booked, 240 abandoned, 40 pending; median wait 21d), `student_feedback.json` (180 reports), `survey_aggregates.json` (12 depts; `D001` 72/400 = 18%, `D009` 10/200 = 5%), `staff_workload.json`, `service_capacity.json` (`D001`: 100 slots/wk, 50 productive hrs, 40 admin hrs, 300 backlog, 30-min slots), `evidence_inputs.json` (`E001`–`E005` incl. duplicate `E003` & conflict `E004`), `intervention_options.json`, `academic_events.json`, and `fixtures/workflow_scenarios.json` (isolated test fixtures).
6. **Shared Interfaces (`frontend/src/types/index.ts` & `docs/API_CONTRACTS.md`)**:
   - Existing interfaces: `Department`, `Confidence`, `DemandFinding`, `Capacity`, `Simulation`, `Intervention`, `TaskStatus`, `Task`, `Recovery`.
   - `GET /api/dashboard` is declared in `API_CONTRACTS.md` without a locked payload schema yet.
7. **Authentication Implementation**:
   - None implemented yet.
8. **Current Design System**:
   - `DESIGN_SYSTEM.md` & `index.css` define `#142D3B` (primary), `#168575` (accent), `#F5F7FA` (background), `#FFFFFF` (surface), `#172B3A` (foreground), `#64748B` (muted), `#E2E8F0` (border), `#15803D` (success), `#B45309` (warning), `#B91C1C` (danger), Inter font, and `rounded-xl` cards.
9. **Existing Module 01 Work**:
   - `DashboardPage.tsx` is a `ModulePlaceholder`; `health`, `departments`, and `baseline` endpoints are live in `main.py`.
10. **Existing Work from Other Members**:
    - `backend/app/modules/{demand,evidence,human_effort,recovery,simulator,ticketing}/` contain only `__init__.py`.
    - `frontend/src/modules/{listening,demand,human-effort,simulator,ticketing,recovery}/` contain only `ModulePlaceholder` pages.
11. **Reported Specification Conflicts**:
    - **Tech Stack**: Master Spec lists Next.js + Supabase + Vercel; **repo standard is React + Vite + FastAPI + SQLite** (retained per user instruction).
    - **Illustrative Numbers vs. Shared Seed**: Master Spec uses `60` slots/wk (`45-min`), `150` backlog, `40` unmet outside queue, `15` recoverable hrs (`+20` slots). **Shared seed (`data/seed/`)** uses `100` slots/wk (`30-min`, `50` productive hrs), `300` backlog, `240` abandoned + `180` feedback, `20` recoverable admin hrs (`+40` slots). Shared seed is the source of truth.
    - **Route & Endpoint Names**: Master Spec uses `/dashboard`, `/feedback`, `/api/findings`, etc.; **repo uses `/`, `/listening`, `/api/demand/findings`, etc.** Existing repo routes/contracts are retained.
12. **Security & Integration Risks**:
    - No auth gating on leadership endpoints yet; adding strict auth prematurely could block Members 2–4's local testing (mitigated via toggleable demo auth).
    - Sibling module DB tables do not exist yet; `GET /api/dashboard` must read live DB tables when present and cleanly aggregate shared `data/seed/*.json` inputs (never `fixtures/`) without duplicating sibling business logic.
13. **File Ownership**:
    - See Section 8 below.

---

## 2. Complete Module 01 Feature Inventory

- **Backend**:
  - `Referral` SQLAlchemy model + idempotent seeding of `referrals.json` in `seed.py`.
  - `GET /api/dashboard` aggregation endpoint (with `?department_id` and `?start_date`/`?end_date` filters).
  - Toggleable demo leadership authentication (`POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `AUTH_REQUIRED` config flag).
  - Central router registration in `main.py` + CORS configuration.
- **Frontend**:
  - Grouped, mobile-responsive `Sidebar` & `AppLayout` (Overview / Intelligence / Decisions & Actions + governance/demo badges).
  - Official Crisis KPI Strip (`+40%` referrals, `12` departments, `21 days` wait) & Operational/Blind-Spot KPI Strip (`300` backlog, `240` abandoned, `100/wk` capacity, `Unknown` silent demand, `180` anonymous reports).
  - Weekly Demand vs. Capacity Recharts visualization (4 complete weeks `Nov 10`–`Dec 7`, explicit note for 2 unrecorded tail days `Dec 8–9`).
  - 12-Department Capacity, Wait & Survey Coverage comparison table/chart (with low-sample warning on `D009`).
  - Priority Findings & Bottleneck Alerts with evidence status/confidence badges and deep-links to `/demand`, `/human-effort`, `/simulator`.
  - Active Interventions & Recovery Summary panel (live DB state or explicit empty/pending state).
  - Required UI states: `loading`, `empty`, `error`, `insufficient_evidence`, `populated`.

---

## 3. Proposed Architecture

- **Backend (`backend/app/modules/dashboard/`)**:
  - `schemas.py`: Pydantic response models for `DashboardResponse`.
  - `service.py`: Deterministic aggregation from `Department` + `Referral` tables, live sibling tables (if present), and read-only shared `data/seed/*.json` inputs (excluding `fixtures/`), with division-by-zero and missing-data guards.
  - `router.py`: `GET /api/dashboard` route.
- **Auth (`backend/app/core/auth.py`)**:
  - Lightweight token/session dependency, toggleable via `AUTH_REQUIRED` env var (default `false` for frictionless local sibling dev, `true` when demoing/deploying auth).
- **Frontend (`frontend/src/modules/dashboard/`)**:
  - `DashboardPage.tsx` + focused presentational components (`KpiStrip`, `DemandCapacityChart`, `DepartmentSummaryTable`, `PriorityFindingsList`, `ActiveInterventionsPanel`).

---

## 4. Implementation Phases

1. **Phase A — Backend Platform & Data**: Add `Referral` model, update `seed.py`, add `core/auth.py`, implement `modules/dashboard/{schemas,service,router}.py`, register router + CORS in `main.py`.
2. **Phase B — Frontend Shell & Types**: Update `types/index.ts` (`DashboardSummary`), `services/api.ts`, responsive `Sidebar.tsx` & `AppLayout.tsx`, and optional demo login modal.
3. **Phase C — Command Center UI**: Build `DashboardPage.tsx` and subcomponents with Recharts, all 5 UI states, and module deep-links.
4. **Phase D — Verification**: Write `backend/tests/test_platform_dashboard.py`, run `pytest`, `npm run lint`, and `npm run build`.

---

## 5. Dependencies & Integration Boundaries

- **Depends on**: `data/seed/*.json` (read-only), `backend/app/database.py`, `frontend/src/components/ui/`.
- **Provides to Sibling Modules**: Shared `AppLayout`, `Sidebar`, `ui/` primitives, `api.ts`, `types/index.ts`, `main.py` router registration, `database.py`, `departments` & `referrals` tables.
- **Boundary**: Member 1 never modifies `app/modules/{evidence,demand,human_effort,simulator,ticketing,recovery}/` or `frontend/src/modules/{listening,demand,human-effort,simulator,ticketing,recovery}/`.

---

## 6. Risks & Mitigations

- **Sibling tables absent during parallel dev**: `dashboard/service.py` checks table existence/row counts safely and falls back to read-only `data/seed/*.json` aggregation (never `fixtures/`) with clear governance labels.
- **Auth blocking sibling testing**: `AUTH_REQUIRED` toggle keeps local sibling endpoints unblocked while enabling full leadership login demo.
- **Metric drift**: All numbers derive from `data/seed/` and DB queries; zero hardcoded KPIs in JSX.

---

## 7. Acceptance Criteria

- `GET /api/health`, `GET /api/departments`, `GET /api/baseline`, and `GET /api/dashboard` return accurate, schema-valid JSON matching `data/seed/`.
- `unknown_demand` is `null` in API and rendered as `Unknown` in UI.
- Survey counts are never summed with operational queue/referral counts.
- All 5 UI states (`loading`, `empty`, `error`, `insufficient_evidence`, `populated`) work cleanly.
- `npm run lint` and `npm run build` pass with zero errors; backend tests pass.

---

## 8. File Ownership (`feature/platform`)

- **Owned**: `backend/app/main.py`, `backend/app/database.py`, `backend/app/seed.py`, `backend/app/core/`, `backend/app/models/{__init__,department,referral}.py`, `backend/app/modules/dashboard/`, `backend/tests/`, `frontend/src/App.tsx`, `frontend/src/index.css`, `frontend/src/layouts/`, `frontend/src/components/`, `frontend/src/services/`, `frontend/src/types/`, `frontend/src/modules/dashboard/`.
- **Not Owned**: All other `backend/app/modules/*` and `frontend/src/modules/*` directories, `data/seed/*`.
