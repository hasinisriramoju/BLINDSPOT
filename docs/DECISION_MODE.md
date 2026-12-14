# BLINDSPOT Guided Decision Mode (`docs/DECISION_MODE.md`)

**Role**: Shared navigation and guided institutional investigation experience within Module 01 (`feature/platform`), **not** an eighth module.  
**Entry Point**: `"Explore and resolve this issue"` CTA on `GuidedAttentionCard` (`?view=decision&df=F001&stage=discover`).

---

## 1. Six-Stage Architecture & Component Reuse

| Stage | Primary Question | Reused Module 01 Components | Linked Module Boundary |
|---|---|---|---|
| **1. Discover** | *What is the institutional problem and why does it matter?* | Finding summary, official problem alignment, `why_attention_needed`, metrics | Module 01 (`Command Center`) |
| **2. Validate** | *What does the available evidence actually support?* | `FindingEvidenceDrawer`, `EvidenceStatus`, `InsufficientEvidenceState` | Modules 02 & 03 (`/listening`, `/demand`) |
| **3. Understand** | *Why is this problem occurring across departments?* | `LensInvestigationPanel` (`fragmentation`), `HumanEffortOverview` | Module 04 (`/human-effort`) |
| **4. Simulate** | *What are the capacity consequences of different decisions?* | Persisted `simulations` filtered by `finding_id`, or honest pending state | Module 05 (`/simulator`) |
| **5. Approve** | *Should leadership convert this into an accountable action?* | Linked `action_tickets` filtered by `finding_id`, human approval guardrail, ServiceNow `mock`/`live` indicator | Module 06 (`/ticketing`) |
| **6. Verify** | *Did the implemented action improve student access?* | `OutcomeOverviewPanel`, baseline vs. projected vs. observed comparison | Module 07 (`/recovery`) |

---

## 2. Context Preservation Across Modules (`contextLinks.ts`)

`buildModuleContextLink()` propagates non-PII pseudonymous identifiers via URL query parameters:
- `finding_id`, `department_id`, `simulation_id`, `intervention_id`, `task_id`, `outcome_id`, `start_date`, `end_date`.
- **No secrets or student identities** are ever placed in URLs.
- **Teammate Adoption Note**: Modules `02`–`07` currently keep their default routes (`/listening`, `/demand`, `/human-effort`, `/simulator`, `/ticketing`, `/recovery`); reading these optional query parameters is proposed for team agreement and requires no breaking contract changes.

---

## 3. Finding-Linked Workflow Completion Rules

`ActionJourneyPanel.tsx` and `DecisionModeWorkspace.tsx` follow the strict chain:
$$\text{Finding} \rightarrow \text{Evidence} \rightarrow \text{Simulation} \rightarrow \text{Approved Intervention} \rightarrow \text{Task} \rightarrow \text{Outcome}$$
- Module availability (`module_availability.*`) **never** marks a finding's stage as completed.
- Unrelated aggregate tasks or simulations for other findings never complete the selected finding's journey.
- Navigating to Stage 5 (**Approve**) **never** auto-approves or auto-creates an institutional ticket.

---

## 4. ServiceNow Integration Boundary

Module 01 displays `task_id`, `department_id`, `status`, `due_date`, `outcome_review_date` (when present), `external_ticket_id` (when returned), and `integration_mode` (`mock` | `live`). All ticket creation and ServiceNow adapter execution belong exclusively to Member 4 (`feature/workflow`).
