# BLINDSPOT Architecture

## Project

ServiceNow Virtual Co-Innovation Day
Team 78
Track 05 - Wellbeing Intelligence Dashboard

## Objective

Discover invisible student demand, understand operational
capacity, simulate interventions, execute approved actions
and verify whether access to support improves.

## Primary User

Head of Student Wellbeing.

## Technology Stack

Frontend: React, TypeScript, Vite
Styling: Tailwind CSS
Routing: React Router
Charts: Recharts
Icons: Lucide React
API Client: Axios
Backend: Python, FastAPI
Database: SQLite, SQLAlchemy

## Seven Modules

1. Leadership Command Center
2. Anonymous Listening Engine
3. Invisible Demand Intelligence
4. Human Effort Intelligence
5. Capacity-Aware Intervention Simulator
6. Reverse Ticketing Engine
7. Demand Recovery Engine

## Data Flow

Independent evidence sources
-> Shared Evidence Validation
-> Invisible Demand and Human Effort Intelligence
-> Capacity-Aware Intervention Simulator
-> Human Approval
-> Reverse Ticketing
-> Demand Recovery
-> Leadership Command Center

## Evidence Sources

- Anonymous voluntary feedback
- Service friction and abandoned requests
- Aggregate university records
- Institutional pressures and academic events

## Core Safeguards

- Completely silent demand remains unknown.
- Identify population-level support gaps.
- Never diagnose individual students.
- Never treat overlapping evidence as unique students.
- Display evidence confidence and uncertainty.
- Consider available capacity before recovering demand.
- Require human approval before intervention execution.
- Task completion does not equal problem resolution.
- Distinguish simulated projections from observed outcomes.
- Provide a separate emergency support pathway.
- Use synthetic data throughout the hackathon.

## Integration

All modules share one frontend, one backend,
one database architecture and common API contracts.

Read API_CONTRACTS.md before implementing features.

Use shared identifiers to connect findings, simulations,
interventions, tasks and outcomes.

Each module should have its own FastAPI router.
Member 1 registers routers in the central application.

The current frontend design and placeholder pages are
temporary and may be redesigned during development.

Do not introduce separate applications or databases.
