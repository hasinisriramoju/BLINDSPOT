# BLINDSPOT Demonstration Guide (`docs/DEMO_GUIDE.md`)

**Target Audience**: ServiceNow Virtual Co-Innovation Day 2026 Judges & Stakeholders
**Track**: Track 05 — Wellbeing Intelligence Dashboard (*Surface patterns so leaders can act earlier*)
**Status**: Complete 7-module integrated demonstration (`integration/final`) using canonical synthetic seed data (`UNI001 — Demo University`, `seed=78`) and `MOCK_SERVICENOW`.

---

## 1. Startup & Environment Setup

Run from the repository root in two separate terminals:

1. **Backend (Terminal 1):**
   ```bash
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   python -m app.seed
   uvicorn app.main:app --reload --port 8000
   ```
   Startup automatically creates all tables and loads isolated historical scenario baselines (`CASE01`–`CASE04`). Without external ServiceNow credentials configured, institutional dispatch runs safely in `MOCK_SERVICENOW` mode.

2. **Frontend (Terminal 2):**
   ```bash
   cd frontend
   npm ci
   npm run dev
   ```
   Open `http://localhost:5173/`.

3. **Demonstrating strict leadership authentication (optional):**
   Start the backend with `AUTH_REQUIRED=true ALLOW_DEMO_LOGIN=true` (matching `.env.example` patterns). Navigating to `/` redirects unauthenticated browsers to `/login`, while `/feedback` stays publicly accessible without credentials.

---

## 2. End-to-End Live Demonstration Walkthrough (5–7 Minutes)

### Step 1 — Public Isolation & Anonymous Listening (`Module 02`: `/feedback` → `/listening`)
1. Open `http://localhost:5173/feedback` to show students can share optional barrier feedback outside the leadership shell with the non-monitored/crisis notice displayed.
2. Enter an email address inside the message box and attempt submission to verify client/server PII blocking rejects identifying details.
3. Submit a clean non-identifying barrier note (no email or phone number) and navigate back to leadership (`All Tools → Anonymous Listening`) to confirm anonymous cohort visibility respects `<10` small-group suppression.

### Step 2 — Command Center First Impression (`Module 01`: `/` / `Today`)
1. Point immediately to the three official scenario anchors in **Institutional Pulse**:
   - **+40%** referral increase (`Counselling Services D001`: `500` previous 30d → `700` current 30d)
   - **12** fragmented support departments (`D001`–`D012`)
   - **21-day** typical first-appointment wait (`median` completed booking wait against `100` weekly slots and `300` active backlog requests)
2. Highlight the `Synthetic dataset` indicator and switch between **Demand Pressure**, **Service Coordination**, and **Access Delay** lenses (clicking a week bar inspects exact weekly counts without extrapolating Dec 8–9).
3. Scroll to **Demand Visibility Iceberg** to confirm silent/unobserved student demand stays **`Unknown` (`null`)**, never `0`.
4. Click **Explore and resolve this issue** to launch Guided Decision Mode (`?view=decision&df=F001&stage=discover`).

### Step 3 — Stage 1 (`Discover`) & Stage 2 (`Validate` / `Module 03`: `/demand`)
1. In **1. Discover**, note that clicking navigation steps alone never marks stages complete — completion tracks real evidence review and workflow artifacts.
2. Advance to **2. Validate** and open the **Evidence Drawer** (`F001`):
   - `E001` & `E003` deduplicate by `source_record_key` to **240** abandoned booking attempts (preventing double-counting).
   - `E004` (`190`) is explicitly flagged as an unresolved statistical conflict rather than averaged away.
3. Follow the contextual link into **Explore (`Hidden Student Needs` / `/demand`)** to show `TSC`, `UDR`, and `UDM` computed from `survey_aggregates.json` (`D001`: `60` needed, `20` requested, `11` received), strictly separated from abandoned attempts. Switching to an unsupported finding/department (e.g., `D002` / `F999`) displays an honest limitation instead of falling back to `D001`.

### Step 4 — Stage 3 (`Understand` / `Module 04`: `/human-effort`)
1. Open **3. Understand** or **All Tools → Staff Workload (`/human-effort`)**.
2. Review the department **Human Effort Index (`HEI`)**, cross-departmental handoffs across the 12 units, and `D001`'s `40 hrs/wk` administrative load (`20 hrs/wk` potentially recoverable via `redistribute_workload`).
3. Highlight the clinical boundary: recoverable admin hours remain flagged for operational review rather than blindly converting staff hours into clinical slots without assumptions.

### Step 5 — Stage 4 (`Simulate` & Operational Verification / `Module 05`: `/simulator`)
1. Continue to **4. Simulate** and open **Test a Solution (`/simulator`)** with preserved `F001` + `D001` context.
2. Run scenario comparisons (`compare` chart):
   - Show that recovering hidden demand without extra capacity (**`recover_demand_only`**) increases waiting backlog.
   - Show **Budget Constraint Detected**: selecting over-budget **`hire_additional_staff`** is flagged and rejected by server-side operational verification (`HTTP 400`).
   - Show the **combined** uncosted guard: uncosted combined outreach cannot pass operational verification.
3. Select feasible **`redistribute_workload`** (`increase_capacity_only`, recovering `20` admin hrs → `+40` weekly slots):
   - Modify any input to demonstrate stale-projection save blocking until recalculated.
   - Save the recalculated simulation (`simulation_id` persists in the URL and survives browser reload).
4. In the **Operational Verification Review** card, enter operational notes (min 5 characters), review budget/assumption checklists, and click **Verify Operationally**. Confirm status transitions to **Operationally Verified · Cleared for Approval**.

### Step 6 — Stage 5 (`Approve` & Reverse Ticketing / `Module 06`: `/ticketing`)
1. Proceed to **Assign an Action (`/ticketing`)**. Notice unverified drafts or isolated scenario fixtures (`S001`–`S006`) remain excluded from the live approval queue.
2. Select the newly verified `D001` simulation and click **Review & Approve Task** (human sign-off required — never auto-executed).
3. Observe:
   - Creation of an `Intervention` (`I005+`), `InstitutionalTask` (`T005+`), and `MOCK_SERVICENOW` external ticket ID.
   - Re-approving the same simulation is blocked cleanly (duplicate-approval guard).
   - Transition task status (`pending` → `in_progress` → `completed`) to show institutional accountability and ServiceNow workflow handoff.

### Step 7 — Stage 6 (`Verify` & Outcome Tracking / `Module 07`: `/recovery`)
1. Open **Track Results (`/recovery`)** on the **`Live Approved Interventions`** tab:
   - Even after the institutional task is marked `completed`, the live outcome remains **`Pending Measurement`** — confirming BLINDSPOT's core principle that task completion does not prove student access improved.
   - Enter an observation date predating intervention implementation to show server-side timeline integrity enforcement (`400 Bad Request` validation alert).
2. Switch to the historical demonstration fixtures (`CASE01`–`CASE04`) cleanly separated from live approvals:
   - **`CASE01` (`improved`)**: Shows wait and abandonment reductions over a valid completed post-implementation window.
   - **`CASE03` (`worsened`)**: Shows transparent failure handling and **Outcome Review & Reassessment** (`POST /api/recovery/{outcome_id}/reassess`) triggering a fresh review loop back to leadership.

---

## 3. Quick Reset Between Judge Sessions

To start a demo with zero newly saved live simulations or approvals while preserving all canonical seed data and `CASE01`–`CASE04`:
```bash
rm -f backend/blindspot.db
cd backend && ./.venv/bin/python -m app.seed
```
Then restart `uvicorn app.main:app --reload --port 8000`.
