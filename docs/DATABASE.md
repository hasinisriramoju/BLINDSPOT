# BLINDSPOT Database Architecture (`docs/DATABASE.md`)

**Engine (Repository Standard)**: SQLite (`backend/blindspot.db`) via SQLAlchemy 2.x (`backend/app/database.py`, `PRAGMA foreign_keys=ON`).  
**Stack Conflict Note**: The original Master Specification proposed Supabase PostgreSQL + Supabase Auth + RLS. Per team architecture decision, the repository uses FastAPI + SQLAlchemy + SQLite (`DATABASE_URL` configurable for PostgreSQL in future deployment). All tables below preserve the agreed 19 conceptual table names, UTC ISO-8601 timestamps, `university_id` scoping, and server-side access-control equivalents.

---

## 1. Implementation Status & Migration Files

- **Version-Controlled Migrations (`backend/migrations/`)**:
  - `001_initial_departments.sql` — `departments` (implemented & seeded: 12 rows).
  - `002_platform_universities_and_referrals.sql` — `universities`, `referrals`, `metric_snapshots` (Member 1 models in `backend/app/models/`; seeded idempotently via `python -m app.seed`).
- **Live Data Sources in `GET /api/dashboard`**:
  - **Read from SQLite (`backend/blindspot.db`)**: `universities` (`UNI001`), `departments` (`D001`–`D012`), `referrals` (`1,200` `D001` records), plus read-only inspection of sibling tables (`findings`, `process_events`, `simulations`, `action_tickets`, `outcome_evaluations`) once Members 2–4 create them.
  - **Read directly from `data/seed/*.json` (synthetic shared inputs pending Modules 02–04 DB persistence)**: `booking_records.json`, `service_capacity.json`, `staff_workload.json`, `student_feedback.json`, `survey_aggregates.json`, `evidence_inputs.json`, `intervention_options.json`.
- **Pending Module Tables**: Tables owned by Members 2–4 are specified below as proposed contracts requiring their branch implementation and agreement before altering shared models.

---

## 2. Core 19 Tables Specification

Every institutional table is scoped by `university_id` (`FK -> universities.id`, except `universities` itself) and stores UTC timestamps (`created_at`, `updated_at`), displayed in the university's configured `timezone`.

### 1. `universities` (Owner: Member 1 — Implemented)
- **Purpose**: Institution configuration & synthetic flag.
- **PK**: `id` (`VARCHAR(20)` / UUID in PG). **FKs**: None.
- **Required**: `id`, `name`, `total_students`, `timezone`, `synthetic`, `created_at`. **Nullable**: None.
- **Constraints**: `total_students >= 0`. **Indexes**: PK index.
- **Access Policy**: Leadership read; no public write.
- **Relationships**: Parent of all 18 institutional tables.

### 2. `departments` (Owner: Member 1 — Implemented & Seeded)
- **Purpose**: 12 university support departments (`D001`–`D012`).
- **PK**: `id` (`VARCHAR(20)`). **FKs**: `university_id` (logical/target `-> universities.id`).
- **Required**: `id`, `name`. **Nullable**: `service_type` (proposed extension).
- **Access Policy**: Authenticated leadership read; reference list via `/api/departments`.
- **Relationships**: Referenced by `referrals`, `support_requests`, `staff_capacity`, `referral_events`, `process_events`, `service_events`, `findings`, `action_tickets`.

### 3. `profiles` (Owner: Member 1 — Proposed for multi-user DB expansion; currently `core/auth.py`)
- **Purpose**: Authorized university staff/leadership accounts.
- **PK**: `user_id` (`UUID`/`VARCHAR`). **FKs**: `university_id -> universities.id`.
- **Required**: `user_id`, `university_id`, `email`, `role`, `created_at`. **Nullable**: `department_id`.
- **Status / Roles**: `director_of_wellbeing`, `wellbeing_analyst`, `department_owner`.
- **Access Policy**: Server-side auth only; never expose credentials or password hashes to client.

