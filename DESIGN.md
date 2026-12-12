# BLINDSPOT Design System & Enterprise Experience (`DESIGN.md`)

**Tagline**: *See beyond the visible.*  
**Primary User**: Director / Head of Student Wellbeing  
**Visual Benchmark**: Linear's restraint and clarity, Stripe's typography and numerical hierarchy, Grafana's analytical inspection, ServiceNow's connected action lifecycle.

---

## 1. Design Principles

1. **Decision Cockpit, Not Static Reporting**: Every primary metric leads to investigation, evidence inspection, capacity-aware simulation, accountable action, and outcome verification.
2. **Honesty About Evidence & Uncertainty**: Visually separate `Observed`, `Estimated`, `Possible signal`, and `Unknown` (`null` -> `"Unknown"`, never `0`). Never mix survey cohort counts with operational queues.
3. **Calm Enterprise Restraint**: No purple gradients, neon accents, decorative gauges, stock photos, heavy shadows, or constant animations.
4. **Accessible & Screen-Share Ready**: Legible at `1280px` and `1440px` without crowding; color is always paired with icons, text badges, or structural indicators.
5. **Motion Respect**: Subtle state transitions only (`150ms`), respecting `prefers-reduced-motion: reduce`.

---

## 2. Original Visual Identity

- **Symbol**: Minimal concentric aperture / radar-lens geometry (outer partial ring, inner ring, focal center point) representing institutional visibility into overlooked support gaps—avoiding clinical crosses, robot heads, or ServiceNow branding.
- **Wordmark**: `BLINDSPOT` paired with `"Wellbeing Intelligence"` in the sidebar and login screen.

---

## 3. Semantic Color Tokens

> **Alignment Note**: The Master Specification / Phase 5 prompt proposes `#193549` / `#487A9B` / `#42947C` / `#F3F5F7` / `#B5473C` / `#A66D13`. Per `docs/DESIGN_SYSTEM.md` and `frontend/src/index.css`, the finalized repository tokens below are retained as primary CSS variables (with steel-blue `#487A9B` available for secondary comparison chart series).

| Token | Hex | Semantic Role |
|---|---|---|
| `--color-primary` | `#142D3B` | Sidebar navigation, primary institutional chrome |
| `--color-accent` | `#168575` | Active states, primary interactive CTAs, focus ring |
| `--color-background` | `#F5F7FA` | Application canvas |
| `--color-surface` | `#FFFFFF` | Cards, panels, drawers, header |
| `--color-foreground` | `#172B3A` | Primary headings and numerical KPIs |
| `--color-muted` | `#64748B` | Secondary labels, captions, Unknown values |
| `--color-border` | `#E2E8F0` | 1px restrained structural borders |
| `--color-success` | `#15803D` | Verified improvement, positive capacity balance |
| `--color-warning` | `#B45309` | Estimated findings, partial coverage, amber attention |
| `--color-danger` | `#B91C1C` | Critical operational deficits, worsened outcomes |
| Chart Secondary (optional) | `#487A9B` | Secondary comparison series (e.g., capacity line vs. demand bars) |

---

## 4. Typography, Spacing & Radius

- **Font Stack**: `"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` with `tabular-nums` for aligned metrics and tables.
- **Scale**:
  - Page heading (`PageHeader`): `24px–30px` (`text-2xl` / `text-[28px]`, `font-semibold`, tight tracking).
  - Section heading (`SectionHeader`): `18px` (`text-lg`, `font-semibold`).
  - Numerical KPI: `24px–28px` (`font-semibold`, `tabular-nums`).
  - Body / supporting text: `14px` (`text-sm`) and `12px` (`text-xs`).
- **Spacing & Radius**: `4px` / `8px` grid (`gap-4`, `gap-6`, `p-5`, `p-6 lg:p-8`); card radius `rounded-xl` (`12px`); interactive controls `rounded-lg` (`8px`); hairline `border border-border` without heavy drop shadows.

---

## 5. Chart & Data Visualization Rules

- **Recharts** for weekly demand-vs-capacity bar/line comparisons and funnel comparisons; **lightweight accessible SVG** for the conceptual Demand Iceberg and 12-Department Network.
- Direct axis labels, high-contrast tooltips, clear legends, and explicit units (`slots/week`, `days`, `requests`).
- **Tail-Window Honesty**: `data/seed/service_capacity.json` supplies 4 complete 7-day weeks (`Nov 10`–`Dec 7`). Never plot extrapolated bars for `Dec 8–9`; show an explicit `DataFreshnessIndicator` note.
- **Conceptual Visuals**: Non-proportional diagrams (Demand Iceberg) must carry a visible `"Conceptual illustration — not drawn to scale"` caption.

---

## 6. Accessibility & Responsive Breakpoints

- **Breakpoints**: `1440px` (wide desktop), `1280px` (laptop), `1024px` (lg sidebar threshold), `768px` (tablet), `390px` (mobile), `320px` (narrow mobile).
- **No Horizontal Page Overflow**: Grids collapse cleanly (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` / `12`-col grid); wide tables scroll inside `ResponsiveTable` (`overflow-x-auto`).
- **Keyboard & Screen Readers**: Skip link, `aria-current="page"`, `aria-pressed` / `role="tab"` on institutional lenses, `Escape` closes `EvidenceDrawer` and mobile drawer, visible `:focus-visible` `2px` `--color-accent` outline.
