# BLINDSPOT Security, Authorization & Privacy Boundary (`docs/SECURITY_AND_PRIVACY.md`)

**Status**: Hackathon Prototype Foundation (**not production-security certified**).  
**Architecture**: FastAPI + SQLite + HMAC-SHA256 Bearer Auth (`backend/app/core/auth.py`), superseding Next.js/Supabase RLS from the original planning blueprint.

---

## 1. Leadership Authentication & Authorization

- **Primary Leadership Role**: `director_of_wellbeing` (and `wellbeing_admin`), scoped server-side to `university_id = "UNI001"`.
- **Toggleable Enforcement (`AUTH_REQUIRED`)**:
  - `AUTH_REQUIRED=false` (default for local parallel development): `get_leadership_user` resolves the synthetic `DEMO_DIRECTOR` when no Bearer token is provided so Members 2–4 can test endpoints without blockers.
  - `AUTH_REQUIRED=true`: Leadership endpoints (`/api/departments`, `/api/baseline`, `/api/auth/me`, and upcoming Module 01–07 leadership endpoints) require a valid signed Bearer token (`401` if missing/expired/invalid, `403` if inactive, unauthorized role, or cross-university mismatch).
- **Server-Side Role & University Integrity**:
  - Roles and `university_id` are verified from signed server-issued tokens (`verify_access_token` + `authorize_leadership_user`).
  - `enforce_university_scope` rejects any client-supplied `university_id` outside the user's authorized scope (`403`).
  - No public leadership self-registration or role self-promotion endpoint exists.
  - Credentials (`DEMO_DIRECTOR_EMAIL`, `DEMO_DIRECTOR_PASSWORD`, `AUTH_SECRET`) live strictly server-side in `backend/app/core/config.py`.

---

## 2. Public Anonymous Feedback Security Boundary

- **Public Routes**: `/feedback` (frontend, outside `AppLayout` and `LeadershipGuard`) and `POST /api/feedback` (Member 2 backend, unauthenticated write-only).
- **Isolation Guarantees**:
  - Public callers cannot access `/api/departments`, `/api/baseline`, `/api/auth/me`, `/api/dashboard`, findings, simulations, or action tickets.
  - `POST /api/feedback` must accept only approved structured fields + sanitized text and never return other submissions.
  - Anonymous submissions use random IDs and must never be joined to operational `journey_id` / `booking_id` records.
- **Production Metadata & Anonymity Limitations**:
  - Omitting a name field does **not** guarantee full anonymity on its own: in production, HTTP access logs, IP addresses, TLS termination headers, and timestamps can re-identify users unless stripped at the ingress/proxy layer and paired with rate limiting / abuse protection.

---

## 3. Data Privacy & Minimum Sample Suppression

- **Zero Personal/Clinical Exposure**: No student names, roll numbers, emails, phone numbers, clinical notes, or individual mental-health risk scores are stored or returned.
- **Small-Group Suppression (`n < 10`)**: Sensitive cohort breakdowns with fewer than `10` responses must be suppressed (`privacy_suppressed: true`, counts masked) before rendering to leadership.
- **No External AI Transmission**: All prototype intelligence is deterministic and local; no student or institutional records are sent to external AI APIs.

---

## 4. Production / Remote Database Gap Statement

Because this repository uses local SQLite (`backend/blindspot.db`) rather than a live Supabase/PostgreSQL cluster:
- PostgreSQL Row Level Security (`CREATE POLICY ...`) and managed Supabase Auth JWT verification are **not** active locally; server-side FastAPI dependencies (`get_leadership_user`, `authorize_leadership_user`, `enforce_university_scope`) enforce the equivalent access boundary in this prototype.
- Production deployment requires HTTPS/TLS, rotated secrets (`AUTH_SECRET`), persistent user/role tables, audit log retention, rate limiting on `/api/auth/login` and `/api/feedback`, and formal university privacy/security review.
