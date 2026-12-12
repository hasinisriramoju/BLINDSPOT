# BLINDSPOT API Contracts

## Common Rules

- All endpoints start with /api.
- All API requests and responses use JSON.
- All modules use the same database configuration.
- Department IDs range from D001 to D012.
- Dates use ISO 8601 format.
- Missing or unknown values use null, not zero.
- Synthetic data must be clearly labelled.
- Modules must not expose student identities.
- Changes to API contracts require team agreement.

## Error Response Convention

All 4xx/5xx API errors return a consistent JSON shape:
```json
{
  "detail": "Human-readable explanation",
  "code": "http_400",
  "status": 400
}
```

## Platform Authentication (Toggleable Demo Auth)

- `GET /api/auth/status` -> `{ "auth_required": false, "allow_demo_login": true }`
- `POST /api/auth/login` -> `{ "email": "...", "password": "..." }` -> `{ "access_token": "...", "token_type": "bearer", "expires_in": 28800, "user": {...} }`
- `POST /api/auth/demo` -> issues demo director bearer token when `ALLOW_DEMO_LOGIN=true`
- `POST /api/auth/refresh` -> refreshes valid Bearer token (`401` if expired/invalid)
- `POST /api/auth/logout` -> `{ "status": "signed_out" }`
- `GET /api/auth/me` -> active `LeadershipUser` profile (`401` when `AUTH_REQUIRED=true` and unauthenticated; `403` for non-leadership roles or cross-university mismatch)

When `AUTH_REQUIRED=false` (default for local parallel development), leadership endpoints remain accessible without a Bearer token. Public `POST /api/feedback` never requires leadership authentication.

## Member 1 - Platform

GET /api/health
GET /api/departments
GET /api/dashboard
GET /api/baseline

DashboardResponse contract (implemented by Member 1 in `app/modules/dashboard/`):
- Preserves `/api/health`, `/api/departments`, `/api/baseline` unchanged.
- `GET /api/dashboard` accepts optional `?department_id=D001&start_date=2026-11-10&end_date=2026-12-09` (also supports `from`/`to` aliases and verifies optional `university_id` matches server-authorized scope).
- `GET /api/findings` and `GET /api/findings/{finding_id}` return aggregated Command Center priority findings and supporting evidence summaries for the Evidence Drawer (distinct from Member 2's `GET /api/demand/findings` & `GET /api/evidence`).
- Returns `university`, `data_mode`, `reporting_period`, `last_data_update`, `official_scenario`, `primary_metrics` (`Metric` objects with `value: number | null`, `unit`, `source`, `evidence_status`, `period_start`, `period_end`, `sample_size`, `updated_at`), `demand_summary`, `effort_summary`, `weekly_capacity_shortage`, `recoverable_staff_hours`, `historical_trend`, `priority_findings`, `evidence_metadata`, `department_summaries`, `action_summaries`, `outcome_summaries`, `warnings`, and `module_availability`.
- Consumes Member 2–4 outputs when their modules/tables are populated; never duplicates their core business logic.

Department:
{
  "id": "D001",
  "name": "Counselling Services"
}

## Member 2 - Listening and Invisible Demand

POST /api/feedback

Request:
{
  "department_id": "D001",
  "category": "access_barrier",
  "message": "Appointments are unavailable"
}

Response:
{
  "feedback_id": "FB001",
  "status": "accepted"
}

GET /api/evidence
GET /api/demand/findings

Findings response: array of objects.

Finding:
{
  "finding_id": "F001",
  "department_id": "D001",
  "title": "Counselling access gap",
  "visible_referrals": 700,
  "abandoned_attempts": 240,
  "anonymous_reports": 180,
  "unknown_demand": null,
  "confidence": "moderate",
  "evidence_ids": ["E001", "E002"],
  "synthetic": true
}

Confidence values: low, moderate, high.

Never count overlapping evidence as unique students.
Never diagnose individual students.
Completely silent demand must remain unknown.

## Member 3 - Human Effort and Simulator

GET /api/capacity

Response: array of department capacity objects.

Capacity:
{
  "department_id": "D001",
  "weekly_capacity": 100,
  "productive_hours": 80,
  "administrative_hours": 40,
  "current_wait_days": 21,
  "synthetic": true
}

POST /api/simulate

Request:
{
  "finding_id": "F001",
  "department_id": "D001",
  "strategy": "redistribute_workload"
}

Response:
{
  "simulation_id": "S001",
  "finding_id": "F001",
  "department_id": "D001",
  "strategy": "redistribute_workload",
  "projected_weekly_capacity": 140,
  "projected_wait_days": 12,
  "estimated_cost": "low",
  "feasible": true,
  "assumptions": [],
  "synthetic": true
}

Projections must be distinguished from actual outcomes.
Simulation records must be persisted before approval.

## Member 4 - Ticketing and Recovery

POST /api/interventions/approve

Request:
{
  "simulation_id": "S001"
}

Response:
{
  "intervention_id": "I001",
  "simulation_id": "S001",
  "finding_id": "F001",
  "department_id": "D001",
  "task_id": "T001",
  "status": "approved"
}

GET /api/tasks

Response: array of task objects.

Task:
{
  "task_id": "T001",
  "intervention_id": "I001",
  "department_id": "D001",
  "title": "Redistribute counselling workload",
  "status": "pending",
  "due_date": "2026-12-17"
}

PATCH /api/tasks/{task_id}

Request:
{
  "status": "completed"
}

Task statuses:
pending, in_progress, completed, cancelled

GET /api/recovery

Response: array of recovery objects.

Recovery:
{
  "outcome_id": "O001",
  "intervention_id": "I001",
  "finding_id": "F001",
  "before_wait_days": 21,
  "after_wait_days": 12,
  "before_abandoned_attempts": 240,
  "after_abandoned_attempts": 100,
  "verification_status": "improved",
  "synthetic": true
}

Verification statuses:
pending, improved, no_improvement, worsened

Completing a task does not automatically verify recovery.
Actual outcome records must be assessed separately.

## Integration Rules

- Member 2 owns findings and evidence records.
- Member 3 consumes findings and creates simulations.
- Member 4 consumes approved simulations and creates tasks.
- Member 1 aggregates information for the dashboard.
- Each member owns their assigned module files.
- IDs shown above are illustrative examples.
- Use synthetic data during development.
- Do not change field names independently.
- Keep unknown demand separate from observed demand.