### 4. `support_requests` (Owner: Member 2 — Proposed)
- **Purpose**: Pseudonymous operational support requests (`journey_id` / `request_id`, no student names/IDs).
- **PK**: `request_id`. **FKs**: `university_id`, `department_id -> departments.id`.
- **Required**: `request_id`, `university_id`, `department_id`, `category`, `requested_date`, `status`, `synthetic`. **Nullable**: `resolved_at`, `barrier`.
- **Status Values**: `booked`, `pending`, `abandoned`, `resolved`, `cancelled`.
- **Indexes**: `(university_id, department_id, requested_date)`, `(status)`.
- **Access Policy**: Leadership-only aggregate queries; never expose raw individual journeys to client UI.
- **Relationships**: Parent of `appointments` and `service_events`.

### 5. `appointments` (Owner: Member 2/3 — Proposed)
- **Purpose**: Scheduled and completed first appointments (basis for median wait calculation).
- **PK**: `appointment_id`. **FKs**: `university_id`, `request_id -> support_requests.request_id`, `department_id -> departments.id`.
- **Required**: `appointment_id`, `university_id`, `request_id`, `department_id`, `status`, `synthetic`. **Nullable**: `scheduled_date`, `attended_date`, `wait_days`.
- **Status Values**: `scheduled`, `completed`, `cancelled`, `no_show`.
- **Constraints**: `wait_days >= 0` when present; missing timestamps must not be treated as `0` wait.
- **Indexes**: `(department_id, status, attended_date)`.
- **Access Policy**: Leadership aggregate read only.

### 6. `staff_capacity` (Owner: Member 3 — Proposed; source: `service_capacity.json` & `staff_workload.json`)
- **Purpose**: Weekly aggregate staff workload and appointment slot availability per department.
- **PK**: `capacity_id` (or composite `(department_id, week_start)`). **FKs**: `university_id`, `department_id -> departments.id`.
- **Required**: `university_id`, `department_id`, `week_start`, `weekly_capacity`, `productive_hours`, `administrative_hours`, `appointment_minutes`, `synthetic`. **Nullable**: `current_wait_days`, `backlog_requests`.
- **Constraints**: `weekly_capacity >= 0`, `appointment_minutes > 0`, `productive_hours >= 0`.
- **Indexes**: `(department_id, week_start)`.
- **Access Policy**: Leadership read; Member 3 computation input.

### 7. `referral_events` (Owner: Member 1 / Member 3 — Member 1 `referrals` implemented for period growth; cross-dept handoffs proposed with Member 3)
- **Purpose**: Aggregate referral volume (`referrals` table) and cross-department handoffs (`origin_department_id -> destination_department_id`).
- **PK**: `referral_id`. **FKs**: `university_id`, `department_id` (and optional `origin_department_id`, `destination_department_id -> departments.id`).
- **Required**: `referral_id`, `university_id`, `department_id`, `date`, `period` (`previous`|`current`), `synthetic`. **Nullable**: `journey_id`, `origin_department_id`, `is_clinical_safety_handoff`.
- **Indexes**: `(department_id, period)`, `(date)`.
- **Access Policy**: Leadership aggregate read only.

### 8. `process_events` (Owner: Member 3 — Proposed)
- **Purpose**: Administrative intake and duplicate-task workload events.
- **PK**: `event_id`. **FKs**: `university_id`, `department_id -> departments.id`.
- **Required**: `event_id`, `university_id`, `department_id`, `task_type`, `duration_minutes`, `occurred_at`, `synthetic`. **Nullable**: `journey_id`, `is_potentially_duplicate`.
- **Constraints**: `duration_minutes > 0`.
- **Indexes**: `(department_id, task_type, occurred_at)`.
- **Access Policy**: Leadership aggregate read only.

### 9. `service_events` (Owner: Member 2 — Proposed; source: `booking_records.json` & `evidence_inputs.json`)
- **Purpose**: Booking failures, abandoned attempts, and friction signals (`source_record_key` for deduplication).
- **PK**: `event_id`. **FKs**: `university_id`, `department_id -> departments.id`.
- **Required**: `event_id`, `university_id`, `department_id`, `event_type`, `occurred_at`, `synthetic`. **Nullable**: `journey_id`, `barrier`, `source_record_key`.
- **Status / Event Types**: `abandoned_booking`, `slot_unavailable`, `form_incomplete`, `duplicate_request`.
- **Constraints**: Deduplicate by `source_record_key`; never infer clinical diagnosis from abandoned events.
- **Indexes**: `(department_id, event_type, source_record_key)`.

