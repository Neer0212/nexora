# Nexora

**Nexora is an intelligent operating system for local businesses.** It brings operational data into one workspace so a business can understand what is happening, investigate why performance changed, evaluate decisions, and govern what happens next.

Nexora's product direction is:

**Business data → Understanding → Decisions → Execution → Learning**

The repository contains a Next.js application and a growing set of deterministic business-intelligence and operations workflows. A route or UI being present does not by itself mean that the feature is fully integrated, remotely certified, or production-ready.

## Product areas

- **Business Brain** — a structured view of business context and operational signals.
- **Business Autopsy** — evidence-backed investigation of business performance and operational changes.
- **Decision Simulator** — deterministic scenario calculations and trade-off exploration.
- **Recommendations** — rule-based recommendations with lifecycle state.
- **What Changed** — period and domain comparisons.
- **Ask Nexora** — guided answers over supported business metrics and evidence.
- **Autopilot** — governed action proposals, approvals, and simulation. Real-world autonomous execution is not implied.
- **POS and operations** — products, customers, orders, returns, inventory, suppliers, purchases, and expenses.
- **Data Hub, reports, goals, and analytics** — supporting data and management workflows.

Calculations and evidence should remain transparent and deterministic unless a feature explicitly documents otherwise. Illustrative demo data must not be presented as connected business evidence.

## Technology

- Next.js 16 App Router
- React 19 and TypeScript
- Tailwind CSS 4
- Supabase SSR and Supabase JS
- PostgreSQL with forward-only SQL migrations
- Vitest and Testing Library for automated tests
- ESLint for static analysis

The application runs on Next.js. Vite-related packages are used by the Vitest test tooling; they are not the application runtime. Drizzle packages are present in the dependency graph, but should not be assumed to be the active persistence layer.

## Requirements

- Node.js **24.x**
- npm
- A separately configured **staging** Supabase project for local application runtime

## Local development

Install the locked dependencies:

```bash
npm ci
```

Prepare the staging configuration using the checked-in example:

```text
config/staging.env.example
```

Create a local `.env.staging.local` file with the staging environment values required by that example. Keep credentials out of Git, issues, logs, screenshots, and pull requests.

The guarded scripts deliberately validate staging configuration and prevent the application from using production configuration:

```bash
npm run env:check
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Use the guarded wrapper for application commands:

```bash
npm run build
npm run start
```

Do not bypass the wrapper to work around an environment check. Do not put production credentials in `.env.staging.local`. The launcher deliberately does not load `.env.local` as its staging configuration.

## Quality checks

Run the checks locally:

```bash
npm run lint
npx tsc --noEmit --incremental false
npm test
```

- `npm run lint` runs ESLint.
- The TypeScript command performs a no-emit type check.
- `npm test` runs the Vitest suite.

The GitHub Actions CI workflow runs dependency installation, lint, TypeScript, and Vitest on pull requests and pushes to `master`. It does not deploy the application or access a Supabase environment.

## Data and security boundaries

Nexora is multi-tenant software. Protected server routes and actions must derive the signed-in user, verify business membership and permissions, and scope data access to the authorized business. Client-supplied business identifiers are not an authorization boundary. Database RLS, grants, constraints, and authorized RPC contracts remain essential.

Environment guardrails in `scripts/staging-next.mjs`, `scripts/staging-environment.mjs`, and `src/lib/supabase/config.mjs` are security controls. Do not weaken them for convenience.

### Database changes

SQL migrations under `supabase/migrations/` are forward-only history.

- Never edit an already-applied historical migration to repair drift.
- Add a reviewed forward migration for an approved schema change.
- Reconcile migration history, application contracts, RLS, grants, RPC authorization, and historical-data compatibility before proposing remote changes.
- Do not run migrations or SQL against staging or production without explicit authorization for that operation.
- Local PostgreSQL tests do not certify managed Supabase schema parity, live JWT/RLS behavior, or backup restoration.

Never commit environment files, service-role keys, access tokens, customer data, or production data.

## Engineering workflow

1. Inspect `git status --short` and the relevant diffs before starting work. Preserve existing local modifications and untracked evidence.
2. Read the relevant guide under `node_modules/next/dist/docs/` before changing Next.js APIs; use the documentation shipped with the installed version.
3. Keep domain calculations deterministic and separate from UI and side effects where practical.
4. Preserve explicit loading, empty, unavailable, and error states. A failed read must not masquerade as a genuine zero or empty dataset.
5. Test tenant scoping and authorization at the server boundary.
6. Report exactly which checks were run. Do not claim remote certification, deployment, or browser testing without direct evidence.

## Current readiness

The repository contains substantial product implementation and automated tests, but **a passing local test suite is not a production-readiness certification**.

The latest checked-in security/release evidence records unresolved staging certification work, including managed schema and historical-data verification, effective JWT/RLS workflows, dependency advisory disposition, and backup/restore verification. Treat release readiness as **not certified** until fresh evidence closes those gates.

Do not claim that migrations have been applied remotely, that staging matches the repository, or that production deployment is healthy without current verification.

## Repository

- Default branch: `master`
- Application source: `src/`
- Database migrations: `supabase/migrations/`
- Tests: `tests/`
- Staging configuration example: `config/staging.env.example`

### Hosted preview builds (Vercel)

The guarded launcher also accepts staging configuration from the deployment platform when `.env.staging.local` is not present. Configure these three environment variables for **Preview** deployments only:

- `NEXT_PUBLIC_NEXORA_ENVIRONMENT=staging`
- `NEXT_PUBLIC_SUPABASE_URL=https://zhkvjxttphydtzpbraak.supabase.co`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = the staging project's publishable key (or staging anon key)

The same validation used locally still runs: the URL must match the approved staging project, and the key must be a publishable/anon key for that project. Never configure production or service-role credentials as preview build inputs. Production deployment remains gated until production readiness is separately certified.


### Vercel deployment gate

The Vercel project currently skips Git-triggered Production builds through its Ignored Build Step while Nexora's production release-readiness gates remain uncertified. Preview builds remain enabled and must use the approved staging Supabase URL and a staging publishable/anon key. This is a temporary safety gate, not a production deployment or certification.
