# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Local business owners and operators who need a clearer view of how their business is performing and what to do next. The primary audience and account-creation action were confirmed for this redesign.

## Product Purpose

Nexora connects a local business's operational data to business understanding, investigation, decision evaluation, and governed action. Success means an owner can understand the available evidence, assess a change before acting, and keep consequential actions under clear control.

## Positioning

Nexora combines a Local Business Brain with Business Autopsy, recommendations, a Decision Simulator, and governed Autopilot workflows. The product direction is **Understand → Investigate → Evaluate → Act**. Do not claim autonomous execution, causal certainty, or live integration coverage beyond what the current application demonstrates.

## Operating Context

Owners work across operational and intelligence areas, including orders, inventory, suppliers, expenses, reports, goals, and business analysis. The repository contains authenticated workspaces, account flows, a marketing site, and operational forms. Marketing walkthrough data must remain clearly labeled as illustrative; it is not connected business evidence.

## Capabilities and Constraints

- The current product is a Next.js App Router web application with React, TypeScript, Tailwind CSS, Supabase SSR/JS, and PostgreSQL migrations.
- Existing user-facing areas include Business Brain, Business Autopsy, recommendations, the Decision Simulator, reports, goals, Ask Nexora, Data Hub, POS/operations, and Autopilot governance.
- Preserve existing routes, authentication, membership-derived tenant context, data contracts, server actions, validations, and operational behavior during visual work.
- Feature presence in source does not establish production readiness or a completed end-to-end integration.
- Keep simulator calculations deterministic and distinguish scenarios from real outcomes. Autopilot interfaces must make approval and execution state explicit.
- Staging-only Supabase safeguards and the Vercel production deployment gate are durable constraints.

## Brand Commitments

- Product name: Nexora.
- Personality: calm confidence, intelligence, clarity, precision, and quiet sophistication.
- Approved direction: **Premium Intelligence** — sophisticated, warm, minimal, precise, enterprise-grade, and technology-forward.
- Brand foundation: Ivory `#F6F7EB`, Fiery Terracotta `#E94F37`, and Gunmetal `#393E41`.
- Support light, dark, and system-preference themes. Use WCAG 2.2 AA contrast as the minimum for applicable text and controls.
- Primary marketing action: create an account.

## Evidence on Hand

- The current codebase and route tree are the evidence for implemented workflows; consult source and tests before describing a capability as complete.
- Brand logo asset: `public/nexora.logo.png`.
- The public website contains illustrative product previews. Do not invent customers, testimonials, benchmarks, pricing, or connected-business results.

## Product Principles

1. Keep business evidence and illustrative material visibly distinct.
2. Show when required data is unavailable; never make failure look like a healthy zero.
3. Make recommendations and assumptions inspectable before a decision.
4. Keep consequential operations governed, permissioned, and auditable.
5. Preserve tenant isolation and server-derived business context.

## Accessibility & Inclusion

Target WCAG 2.2 AA contrast for text and controls. Preserve keyboard access, visible focus, semantic controls, reduced-motion preferences, readable forms, and responsive use from phone through desktop.