### 10. `anonymous_feedback` (Owner: Member 2 — Proposed; source: `student_feedback.json`)
- **Purpose**: Optional voluntary student barrier reports with random submission IDs.
- **PK**: `feedback_id`. **FKs**: `university_id`, `department_id -> departments.id`.
- **Required**: `feedback_id`, `university_id`, `department_id`, `category`, `date`, `unmet_need`, `source`, `synthetic`. **Nullable**: `needed_support`, `requested_support`, `received_support`, `barriers`, `message`, `broad_cohort`.
- **Constraints**: **Zero PII** (no student ID, email, name, or `journey_id` link).
- **Access Policy**: **Public `POST /api/feedback` write-only** (no login required); **no public `GET` reads**; leadership reads aggregate/suppressed summaries only (`n >= 10` suppression threshold).

### 11. `institutional_pressures` (Owner: Member 2 — Proposed; source: `academic_events.json`)
- **Purpose**: Contextual academic calendar and staffing events (exams, deadlines).
- **PK**: `event_id`. **FKs**: `university_id`, `department_id -> departments.id`.
- **Required**: `event_id`, `university_id`, `department_id`, `event_type`, `date`, `description`, `synthetic`. **Nullable**: `end_date`.
- **Constraints**: Contextual only; never treated as individual clinical evidence.

### 12. `findings` (Owner: Member 2 — Proposed; contract: `DemandFinding`)
- **Purpose**: Validated institutional demand/friction findings (`Finding` in chain).
- **PK**: `finding_id`. **FKs**: `university_id`, `department_id -> departments.id`.
- **Required**: `finding_id`, `university_id`, `department_id`, `title`, `problem_type`, `evidence_status`, `confidence`, `priority`, `synthetic`, `created_at`. **Nullable**: `unknown_demand` (must remain `NULL` when silent).
- **Status Values**: `evidence_status` in `('observed', 'estimated', 'possible', 'unknown')`; `confidence` in `('low', 'moderate', 'high')`; `priority` in `('low', 'medium', 'high')`.
- **Indexes**: `(university_id, department_id, evidence_status)`.

### 13. `finding_evidence` (Owner: Member 2 — Proposed)
- **Purpose**: Links findings to deduplicated supporting evidence (`Finding -> Evidence`).
- **PK**: `evidence_id`. **FKs**: `university_id`, `finding_id -> findings.finding_id`, `department_id -> departments.id`.
- **Required**: `evidence_id`, `finding_id`, `source`, `metric`, `period_start`, `period_end`, `classification`, `synthetic`. **Nullable**: `value`, `source_record_key`, `conflict_flag`.
- **Indexes**: `(finding_id)`, `(source_record_key)`.

### 14. `intervention_templates` (Owner: Member 3 — Proposed; source: `intervention_options.json`)
- **Purpose**: Predefined evidence-linked institutional intervention options (`redistribute_workload`, `hire_additional_staff`, `reduce_paperwork`).
- **PK**: `template_id` / `strategy`. **FKs**: `university_id`, `department_id -> departments.id`.
- **Required**: `strategy`, `department_id`, `recover_admin_hours`, `extra_staff_hours`, `weekly_cost_inr`, `budget_inr`, `max_recoverable_admin_hours`, `synthetic`. **Nullable**: `constraints_note`.
- **Constraints**: `recover_admin_hours <= max_recoverable_admin_hours`.

