# BLINDSPOT Team Responsibilities

## Member 1 - Platform Lead

Branch: feature/platform

Responsibilities:
- Leadership Command Center
- Shared application layout
- Navigation and design system
- Shared database configuration
- API integration
- Authentication and access control
- Pull request review
- End-to-end testing and deployment

Owned frontend folders:
- src/modules/dashboard/
- src/components/
- src/layouts/
- src/services/
- src/types/

Owned backend files:
- app/modules/dashboard/
- app/main.py
- app/database.py

## Member 2 - Demand Intelligence

Branch: feature/demand

Responsibilities:
- Anonymous Listening Engine
- Shared Evidence Validation
- Invisible Demand Intelligence
- Multiple evidence sources
- Evidence confidence and uncertainty
- Population-level support gaps

Owned frontend folders:
- src/modules/listening/
- src/modules/demand/

Owned backend folders:
- app/modules/evidence/
- app/modules/demand/

## Member 3 - Capacity Intelligence

Branch: feature/simulator

Responsibilities:
- Human Effort Intelligence
- Staff workload analysis
- Capacity-Aware Intervention Simulator
- Intervention feasibility
- Demand-capacity mismatch
- Explainable projections and assumptions

Owned frontend folders:
- src/modules/human-effort/
- src/modules/simulator/

Owned backend folders:
- app/modules/human_effort/
- app/modules/simulator/

## Member 4 - Workflow and Recovery

Branch: feature/workflow

Responsibilities:
- Reverse Ticketing Engine
- Intervention approval
- Department task assignment
- Task status tracking
- Demand Recovery Engine
- Before-and-after outcome verification

Owned frontend folders:
- src/modules/ticketing/
- src/modules/recovery/

Owned backend folders:
- app/modules/ticketing/
- app/modules/recovery/

## Shared Rules

- Work only on your assigned branch.
- Do not push directly to main or develop.
- Submit pull requests targeting develop.
- Use the shared API contracts and TypeScript types.
- Use the common database configuration.
- Create module-specific models and schemas.
- Coordinate shared model registration with Member 1.
- Do not modify another member's module without approval.
- Coordinate changes to shared files with Member 1.
- Do not commit API keys or private student information.
- Test your module before submitting a pull request.
- Commit and push regularly.
- Do not force-push or bypass Git hooks.
- Use contract-compatible mock data until dependencies
  are available, then connect the real module APIs.

## AI Coding Assistants

Before implementing any feature, instruct your assistant
to read all documentation in the docs directory.

The assistant must follow your assigned responsibilities,
branch, folder ownership and integration contracts.
