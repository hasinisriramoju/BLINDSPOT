# BLINDSPOT Known Limitations & Architectural Discrepancies (`docs/KNOWN_LIMITATIONS.md`)

1. **Incomplete Teammate Modules (`02`–`07`)**:
   - As of this integration checkpoint, `feature/demand`, `feature/simulator`, and `feature/workflow` still contain placeholder pages and empty backend module packages. End-to-end execution across Modules 02–07 cannot be tested until those branches are implemented and merged.
2. **Dataset Discrepancy (Master Spec Illustrative vs. `data/seed/*.json`)**:
   - `data/seed/*.json` (`seed=78`) is the authoritative dataset (`100` weekly slots at `30-min` appointments, `300` `backlog_requests`, `500→700` 30-day referrals, `240` abandoned + `180` feedback, `20` recoverable admin hrs).
   - Master Spec / prompt illustrative examples (`60` weekly slots at `45-min`, `150` queue, `40` unmet outside queue, `50→70` weekly referrals, `15` recoverable hrs, `190/210/110/130` simulator scenarios) differ numerically; both are documented in `docs/SYNTHETIC_DATA.md` without silently altering `data/seed/`.
3. **Database & Auth Stack vs. Original Blueprint**:
   - The repository uses **React + Vite + FastAPI + SQLite + toggleable HMAC Bearer auth** rather than Next.js + Supabase PostgreSQL RLS + Vercel. Production deployment with multi-user PostgreSQL RLS would require migrating the 19-table logical schema from `docs/DATABASE.md`.
4. **Prototype Security Status**:
   - Authentication and scoping are prototype-grade (**not production-security certified**); production requires HTTPS, rotated `AUTH_SECRET`, ingress IP stripping for anonymous feedback, rate limiting, and formal privacy review.
5. **Live Browser Visual Verification Pending**:
   - Automated Chrome DevTools inspection could not run because remote debugging (`DevToolsActivePort`) was unavailable in this environment; visual layout verification across `1440px`–`320px` viewports remains pending manual/local browser check.
6. **Synthetic Data & Mock Integrations**:
   - All detailed operational records, survey cohorts, and ServiceNow ticket connectors are synthetic/mock demonstrations; no empirical university outcomes or live clinical effectiveness are claimed.
7. **Cross-Module Context Query Parameters**:
   - `buildModuleContextLink()` passes optional `finding_id`, `department_id`, `simulation_id`, `task_id`, `outcome_id`, and reporting dates in URL parameters. Modules `02`–`07` must opt in to reading these parameters during Member 2–4 development.