### 15. `simulations` (Owner: Member 3 — Proposed; contract: `Simulation`)
- **Purpose**: Persisted capacity-aware simulation runs (`Evidence -> Simulation`).
- **PK**: `simulation_id`. **FKs**: `university_id`, `finding_id -> findings.finding_id`, `department_id -> departments.id`.
- **Required**: `simulation_id`, `finding_id`, `department_id`, `strategy`, `projected_weekly_capacity`, `projected_wait_days`, `estimated_cost`, `feasible`, `assumptions_json`, `synthetic`, `created_at`. **Nullable**: `warnings_json`.
- **Constraints**: Must be persisted before `POST /api/interventions/approve`; server-side validation rejects negative capacity, invalid recovery rates (`<0` or `>1`), and `appointment_minutes <= 0`.

### 16. `action_tickets` (Owner: Member 4 — Proposed; contracts: `Intervention` & `Task`)
- **Purpose**: Human-approved institutional corrective actions (`Simulation -> Approved Action`).
- **PK**: `task_id` / `intervention_id`. **FKs**: `university_id`, `simulation_id -> simulations.simulation_id`, `finding_id -> findings.finding_id`, `department_id -> departments.id`.
- **Required**: `task_id`, `intervention_id`, `simulation_id`, `finding_id`, `department_id`, `title`, `status`, `due_date`, `approved_by`, `integration_mode`, `created_at`. **Nullable**: `external_ticket_id` (simulated ServiceNow ID).
- **Status Values**: `pending`, `in_progress`, `completed`, `cancelled` (plus extended lifecycle `assigned`, `implemented`, `under_evaluation`, `closed`, `reassessment_required`).
- **Constraints**: Prevent duplicate approval of same `simulation_id`; `integration_mode` in `('mock', 'live')`.

### 17. `action_history` (Owner: Member 4 — Proposed)
- **Purpose**: Immutable audit trail of approvals, rejections, review requests, and status transitions.
- **PK**: `history_id`. **FKs**: `university_id`, `task_id -> action_tickets.task_id`.
- **Required**: `history_id`, `task_id`, `previous_status`, `new_status`, `actor`, `timestamp`. **Nullable**: `notes`.
- **Access Policy**: Append-only; leadership read.

### 18. `metric_snapshots` (Owner: Member 1 — Implemented in `002` migration)
- **Purpose**: Baseline and post-action period/point-in-time metric snapshots.
- **PK**: `snapshot_id`. **FKs**: `university_id -> universities.id`, `department_id -> departments.id` (nullable for university-wide).
- **Required**: `snapshot_id`, `university_id`, `metric_name`, `period_start`, `period_end`, `unit`, `source`, `evidence_status`, `synthetic`, `updated_at`. **Nullable**: `department_id`, `numeric_value`, `sample_size`.
- **Indexes**: `(university_id, metric_name, period_start, period_end)`.

### 19. `outcome_evaluations` (Owner: Member 4 — Proposed; contract: `Recovery`)
- **Purpose**: Before-and-after outcome verification and reassessment (`Approved Action -> Outcome`).
- **PK**: `outcome_id`. **FKs**: `university_id`, `intervention_id -> action_tickets.intervention_id`, `finding_id -> findings.finding_id`.
- **Required**: `outcome_id`, `intervention_id`, `finding_id`, `before_wait_days`, `before_abandoned_attempts`, `verification_status`, `synthetic`. **Nullable**: `after_wait_days`, `after_abandoned_attempts`, `after_period_start`, `after_period_end`.
- **Status Values**: `pending`, `improved`, `no_improvement`, `worsened`.
- **Constraints**: Task completion does not auto-set `improved`; null post-intervention measurements keep status `pending`.

---

## 3. Access Control & Data Protection Rules

1. **University Scoping**: All queries filter by authorized `university_id` (`UNI001` in demo) resolved from `LeadershipUser`.
2. **Public Feedback Isolation**: `POST /api/feedback` is unauthenticated and write-only; public clients cannot query `anonymous_feedback`, `support_requests`, or leadership endpoints.
3. **Toggleable Auth**: Controlled via `AUTH_REQUIRED` (`false` default for local parallel development; `true` enforces Bearer token on leadership routes).
4. **No Raw Sensitive Rows to Browser**: Leadership dashboards receive aggregated counts, rates, and pseudonymous finding/evidence summaries only.
