# Module 01 — Leadership Command Center UX Specification (`docs/MODULE_01_UX_SPEC.md`)

**Route**: `/` (alias `/dashboard`)  
**Owner**: Member 1 (`feature/platform`)  
**Scope**: UX & interaction specification for Areas A–J prior to Phase 6 implementation.

---

## 1. Decision-Cockpit Information Hierarchy (Areas A–J)

The Command Center answers five leadership questions in top-to-bottom progression: *What is happening? -> Why? -> What evidence? -> What can we do? -> Did it work?*

### Area A — Compact Workspace Header
- `PageHeader` (`Leadership Command Center`) + University identity (`Demo University`), role (`Director of Student Wellbeing`), `DateRangeFilter` (`2026-11-10` to `2026-12-09` default), `DataFreshnessIndicator` (noting 4 complete workload weeks; Dec 8–9 unrecorded), and `DataModeLabel` (`synthetic`).

### Area B — Institutional Pulse (3 Interactive Lenses)
Replaces disconnected static KPI cards with a 3-column interactive selector (`role="tablist"`, keyboard arrow/Enter support):
1. **Demand Pressure (`+40%` referrals)**: `500` previous -> `700` current (`D001`, 30d), sparkbar/delta indicator, `Observed` status.
2. **Service Fragmentation (`12` departments)**: Institution-wide fragmented pathways & `40 hrs/wk` admin overhead in `D001`, `Observed` / `Estimated` status.
3. **Access Delay (`21 days` typical wait)**: Median completed booked wait (`420` bookings), `300` active backlog, `100` weekly slots, `Observed` status.
- **Selection Behavior**: Active lens highlights with `border-accent bg-surface` and updates **Area C** immediately (persisted in URL `?lens=demand|fragmentation|access`).

### Area C — Contextual Investigation Workspace (12-col main workspace)
Dynamically switches view based on the selected Area B lens:
- **Demand Lens**: Recharts weekly demand vs. capacity chart (`100` slots/wk capacity line vs. weekly referral/booking pressure across 4 complete weeks), referral growth (`+40%`), weekly capacity shortage, `240` abandoned booking signals, and `ActionLink` to `/demand`.
- **Fragmentation Lens**: Compact 12-department relationship/capacity view, duplicate admin workload (`40 hrs/wk` in `D001`, `20 hrs/wk` recoverable in `intervention_options.json`), HEI summary (from Member 3 when integrated, or `Pending Module 04` state), and `ActionLink` to `/human-effort`.
- **Access Lens**: `21`-day median wait, `300` active backlog, `100` weekly slots (`50` productive hrs @ `30 min`), capacity pressure ratio, intervention capacity context (`+40` slots if `20` admin hrs recovered), and `ActionLink` to `/simulator`.

### Area D — Guided Attention & Decision Mode Entry (`?view=overview` vs. `?view=decision`)
- **Default Overview**: Displays only the single highest-priority finding (`GuidedAttentionCard`) with `"Why this needs your attention"`, `"Explore and resolve this issue"` (opens **Decision Mode** at `?view=decision&df=F001&stage=discover`), `"View supporting evidence"` (`FindingEvidenceDrawer`), and `"See all findings"` (`?view=findings`).
- **Decision Mode**: 6-stage horizontal stepper (`Discover` -> `Validate` -> `Understand` -> `Simulate` -> `Approve` -> `Verify`) answering one primary question per stage while reusing existing Module 01 components and preserving context via URL parameters. See `docs/DECISION_MODE.md`.

### Area E — Demand Iceberg (Conceptual SVG)
Interactive 4-layer SVG diagram explicitly labelled **"Conceptual illustration — not drawn to scale"**:
1. **Active visible demand** (`700` referrals / `300` active queue — `Observed`)
2. **Verified unmet demand outside queue** (`240` abandoned attempts; `E001`/`E003` deduplicated — `Observed` / `Estimated`)
3. **Possible friction signals** (`180` voluntary feedback reports; `40` pending — `Possible`, non-clinical)
4. **Unknown / silent demand** (`Unknown` — `null`, never fabricated)
- Selecting a layer displays its exact definition, source, and limitations, plus `ActionLink` to `/demand`.

