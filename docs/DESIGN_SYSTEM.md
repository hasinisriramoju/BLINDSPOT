# BLINDSPOT Design System

## Design Direction

Premium enterprise SaaS.
Clean, professional, accessible and data-focused.
Avoid excessive gradients, animations and decorative elements.

## Technology

- React and TypeScript
- Tailwind CSS
- Lucide React for icons
- Recharts for charts
- Shared reusable UI components

## Colours

Primary: #142D3B
Accent: #168575
Background: #F5F7FA
Surface: #FFFFFF
Foreground: #172B3A
Muted: #64748B
Border: #E2E8F0
Success: #15803D
Warning: #B45309
Danger: #B91C1C

Use the shared Tailwind design tokens.
Do not introduce independent colour palettes.

## Typography

Inter when available, with system font fallback.
Page headings: text-2xl font-semibold
Section headings: text-lg font-semibold
Body text: text-sm
Supporting labels: text-xs or text-sm

## Layout

- One shared sidebar and application layout
- Consistent page padding
- Cards use rounded-xl and subtle borders
- Avoid unnecessary shadows
- Support desktop and mobile layouts

## Shared Components

Import components from src/components/ui.

Available components:
- Button
- Card
- Badge
- PageHeader

Do not recreate these independently.

## Data Presentation

- Clearly label synthetic data.
- Unknown demand must be displayed as Unknown, not zero.
- Distinguish projections from measured outcomes.
- Display evidence confidence where relevant.
- Do not rely only on colours to communicate status.
- Never display identifiable student information.

## Ownership

Member 1 owns global styling, shared layout and UI components.
Other members own their assigned module pages.
Discuss shared component changes before modifying them.
