# BLINDSPOT — Project Engineering Rules (`AGENTS.md`)

Permanent engineering, privacy, and collaboration rules for Team 78 (ServiceNow Virtual Co-Innovation Day 2026 — Track 05: Wellbeing Intelligence Dashboard).

## 1. Product & Architecture Boundaries
- **Primary User**: Director / Head of Student Wellbeing.
- **Official Scenario Facts**: +40% rise in mental-health referrals, support fragmented across 12 departments, 21-day (3-week) typical first-appointment wait.
- **Frozen Seven Modules**:
  1. Leadership Command Center (`feature/platform` — Member 1)
  2. Anonymous Listening Engine (`feature/demand` — Member 2)
  3. Invisible Demand Intelligence (`feature/demand` — Member 2)
  4. Human Effort Intelligence (`feature/simulator` — Member 3)
  5. Capacity-Aware Intervention Simulator (`feature/simulator` — Member 3)
  6. Reverse Ticketing Engine (`feature/workflow` — Member 4)
  7. Demand Recovery Engine (`feature/workflow` — Member 4)
- **Shared Evidence Validation Layer**: Infrastructure supporting relevant modules, not an eighth module.
- **Technology Stack (Repository Standard)**:
  - Frontend: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, Lucide React, Axios.
  - Backend: Python, FastAPI, SQLAlchemy, SQLite (`backend/blindspot.db`).
  - Do not introduce a second application framework, database, or external auth provider.

## 2. Data, Privacy & Responsible Intelligence Rules
- **Synthetic Data Only**: All detailed university operational records in `data/seed/` are synthetic (`synthetic: true`). Never claim real university data.
- **Zero-Feedback Resilience**: The platform must function with zero anonymous feedback submissions; prioritize authorized operational records.
- **No Clinical / Individual Surveillance**: Never diagnose mental illness, score individual student risk, monitor individuals, or infer mental illness from abandoned bookings, incomplete forms, or academic calendar events.
- **Unknown vs. Zero**: Completely silent/unobserved demand must remain `null` (`Unknown` in UI), never `0`.
- **No Double-Counting**: Never sum overlapping evidence (referrals, abandoned bookings, anonymous feedback, voluntary surveys) as unique students.
- **Distinguish Evidence & Outcomes**:
  - Evidence classifications: `observed`, `estimated`, `possible`, `unknown` (confidence: `low`, `moderate`, `high`).
  - Explicitly distinguish official scenario facts, synthetic operational records, simulated projections, observed outcomes, and mock ServiceNow integrations.
- **Human Approval**: Never auto-execute institutional or clinical changes; require human approval.

## 3. Engineering & Collaboration Rules
- **Inspect before editing** and preserve working code.
- **No duplicate implementations**; reuse shared UI primitives (`frontend/src/components/ui/`), database session (`backend/app/database.py`), and API contracts (`docs/API_CONTRACTS.md`).
- **Strict TypeScript** and separation of business logic from JSX presentation (never hardcode dashboard metrics inside JSX).
- **Explicit Module Boundaries**:
  - Do not modify another member's module files without explicit approval.
  - Do not silently change `docs/API_CONTRACTS.md` or existing interfaces in `frontend/src/types/index.ts`.
- **Security & Secrets**: Keep credentials server-side; never expose secrets in client code; never commit `.db` files or `.env` secrets.
- **Error Honesty**: Do not silently fall back to synthetic fixtures after API failures; surface explicit error or insufficient-evidence states.
- **Git Hygiene**: Preserve Git author configuration; work on assigned feature branch (`feature/platform`); do not run destructive commands, commit, push, merge, or deploy without explicit user approval.