### Area F — True Service Coverage
- Consumes Member 2 / `survey_aggregates.json` coverage metrics (`D001`: `72/400` responses = `18%`, `49` reported unmet need; or Member 2's `TSC`/`UDR`/`UDM` when Module 03 API is live).
- Explicitly displays sample size, cohort warning (*"Voluntary survey cohort — never sum with operational queue"*), and renders an explicit **Unavailable** state when zero survey responses exist.

### Area G — Human Effort Intelligence Overview
- Displays `D001` `50` productive hrs/wk vs. `40` admin hrs/wk and `20` potentially recoverable admin hrs (`intervention_options.json`), plus HEI score when Module 04 is integrated (or `Awaiting Module 04 HEI calculation`).
- Explicitly notes: *"Measures institutional process friction, not student mental-health risk."* Link to `/human-effort`.

### Area H — Department Intelligence Overview (`D001`–`D012`)
- Compact 12-node interactive SVG map paired with an accessible `ResponsiveTable` toggle/alternative showing all 12 departments (`university.json`), weekly capacity, wait days, backlog, and survey coverage (suppressing/flagging small cohorts like `D009` at `5%`).
- Cross-department referral edges render **only** when actual referral-journey links are available from Module 04; otherwise shows a clear `"Cross-department handoff links awaiting Module 04 integration"` notice rather than random edges.

### Area I — Institutional Action Journey
- 6-stage connected timeline: `Problem detected` → `Evidence validated` → `Intervention simulated` → `Human approval` → `Implementation` → `Outcome evaluation`.
- Driven strictly by live DB/module state (`module_availability`, `action_summaries`, `outcome_summaries`)—stages without persisted records remain `Pending`, never shown as completed.

### Area J — Outcome Overview
- Distinctly labels **Baseline**, **Projected (Simulated)**, and **Observed (Post-Intervention)** columns.
- Supports `Awaiting outcome data` (default before Member 4 actions complete), `Effective`, `Partially effective`, `Ineffective`, and `Insufficient evidence` without fabricating positive results.

---

## 2. Responsive Layout & Progressive Disclosure

| Viewport | Layout Behavior |
|---|---|
| `1440px` / `1280px` | Persistent collapsible sidebar + 12-col workspace; Areas A–D fit cleanly in initial scroll; Areas E–J follow in 2-column analytical rows |
| `1024px` | Collapsed-ready sidebar; 2-column grid for Areas E–J |
| `768px` (Tablet) | Mobile drawer trigger; 2-column lenses stack cleanly (`sm:grid-cols-2 lg:grid-cols-3`) |
| `390px` / `320px` (Mobile) | Mobile drawer, single-column stacked cards, `ResponsiveTable` internal horizontal scroll (`overflow-x-auto`), zero page-level horizontal overflow |

---

## 3. Why These Interactions Improve Decision-Making & Complexity Risks

- **Why it helps leadership**: Moving from **Institutional Pulse (Area B)** → **Contextual Investigation (Area C)** → **EvidenceDrawer (Area D)** → **Module 03–07 deep-links** keeps the Director focused on *one causal chain* rather than scanning 15 disconnected charts.
- **Complexity risks to guard against in Phase 6**:
  1. *First-screen density*: Keep Areas E–J below the primary fold and use tabs/drawers (`EvidenceDrawer`, `MetricExplanation`) for deep metadata.
  2. *Duplicate sibling logic*: Consume `/api/dashboard` aggregation rather than computing HEI/TSC/simulations inside `DashboardPage.tsx`.
  3. *Responsive SVG crowding*: Pair the 12-department SVG with `ResponsiveTable` so `320px`–`768px` users never struggle with tiny SVG nodes.
