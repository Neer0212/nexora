---
name: Nexora 2.0
---

# Nexora 2.0 — Premium Intelligence

This is the approved redesign direction supplied by the product owner. It replaces the current visual treatment while preserving the product's behavior, content truth, and technical boundaries.

## Visual World

Premium Intelligence: warm, restrained enterprise software with precise typography, generous but efficient spacing, clear data hierarchy, quiet surfaces, and a distinctive terracotta action color. The public site demonstrates Nexora's actual product UI; authenticated screens prioritize scanability and task completion.

## Brand Palette

| Role | Value | Use |
|---|---|---|
| Ivory | `#F6F7EB` | Primary light canvas and warm text on dark surfaces |
| Fiery Terracotta | `#E94F37` | Brand highlight and action family; use a contrast-tested shade for text and button labels |
| Gunmetal | `#393E41` | Primary ink, navigation structure, and dark-theme foundation |

All color use is expressed through CSS custom properties and semantic Tailwind tokens. Light and dark themes use separate surface, text, border, focus, and status tokens. Never rely on a palette inversion.

## Type and Layout

- Keep the existing Geist Sans and Geist Mono font assets to avoid new network font dependencies.
- Use a compact, consistent type scale for application screens, with tabular numerals for financial values.
- Use constrained page widths, stable grid spacing, strong alignment, and deliberate responsive breakpoints.
- Prefer hairline borders and one restrained elevation level. Avoid nested cards, decorative glass, and oversized rounded pills.

## Components and Interaction

- Shared buttons, form controls, navigation, panels, tables, badges, page headers, empty/error states, and chart containers use semantic tokens.
- Primary actions use the accessible terracotta family; statuses retain distinct success, warning, danger, and information meanings.
- Theme preference supports light, dark, and system modes, persists locally, and initializes before first paint.
- Visible focus, 44px touch targets where practical, reduced-motion support, responsive navigation, and accessible labels are required.
- Motion is brief and state-driven. Do not add scroll-triggered reveals or decorative loops to task-focused screens.

## Surface Direction

- Public site: explain **Understand → Investigate → Evaluate → Act**, show the real product shape, label illustrative previews, and lead to account creation.
- Authenticated app: retain recognizable workflows while creating one consistent shell, navigation hierarchy, spacing system, and component vocabulary.
- Operational screens: prioritize completing forms, scanning tables, and reading status accurately over marketing effects.
- Autopilot and simulator: distinguish a proposed or simulated action from an approved or executed one.

## Evidence and Constraints

- Do not fabricate customer proof, live integration status, outcomes, or business metrics.
- Preserve route behavior, authentication, tenant scoping, calculations, and existing data-fetching contracts.
- Keep staging-only Supabase safeguards and the production deployment gate intact.
- This redesign is code-first. Landing and showcase work is implemented in the application and reviewed in a browser.
