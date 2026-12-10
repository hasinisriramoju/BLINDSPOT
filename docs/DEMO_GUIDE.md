# BLINDSPOT Demonstration Guide (`docs/DEMO_GUIDE.md`)

**Target Audience**: ServiceNow Virtual Co-Innovation Day 2026 Judges  
**Current Scope Note**: Steps covering **Platform Auth & Module 01 (Command Center)** are live in `feature/platform`. Steps for **Modules 02–07** await teammate branch merges into `develop` before pitch rehearsal.

---

## 1. Local Startup

1. **Backend (Terminal 1)**:
   ```bash
   cd backend
   source .venv/bin/activate
   python -m app.seed
   uvicorn app.main:app --reload --port 8000
   ```
2. **Frontend (Terminal 2)**:
   ```bash
   cd frontend
   npm run dev
   ```
   Open `http://localhost:5173/`. (Set `AUTH_REQUIRED=true` in `.env` when demonstrating the strict `/login` gate; leave `false` during parallel module development.)

---

## 2. Live Walkthrough (Currently Implemented on `feature/platform`)

1. **Optional Leadership Login (`/login`) & Public Isolation (`/feedback`)**:
   - Show `/feedback` operates without leadership credentials and displays the crisis/non-monitored disclaimer.
   - Sign in on `/login` as `Director of Student Wellbeing` via the authorized demo account.
2. **Command Center First Impression (`/`)**:
   - Point out the three official challenge facts in **Institutional Pulse**: `+40%` referral growth (`500 → 700` over 30 days), `12` fragmented departments, and `21-day` typical first-appointment wait.
   - Highlight the `"Synthetic dataset"` and non-clinical governance indicators.
3. **Interactive Lenses & Period Filtering**:
   - Switch between **Demand Pressure** (Recharts clickable weekly attempts vs `100` slots/wk across 4 complete weeks, noting Dec 8–9 is not extrapolated), **Service Fragmentation** (12-department selection), and **Access Delay** (`300` active queue vs `100` weekly slots).
   - Change the reporting window preset (e.g., `First 14d`) to show dynamic API recalculation.
4. **Evidence Investigation & Conceptual Iceberg**:
   - Open `Finding F001` or `F003` in the **Evidence Drawer** (`What is Known`, `What is Estimated`, `What Remains Unknown`, `E001`/`E003` deduplication, `E004` conflict flag).
   - Inspect the **Demand Visibility Iceberg** confirming silent demand stays `Unknown` (`null`), never `0`.
5. **Governance & Handoff to Modules 02–07**:
   - Review the **12-Department Overview** table, **Institutional Action Journey** (accurately showing `Awaiting approval` before Member 3/4 actions exist), and **Outcome Overview** (`Awaiting outcome measurement`).

---

## 3. Full 7-Module Pitch Sequence (Post-Merge Target)

Once `feature/demand`, `feature/simulator`, and `feature/workflow` merge into `develop`:
1. Submit voluntary barrier feedback on `/feedback` → verify update in `/listening` and `/demand`.
2. Inspect `TSC`, `UDR`, `UDM`, and `240` abandoned attempts in Module 03 (`/demand`).
3. Inspect `HEI` and recoverable admin hours in Module 04 (`/human-effort`).
4. Demonstrate capacity-aware simulation (recovering demand without capacity worsens backlog vs. recovering admin capacity reduces backlog) in Module 05 (`/simulator`).
5. Approve intervention with human sign-off in Module 06 (`/ticketing`, labelled `Mock ServiceNow Integration`), update task status, and evaluate before/after outcomes (including failure/reassessment) in Module 07 (`/recovery`).
