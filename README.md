# BLINDSPOT

**See beyond the visible.**

An institutional wellbeing intelligence and decision-support platform helping university leadership uncover overlooked student support needs, diagnose cross-departmental friction, evaluate capacity-aware interventions, and verify whether approved actions genuinely improve access.

- **Event**: ServiceNow Virtual Co-Innovation Day 2026 — Team 78
- **Track**: Track 05 — Wellbeing Intelligence Dashboard (*Surface patterns so leaders can act earlier*)
- **Primary User**: Director of Student Wellbeing
- **Status**: Complete 7-module integrated submission (`integration/final`) — synthetic demonstration data

---

## 1. The Challenge & Institutional Need

Universities face growing student mental-health demand across siloed campus offices without unified operational visibility. BLINDSPOT directly addresses the three core institutional problems:

| Official Challenge Anchor | Institutional Reality Addressed |
|---|---|
| **+40% rise in mental-health referrals** | `Counselling Services (D001)` grows from `500` referrals (previous 30d) to `700` (current 30d) in the canonical dataset, widening gaps beyond active queues. |
| **Support fragmented across 12 departments** | Students bounce across `D001`–`D012`, creating duplicate handoffs, administrative load, and conflicting signal counts. |
| **21-day typical first-appointment wait** | Median completed first-appointment wait sits at `21` days against `100` weekly first-appointment slots (`50` productive clinical hrs/wk at `30-min` appointments) and `300` active backlog requests. |

---

## 2. Core Innovations & Safeguarding Principles

BLINDSPOT converts fragmented signals into governed institutional decisions rather than unverified counts:

- **Shared Evidence Validation Layer**: Cross-checks operational booking logs, referrals, workload records, and survey aggregates (`seed=78`), deduplicating overlapping sources (`E001`/`E003`), flagging statistical conflicts (`E004`) rather than averaging them away, and hiding groups smaller than `<10`.
- **Invisible Demand Classification (`TSC`, `UDR`, `UDM`)**: Quantifies **True Service Coverage**, **Unreported Demand Rate**, and **Unmet Demand Metric**, while strictly preserving silent/unobserved demand as `Unknown` (`null`, never `0`) and never summing overlapping feedback/abandoned attempts as unique students.
- **Human Effort Intelligence (`HEI`)**: Measures inter-departmental handoff friction and administrative hours (`40 hrs/wk`, `20 hrs/wk` potentially recoverable in `D001`) separately from clinical capacity.
- **Capacity-Aware Intervention Simulator**: Models four scenarios (`redistribute_workload`, `streamline_intake`, `hire_additional_staff`, `targeted_student_outreach`) across `do_nothing`, `increase_capacity_only`, `recover_demand_only`, and `combined`, demonstrating that recovering hidden demand without relieving staff capacity worsens waiting times.
- **Operational Verification & Human Approval**: Enforces a server-side operational verification gate (rejecting over-budget or uncosted scenarios) and explicit human sign-off before dispatching tickets via ServiceNow REST or labelled `MOCK_SERVICENOW` fallback.
- **Outcome Validation (`Task != Resolution`)**: Newly approved interventions remain `Pending Measurement` until a post-implementation observation window finishes and actual wait/abandonment metrics confirm improvement, stagnation, worsening, or reassessment need.
- **Responsible Intelligence**: Population-level operational intelligence only — zero individual student profiling, zero clinical diagnosis, and an authentication-free `/feedback` route isolated from institutional records.

---

## 3. Architecture: Seven Frozen Modules & Decision Mode

BLINDSPOT preserves exactly seven modules supported by the shared Evidence Validation infrastructure and a six-stage guided Decision Mode (`Today → Explore → Actions → Impact`, with all modules accessible via **All Tools**):

| # | Module | Route(s) | Responsibility |
|---|---|---|---|
| **01** | **Leadership Command Center** | `/`, `/dashboard` | Executive overview anchored on `+40%`, `12` departments, `21-day` wait; interactive Demand, Service Coordination, and Access lenses; Demand Iceberg; Guided Attention CTA. |
| **02** | **Anonymous Listening Engine** | `/feedback` *(public)*, `/listening` *(leadership)* | Non-authenticated student barrier reporting with PII rejection and crisis disclaimer; leadership aggregation with `<10` cohort protection. |
| **03** | **Invisible Demand Intelligence** | `/demand`, `/intelligence/demand` | Computes `TSC`, `UDR`, `UDM`, reconciles confirmed abandoned demand (`240`) vs. possible/unknown gaps, and displays evidence conflicts/deduplication. |
| **04** | **Human Effort Intelligence** | `/human-effort`, `/intelligence/barriers` | Computes departmental **Human Effort Index (`HEI`)**, duplicate task breakdown, referral handoff friction, and recoverable admin hours. |
| **05** | **Capacity-Aware Intervention Simulator** | `/simulator`, `/interventions/simulator` | Compares 4 interventions, projects weekly capacity & wait backlog curves, validates stale inputs, enforces budget checks, and persists verified simulations. |
| **06** | **Reverse Ticketing Engine** | `/ticketing`, `/actions` | Converts operationally verified simulations into human-approved institutional tasks with duplicate-approval protection and `MOCK_SERVICENOW` / ServiceNow REST dispatch. |
| **07** | **Demand Recovery Engine** | `/recovery`, `/impact` | Separates live `Pending Measurement` interventions (`O005+`) from historical scenarios (`CASE01`–`CASE04`), enforces post-implementation dates, and supports reassessment. |
| **—** | **Governance View** | `/governance` | Displays evidence-tier safeguards, synthetic dataset boundaries, and small-group privacy protections. |

