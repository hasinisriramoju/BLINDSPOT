# BLINDSPOT Component Inventory (`docs/COMPONENT_INVENTORY.md`)

## 1. Existing Shared Primitives (`frontend/src/components/ui/`)

Implemented in Phase 2 and exported from `@/components/ui`:

| Component | Purpose | States Supported |
|---|---|---|
| `PageHeader` | Page title, description, optional `breadcrumbs`, `badge`, `actions` | Standard |
| `SectionHeader` | Section heading, description, right action slot | Standard |
| `Card`, `Button`, `Badge` | Core surface, action buttons (`primary`, `secondary`, `danger`), status badges | Disabled, focus |
| `MetricCard` | KPI card with `EvidenceStatus`, `AccessibleTooltip`, `href`; renders `Unknown` for `null` | Populated, Unknown |
| `EvidenceStatus` | `observed`, `estimated`, `possible`, `unknown` + confidence badge | Icon + text |
| `DataModeLabel` | `synthetic`, `projected`, `observed`, `mock` mode pills | Icon + text |
| `SyntheticDataBanner` | Institutional synthetic-data & non-clinical disclosure | Standard |
| `DataFreshnessIndicator` | Reporting window and partial-data warning | Populated, Partial |
| `DateRangeFilter` | ISO `startDate` / `endDate` selector with inline range validation | Valid, Invalid |
| `ChartContainer` | Standardized wrapper for Recharts/SVG charts | Loading, Empty, Error, Populated |
| `MetricExplanation` | Expandable formula, source, and limitation disclosure | Collapsed, Expanded |
| `LoadingSkeleton` | Accessible pulse skeleton (`role="status"`) | Loading |
| `EmptyState` | Explicit empty-state card with optional CTA | Empty |
| `ErrorState` | Explicit error alert with retry button (`role="alert"`) | Error |
| `InsufficientEvidenceState` | Amber warning card listing missing/partial inputs | Insufficient evidence |
| `PriorityIndicator` | `low`, `medium`, `high` priority badge with icon | Icon + text |
| `StatusIndicator` | `neutral`, `success`, `warning`, `danger` badge with icon | Icon + text |
| `EvidenceDrawer` | Keyboard-accessible (`Escape`) slide-over drawer for `EvidenceDetailItem[]` | Open, Closed, Empty |
| `ResponsiveTable` | Generic typed table with internal `overflow-x-auto` and empty fallback | Populated, Empty |
| `ActionLink` | Typed React Router CTA link (`inline` / `button`) | Standard |
| `AccessibleTooltip` | Hover + focus + click tooltip (`aria-describedby`) | Open, Closed |

---

## 2. Planned Module 01 Command Center Components (Phase 6)

To be created inside `frontend/src/modules/dashboard/components/` without modifying shared UI primitives:

- `InstitutionalPulse.tsx` — Area B 3-lens interactive selector (`Demand Pressure`, `Service Fragmentation`, `Access Delay`).
- `LensInvestigationPanel.tsx` — Area C contextual panel with Recharts weekly demand-vs-capacity chart and lens-specific next steps.
- `PriorityFindingsPanel.tsx` — Area D finding cards triggering `EvidenceDrawer`.
- `DemandIceberg.tsx` — Area E conceptual 4-layer interactive SVG + limitation detail panel.
- `ServiceCoveragePanel.tsx` — Area F voluntary survey coverage funnel & unavailable fallback.
- `HumanEffortOverview.tsx` — Area G operational friction & recoverable-hours summary.
- `DepartmentIntelligencePanel.tsx` — Area H 12-department interactive map + `ResponsiveTable` toggle.
- `ActionJourneyTimeline.tsx` — Area I 6-stage lifecycle progress bar driven by live integration state.
- `OutcomeOverviewPanel.tsx` — Area J baseline vs. projected vs. observed comparison card.
