# BLINDSPOT Module Ownership & Shared Components Guide

This project uses **one shared frontend** (`frontend/`) and **one shared backend** (`backend/`). Every developer works on their assigned feature branch and owns only their designated directories.

## 1. Module Ownership Matrix

| Member | Branch | Modules | Owned Frontend Paths | Owned Backend Paths |
|---|---|---|---|---|
| **Member 1 (Platform Lead)** | `feature/platform` | `01` Leadership Command Center, Shell, Auth, Integration | `src/modules/dashboard/`, `src/components/`, `src/layouts/`, `src/context/`, `src/pages/`, `src/lib/`, `src/services/`, `src/types/`, `src/data/fixtures/`, `src/App.tsx`, `src/index.css` | `app/modules/dashboard/`, `app/main.py`, `app/database.py`, `app/core/`, `app/models/{__init__,department,university,referral,metric_snapshot}.py`, `app/seed.py`, `migrations/`, `tests/` |
| **Member 2** | `feature/demand` | `02` Anonymous Listening, `03` Invisible Demand, Shared Evidence Validation | `src/modules/listening/`, `src/modules/demand/` | `app/modules/evidence/`, `app/modules/demand/` |
| **Member 3** | `feature/simulator` | `04` Human Effort, `05` Capacity-Aware Simulator | `src/modules/human-effort/`, `src/modules/simulator/` | `app/modules/human_effort/`, `app/modules/simulator/` |
| **Member 4** | `feature/workflow` | `06` Reverse Ticketing, `07` Demand Recovery | `src/modules/ticketing/`, `src/modules/recovery/` | `app/modules/ticketing/`, `app/modules/recovery/` |

## 2. Frontend Routes

- **Public Routes (outside leadership shell)**:
  - `/login` — Leadership sign-in & demo access
  - `/feedback` — Public anonymous feedback route (Member 2 integration target)
- **Leadership Routes (inside `AppLayout`)**:
  - `/` (alias `/dashboard`) — Module 01: Leadership Command Center (Member 1)
  - `/listening` — Module 02: Anonymous Listening Leadership View (Member 2)
  - `/demand` (alias `/intelligence/demand`) — Module 03: Invisible Demand Intelligence (Member 2)
  - `/human-effort` (alias `/intelligence/barriers`) — Module 04: Human Effort Intelligence (Member 3)
  - `/simulator` (alias `/interventions/simulator`) — Module 05: Capacity-Aware Intervention Simulator (Member 3)
  - `/ticketing` (alias `/actions`) — Module 06: Reverse Ticketing Engine (Member 4)
  - `/recovery` (alias `/impact`) — Module 07: Demand Recovery Engine (Member 4)
  - `/governance` — Evidence & Data Governance overview (Member 1)

## 3. Shared Component Usage (`@/components/ui`)

Import shared primitives from `@/components/ui` instead of recreating cards, badges, tables, or empty/error states:

- **Layout & Headers**: `PageHeader` (with optional `breadcrumbs`, `badge`, `actions`), `SectionHeader`, `Card`, `Button`, `Badge`
- **Data & Evidence Governance**: `MetricCard` (automatically renders `Unknown` for `null`), `EvidenceStatus`, `DataModeLabel`, `SyntheticDataBanner`, `DataFreshnessIndicator`, `MetricExplanation`, `EvidenceDrawer`, `AccessibleTooltip`
- **Filters, Charts & Tables**: `DateRangeFilter`, `ChartContainer`, `ResponsiveTable`, `ActionLink`, `PriorityIndicator`, `StatusIndicator`
- **UI States**: `LoadingSkeleton`, `EmptyState`, `ErrorState`, `InsufficientEvidenceState`

## 4. Building Against Typed Fixtures Before Sibling Modules Land

- Import shared contract types (`Department`, `DemandFinding`, `Capacity`, `Simulation`, `Intervention`, `Task`, `Recovery`) from `@/types`.
- Import the preconfigured Axios client (`api`, `extractApiError`) from `@/services/api`.
- Use `data/seed/*.json` as the single source of truth; use `data/seed/fixtures/workflow_scenarios.json` **only in tests/isolated fixtures**, never auto-loaded into live runtime.
- Do not silently swallow API failures or fall back to static fixtures in production UI—render `ErrorState` or `InsufficientEvidenceState`.