### Complete Guided Decision Journey

Decision Mode (`?view=decision`) connects all modules through six traceable stages grouped around three leadership questions, preserving `finding_id`, `department_id`, `evidence_ids`, `simulation_id`, `intervention_id`, `task_id`, `outcome_id`, and reporting dates:

1. **What is happening?** — `1. Discover` *(Command Center finding)* → `2. Validate` *(Anonymous Listening, Invisible Demand & Evidence Validation)*
2. **Why is this happening?** — `3. Understand` *(Department handoffs & Human Effort workload)*
3. **What can we do about it?** — `4. Simulate` *(Capacity modeling & operational verification)* → `5. Approve` *(Human sign-off & institutional ticket)* → `6. Verify` *(Before/after access outcome tracking)*

---

## 4. Technology Stack

- **Frontend**: React 19, TypeScript 7 (`strict`), Vite 8, Tailwind CSS v4, React Router v7, Recharts 3, Lucide React, Axios, `oxlint`
- **Backend**: Python 3.10+, FastAPI, SQLAlchemy 2, Pydantic 2, Uvicorn, SQLite (`backend/blindspot.db`)
- **Shared Platform**: Single FastAPI API (`/api/*`), single SQLite schema, toggleable HMAC Bearer authentication, strict server-side university scoping (`UNI001`), and unified `@/types` + `@/components/ui` contracts.

---

## 5. Installation & Local Startup (Verified)

> Tested on an isolated clean checkout (`Python 3.14.7`, `Node v26.4.0`, `npm 11.17.0`). Always run npm/Python commands from inside `frontend/` and `backend/` respectively.

### Prerequisites
- Git
- Node.js (20+ / compatible with Vite 8) & npm
- Python 3.10+

### 1. Clone the repository
```bash
git clone https://github.com/hasinisriramoju/BLINDSPOT.git
cd BLINDSPOT
```

### 2. Backend setup & seed (Terminal 1)

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m app.seed
uvicorn app.main:app --reload --port 8000
```

**Windows PowerShell:**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m app.seed
python -m uvicorn app.main:app --reload --port 8000
```

- `python -m app.seed` idempotently seeds the canonical `12` departments and `1,200` synthetic referrals (`D001`), and `uvicorn` startup automatically creates workflow tables and seeds the four isolated historical scenario baselines (`CASE01`–`CASE04`).
- Backend health check: `http://127.0.0.1:8000/api/health`
- Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`

### 3. Frontend setup & dev server (Terminal 2)
```bash
cd frontend
npm ci
npm run dev
```

- Application URL: `http://127.0.0.1:5173/` (`/api/*` requests proxy automatically to `http://127.0.0.1:8000` via [vite.config.ts](frontend/vite.config.ts), overridable with `VITE_API_PROXY_TARGET`).

### 4. Verification commands
```bash
# Backend unit & end-to-end API integration tests (51 tests)
cd backend && ./.venv/bin/python -m unittest discover -s tests -v

# Frontend static lint & production TypeScript/Vite build
cd frontend && npm run lint && npm run build
```

---

## 6. Environment Configuration & Demo Access

Copy [.env.example](.env.example) as needed (do **not** commit `.env` files):

| Variable | Default (`development`) | Purpose |
|---|---|---|
| `BLINDSPOT_ENV` | `development` | Set to `production` to strictly enforce `AUTH_REQUIRED=true`, custom `AUTH_SECRET`, and `ALLOW_DEMO_LOGIN=false`. |
| `AUTH_REQUIRED` | `false` | When `false`, opens Command Center directly in demo leadership mode; set `true` to enforce `/login` Bearer authentication on protected routes. |
| `ALLOW_DEMO_LOGIN` | `true` | Enables the one-click **Sign in with Authorized Demo Account** button on `/login` (`development` only unless explicitly enabled). |
| `AUTH_SECRET` | *(dev fallback)* | Required non-default HMAC signing secret in production. |
| `DEMO_DIRECTOR_EMAIL` | `director@demo-university.edu` | Authorized leadership demo account email. |
| `DEMO_DIRECTOR_PASSWORD` | *(dev fallback)* | Must be overridden with a strong secret in any hosted/production deployment. |
| `DATABASE_URL` | `sqlite:///backend/app/blindspot.db` | SQLAlchemy connection string. |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed browser origins. |
| `SERVICENOW_INSTANCE_URL` / `USERNAME` / `PASSWORD` | *(unset)* | Optional server-side ServiceNow REST credentials; when omitted, BLINDSPOT runs cleanly in labelled `MOCK_SERVICENOW` mode. |
| `VITE_API_URL` / `VITE_AUTH_REQUIRED` | `/api` / `false` | Frontend API base URL and optional client strict-auth flag. |

