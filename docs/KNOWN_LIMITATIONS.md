# BLINDSPOT Known Limitations & Deployment Safeguards (`docs/KNOWN_LIMITATIONS.md`)

This document captures the verified prototype boundaries, dataset scope, mock integrations, and production security requirements for the integrated BLINDSPOT submission (`integration/final`).

---

## 1. Synthetic Dataset & Analytical Boundaries

1. **Authoritative Seed vs. Early Master Spec Examples**:
   - `data/seed/*.json` (deterministically generated with `seed=78`, `"synthetic": true`) is the single runtime source of truth: `100` weekly `D001` appointment slots (`30-min` sessions), `300` active queue requests, `500 → 700` 30-day `D001` referrals (`+40%`), `240` abandoned booking attempts, `180` anonymous feedback reports, `40` admin hrs/wk (`20` recoverable), and `survey_aggregates.json` (`D001`: `60` needed, `20` requested, `11` received).
   - Early prompt/spec illustrative numbers (`60` slots @ `45-min`, `150` queue, `50 → 70` weekly referrals, `15` recoverable hrs) are preserved for traceability in `docs/SYNTHETIC_DATA.md` without modifying seed truth.
2. **Department Coverage Scope (`D001` vs. `D002`–`D012`)**:
   - All `1,200` historical referral records in `data/seed/referrals.json` belong to `D001` (`Counselling Services`). Referral growth for `D002`–`D012` remains `Unknown` (`null`) until departmental referral streams are supplied; BLINDSPOT explicitly refuses to extrapolate `D001` growth across unsupported departments.
3. **Unknown & Suppressed Evidence**:
   - Completely silent or unobserved student demand remains `null` (`Unknown` in UI), never `0`.
   - Demographic or service cohorts with fewer than `10` respondents (`<10`, e.g., `D009` survey counts) are suppressed to prevent small-group re-identification or statistical inference.
4. **Intervention Costing & Capacity Guardrails**:
   - Recoverable administrative workload (`20 hrs/wk` in `D001`) is **not** automatically converted into clinical appointment slots without explicit human operational assumptions.
   - Scenarios with uncosted outreach/recovery assumptions (such as the uncosted `combined` variant) remain blocked from operational verification until documented costs and budget checks are satisfied.
5. **Isolated Historical Recovery Fixtures (`CASE01`–`CASE04`)**:
   - `workflow_scenarios.json` (`S001`–`S004` / `O001`–`O004` plus `S005`–`S006`) demonstrates historical outcomes (`improved`, `no_improvement`, `worsened`, `pending`) separately from **Live Approved Interventions**. Fixtures never auto-enter live approval queues.

---

## 2. Mock ServiceNow Integration Boundaries

- **Default `MOCK_SERVICENOW` Mode**: When `SERVICENOW_INSTANCE_URL`, `SERVICENOW_USERNAME`, and `SERVICENOW_PASSWORD` are not configured server-side, approved institutional interventions generate deterministic `MOCK_SERVICENOW` ticket identifiers in SQLite with zero external HTTP calls.
- **Explicit Verification Semantics**: `get_servicenow_integration_status()` reports `integration_mode: "MOCK_SERVICENOW"` (`servicenow_configured: false`, `live_verified: false`). Live ServiceNow REST connectivity is only attempted at explicit approval dispatch time when all three server-side credentials are configured.

---

## 3. Architecture & Hosted Deployment Requirements

1. **Application Stack vs. Early Blueprint**:
   - BLINDSPOT runs on **React 19 + Vite + TypeScript + FastAPI + SQLite (`SQLAlchemy`) + HMAC Bearer auth**, rather than Next.js + Supabase PostgreSQL RLS. Scaling to a multi-university hosted service requires migrating the logical schema (`docs/DATABASE.md`) to PostgreSQL with row-level security.
2. **No Built-In Cloud Manifests**:
   - The repository ships local-first without `Dockerfile`, `vercel.json`, `render.yaml`, or `Procfile`. If deploying to a public URL:
     - **Frontend (Static SPA — Vercel / Netlify / Cloudflare Pages)**: Build inside `frontend/` (`npm ci && npm run build`), publish `frontend/dist`, configure SPA fallback routing (`/* -> /index.html`) so deep links (`/simulator`, `/ticketing`, `/recovery`, `/feedback`) survive page reloads, and set `VITE_API_URL` + `VITE_AUTH_REQUIRED=true`.
     - **Backend (Render / Railway / Fly.io)**: Run `uvicorn app.main:app --host 0.0.0.0 --port $PORT` inside `backend/`, set `CORS_ORIGINS` to the deployed frontend origin, and attach a persistent volume for `DATABASE_URL=sqlite:///...` (or migrate to managed PostgreSQL) because ephemeral container disks reset between restarts.
3. **CLI Directory Convention**:
   - Always execute frontend commands from inside `frontend/` (`cd frontend && npm ci`) rather than invoking `npm ci --prefix ...` from the repository root (npm 11 workspace path resolution fails under `--prefix`).

---

## 4. Production Security Safeguards

> BLINDSPOT is a hackathon prototype authenticated for a single synthetic university (`UNI001`). Treat the following checklist as mandatory before any non-local or internet-facing deployment:

1. **Mandatory Strong Non-Default `DEMO_DIRECTOR_PASSWORD` and `AUTH_SECRET`**:
   - In `backend/app/core/config.py`, setting `BLINDSPOT_ENV=production` rejects startup if `AUTH_REQUIRED=false` or if `AUTH_SECRET` retains the default development prefix, and forces `ALLOW_DEMO_LOGIN=false` by default.
   - **Critical Operator Action**: Even when `ALLOW_DEMO_LOGIN=false`, `load_settings()` retains a development fallback for `DEMO_DIRECTOR_PASSWORD` if that environment variable is omitted. In **any hosted or production environment**, operators **must** explicitly configure both:
     - A cryptographically random, non-default **`AUTH_SECRET`**
     - A strong, unique, non-default **`DEMO_DIRECTOR_PASSWORD`** (or replace demo password checks with enterprise SSO / IdP authentication before granting access to real staff accounts)
2. **Transport & Credential Hygiene**:
   - Terminate TLS (`HTTPS`) in front of both frontend and FastAPI API servers so Bearer tokens and ServiceNow REST basic auth are never sent over plaintext HTTP.
   - Keep `AUTH_SECRET`, `DEMO_DIRECTOR_PASSWORD`, `SERVICENOW_PASSWORD`, and any database URLs strictly server-side; never place secrets in `VITE_*` build variables.
3. **Anonymous Feedback Network Hardening**:
   - Application handlers do not log submitter IPs on `/feedback` and reject identifying emails/phone patterns, but reverse proxies and ingress load balancers should strip client IP headers and enforce rate limiting to achieve strict network-level anonymity.