- **Public Anonymous Feedback (`/feedback`)**: Always accessible without sign-in; rejects email/phone PII patterns and returns no institutional records.
- **Leadership Demo Login (`/login`)**: When `AUTH_REQUIRED=true` and `ALLOW_DEMO_LOGIN=true`, click **Sign in with Authorized Demo Account** or enter configured leadership credentials.

---

## 7. Team 78 Responsibilities & Contributions

| Member | Branch | Contributor | Key Responsibilities & Owned Scope |
|---|---|---|---|
| **Member 1 (Platform Lead)** | `feature/platform` | **Hasini Sriramoju** | Module 01 (Leadership Command Center), Guided Decision Mode, shared React shell (`AppLayout`, `Sidebar`, `@/components/ui`), HMAC auth & university scope, canonical dataset & SQL migrations, final team integration & verification (`frontend/src/{modules/dashboard,components,layouts,context,pages,services,types}`, `backend/app/{core,models,modules/dashboard,main.py,database.py,seed.py}`). |
| **Member 2 (Demand Intelligence)** | `feature/demand` | **Divya** | Module 02 (Anonymous Listening Engine), Module 03 (Invisible Demand Intelligence), Shared Evidence Validation layer (`TSC`, `UDR`, `UDM`, `<10` small-group suppression, deduplication, conflict detection, public `/feedback`) (`frontend/src/modules/{listening,demand}`, `backend/app/modules/{evidence,demand}`). |
| **Member 3 (Capacity Intelligence)** | `feature/simulator` | **Anmol Tyagi** | Module 04 (Human Effort Intelligence, `HEI`, recoverable admin workload) & Module 05 (Capacity-Aware Intervention Simulator, 4-scenario modeling, persisted simulations, server-side operational verification) (`frontend/src/modules/{human-effort,simulator}`, `backend/app/modules/{human_effort,simulator}`). |
| **Member 4 (Workflow & Recovery)** | `feature/workflow` | **emokshita** | Module 06 (Reverse Ticketing Engine, human approval workflow, duplicate-approval protection, ServiceNow REST / `MOCK_SERVICENOW` dispatch) & Module 07 (Demand Recovery Engine, outcome validation, reassessment, `CASE01`–`CASE04` fixtures) (`frontend/src/modules/{ticketing,recovery}`, `backend/app/modules/workflow`). |

---

## 8. Synthetic Data & Mock Integration Disclosures

- **Synthetic Data Only**: Every record in `data/seed/*.json` (`seed=78`, `"synthetic": true`) represents a fictional university (`UNI001 — Demo University`, `10,000` students, `12` synthetic departments) built for demonstration. As documented in [docs/SYNTHETIC_DATA.md](docs/SYNTHETIC_DATA.md), `data/seed/*.json` (`100` weekly slots @ `30-min` appointments, `300` queue backlog, `500 → 700` `D001` 30-day referrals, `240` abandoned attempts, `180` feedback reports, `20` recoverable admin hrs) is the runtime source of truth over illustrative examples in early design prompts.
- **Mock ServiceNow Integration (`MOCK_SERVICENOW`)**: Unless `SERVICENOW_INSTANCE_URL`, `SERVICENOW_USERNAME`, and `SERVICENOW_PASSWORD` are configured server-side, approved institutional actions generate deterministic `MOCK_SERVICENOW` ticket identifiers in SQLite without making external network calls. Live REST connectivity is surfaced explicitly when configured and never implied in mock mode.

---

## Further Documentation

- [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) — Step-by-step live walkthrough script for judges
- [docs/DECISION_MODE.md](docs/DECISION_MODE.md) — Six-stage Decision Mode architecture & context links
- [docs/API_CONTRACTS.md](docs/API_CONTRACTS.md) & [docs/DATABASE.md](docs/DATABASE.md) — Shared REST endpoints and relational schema
- [docs/SYNTHETIC_DATA.md](docs/SYNTHETIC_DATA.md) & [docs/SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md) — Canonical metric definitions and privacy boundaries
- [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md) — Explicit prototype boundaries and hosted deployment checklist
- [docs/INTEGRATION_REPORT.md](docs/INTEGRATION_REPORT.md) & [docs/TEST_REPORT.md](docs/TEST_REPORT.md) — Final integration matrix and verified test results
