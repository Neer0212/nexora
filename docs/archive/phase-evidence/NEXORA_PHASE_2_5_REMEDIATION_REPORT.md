# Nexora Phase 2.5 remediation report

Date: 2026-11-15. Verdict: **INCOMPLETE — local implementation prepared; database rollout and operational acceptance remain blocked.**

## Baseline and preservation

The initial repository matched the authorized baseline: branch `fix/security-remediation-phase-2`, HEAD `0a1267ae7a01e8b17db33d417a7adfbc88f102ad`, 13 modified tracked files, 11 untracked files, no staged changes, 658 tracked paths with none missing. The initial tracked diff contained 434 insertions and 92 deletions. The annotated `v1.0.0-phase-a` tag dereferences to `b900be6`; the tag object is a different Git object.

Before editing, the complete working tree, including `.git`, ignored environment files, dependencies, build artifacts, and tracked/untracked work, was archived outside the repository:

`C:/Users/Neer/.codex/visualizations/2026/11/15/01a1dd9e-e37b-75d3-ba21-18aed1461b1a/nexora-phase25-baseline/complete-working-tree.zip`

Archive size: 684,319,716 bytes. SHA-256: `c7432391c407cc86ac9ef39a664bba2f134f6edd8acfd9ad345c5ab843c05cf8`. Sibling `inventory.json`, `verification.json`, `tracked-changes.patch`, and `staged-changes.patch` preserve inventory and Git evidence. All 44,278 archived entries were verified against the source. Two Windows junction target strings use normalized slashes in the ZIP; the manifest retains original strings and equivalent resolved targets were verified. The archive contains sensitive environment data and must remain private. Archive verification is not a database restore rehearsal.

The branch and HEAD remain unchanged. No commit, push, merge, reset, clean, stash, branch switch, deployment, or remote database operation was performed. Existing migrations 0001–0021 were not edited during Phase 2.5. Their pre-existing modifications, including untracked 0020/0021, remain preserved.

Final Git inventory: 79 modified tracked files, 40 untracked files when directory entries are expanded, zero staged files. Relative to the starting snapshot, this phase modified 73 non-ignored files and added 29, plus the ignored staging configuration. Final hash verification found zero mismatches across 34 protected original files and no missing original tracked/untracked paths. Final integrated verification: 987/987 tests across 61 files; TypeScript exit 0; ESLint zero errors with 17 warnings in unchanged bundled skill code; whitespace check exit 0.

## Environment isolation

The preserved `.env.local` targets production. Cached Supabase metadata identifies staging but does not prove connectivity, project ownership, or deployed definitions. No usable staging public key or database connection was found. Supabase CLI, psql and Docker were not available in inspected locations. No production connection was attempted.

Local `dev`, `build`, and `start` now use `scripts/staging-next.mjs`. The launcher reads a separate ignored `.env.staging.local`, validates the exact staging origin `https://zhkvjxttphydtzpbraak.supabase.co`, rejects privileged keys, refuses reuse of the original environment's public key, and blanks inherited/dotenv database credentials before Next.js loads standard environment files. Explicit blank overrides prevent Next.js from restoring production credentials. Original environment files are unchanged; the new staging file intentionally has an empty key. `config/staging.env.example` documents the required public configuration.

Browser/server clients, middleware and instrumentation enforce the same staging target. Client HTTP fetch rejects non-staging destinations and redirects. Opaque publishable keys cannot prove project identity offline; a successful configuration check would still not establish remote identity. The current check fails because a staging key is missing. This branch intentionally cannot run against production; a separately authorized future release must revisit this staging-only guard.

The missing `supabase/seed.sql` was not fabricated. Local seeding is explicitly disabled with no seed paths until an approved fixture exists. Gate 1 is **not satisfied** because remote identity and migration definitions were never read.

## Approved authorization

The Product Owner explicitly selected the existing roles. Owner/admin may perform all supported operations. Member may perform routine checkout, returns, customer/supplier work, purchase creation/receiving/cancellation, and expense writes. Only owner/admin may edit products, adjust stock manually, govern recommendations/Autopilot, or manage workspace settings. Viewer is read-only; unknown roles and capabilities fail closed. Manager/staff are deferred. Generation and refresh use `governance.manage`.

Application checks live in `src/lib/permissions.ts` and POS action helpers. Migration 0022 contains the matching database permission function and policies. Database enforcement is written but unexecuted; mocked role tests cannot establish live authorization.

## Defects and implemented changes

| Area / root cause | Local correction | Evidence limit |
| --- | --- | --- |
| Three lifecycle branches use invalid `pg_catalog.coalesce` syntax | Complete forward replacements in 0024 use valid `coalesce` and retain transition/audit logic | No PostgreSQL execution |
| Recommendation refresh writes protected lifecycle/identity fields and ignores errors | Minimal generated-field `refresh_recommendations` RPC; no direct-write or empty-data fallback; locked reconciliation preserves decisions | Application RPC responses mocked |
| Null confidence, object evidence and legacy categories/statuses lost during mapping/refresh | Nullable types and serializers; retain `legacyEvidence`; preserve every existing null confidence and object evidence; refresh rule-version provenance | Historical fixtures not rehearsed |
| Direct inserts could manufacture terminal recommendation states | Initial-state trigger requires pending with no lifecycle notes; sensitive table writes revoked | Static inspection only |
| Checkout trusts caller totals and old overload survives | Catalog price/cost/tax, quantities, bounded discount, customer/product tenancy, stock locks, atomic records and receipts in canonical RPC; obsolete overload dropped without CASCADE | Live concurrency/rollback not run |
| Catalog price override UI disagrees with authoritative pricing | Catalog unit price displayed read-only; explicit checkout confirmation wording and actual receipt total | DOM tests, no browser checkout |
| Returned enum missing in historical committed chain; return overload ambiguity | Preserve 0020 enum addition and 0021 removal; 0023 replaces four-argument return with keyed five-argument partial/full return RPC | Neither 0020 nor 0021 verified applied |
| Repeated/partial returns could over-refund or restore stock twice | Lock original/items; remaining-quantity counters; signed refund order/items/payment; scoped receipt replay; cumulative net cent allocation; full-only status transition | Valid real return remains required |
| Purchase schema mismatch and separate header/item writes | Atomic create RPC uses `quantity_ordered` and `total_amount` | Mock contract verified |
| Receiving races, duplicates and historically repeated product lines | Keyed receiving locks purchase/items/products; rejects excess/duplicate/invalid historical lines; atomic movement and immutable operation receipt | History and simultaneous requests untested |
| Purchase cancellation lacked actor history | Locked terminal transition records immutable receipt with actor and previous status | No database audit assertion yet |
| Product saves directly overwrite stock | RPC metadata save, explicit opening stock, single private stock/movement primitive; direct product/inventory writes revoked | Database grants unverified |
| Historical movements do not explain all current stock | Capture observed cutover balance and legacy movement sum without invented movements; reconcile only new version-25 movements against cutover | Not historical reconciliation certification |
| Membership-only authorization admits viewers | Approved capability matrix at action and SQL boundaries; notification deletion also requires write authority | Real JWT roles untested |
| RLS does not enforce foreign-reference tenancy | Historical scan plus tenant guards, immutable business/transaction parent identities, retained existing FKs and targeted indexes | Migration aborts on historical mismatch; no repair |
| RLS does not govern TRUNCATE and table revocation leaves column grants | Revoke dangerous inherited privileges and explicit sensitive column write privileges; private helpers have locked ownership/search paths and no public execute | Must inspect deployed role inheritance |
| Autopilot generator lacks persistence and invents approval/baselines | Explicit generation/persistence, deterministic proposal identity, always pending, provenance from same-business recommendation, explicit assumptions and workspace currency | No external execution; SQL projections remain labelled user assumptions |
| Read failures become empty success | Visible errors/retries for recommendations, Autopilot, POS data and receipts; strict operational loading by default for all current consumers | Default operational reads now reject incomplete input; no application caller opts out |
| Analytics drops signed refunds and omits order discount | Normalize posted operational ledger entries; retain source order status; allocate recorded header total with cent reconciliation; retain unallocatable headers explicitly | Allocation is analytical, never rewrites ledger |
| Expense retry can duplicate an inserted expense after lost response | Client-owned UUID insertion and exact same-tenant payload comparison on duplicate key | Edit/delete concurrency still ordinary scoped DML |
| Production-mode CSP has `unsafe-eval` | Remove it outside development, keep existing HSTS/frame/referrer/permissions protections, narrow Supabase connections | No built/deployed header test |
| ExcelJS exposure dismissed as server-only | Confirm client upload parsing and concrete dependency paths; withdraw unsupported harmlessness claims | Current advisory service unavailable |

No real purchase, supplier communication, payment transfer or autonomous execution was added to Autopilot. Its scenario and recommendation IDs are tenant-checked. Polymorphic evidence entity IDs are descriptive references and may be imported non-UUID identifiers; they are not operational foreign keys. Simulation JSON supplied by an authorized governance caller is labelled as a projection, not independently verified financial truth.

## Validation and discrepancies from earlier reports

See `NEXORA_PHASE_2_5_TEST_EVIDENCE.md` for actual final commands and counts. Unit/DOM tests, source contract checks, typechecking and linting do not prove SQL execution. The earlier return test that detected a missing enum is not accepted as evidence of a working return. Historical staging migration claims and live multitenant reports remain historical evidence only. Version numbers alone cannot establish equal deployed SQL.

The independent agent reviews found and corrected null-confidence overwrite, stale rule-version provenance, misleading proposal event text, notification DELETE privilege, inherited TRUNCATE grants, historical duplicate receiving lines, nonfinite historical numeric risks, and missing cancellation actor history. CodeRabbit could not be resolved on PATH; no trusted CLI authentication check or cloud review ran.

Skills consulted during this task: code-review, design-taste-frontend, and vercel-react-best-practices, plus installed Next.js environment, CSP, instrumentation and server-action documentation. The design skill excludes dashboard redesign; the existing interface system was retained. GSD, Impeccable and Emil workflows were not available in inspected skill locations. No Playwright/browser verification is claimed.

## Dependency and release limits

Installed dependency inspection found runtime `exceljs@4.4.0` with `archiver@5.3.2`, `fast-csv@4.3.6`, `tmp@0.2.7`, `unzipper@0.10.14`, and `uuid@8.3.2`. `DataHubFixed.tsx` loads ExcelJS in browser code and parses user workbooks; the distributed browser bundle must be assessed as well as resolved transitive packages. Development tooling includes drizzle-kit through esbuild 0.18.20, another esbuild 0.25.12 path, and Vite through esbuild 0.28.2. Installed Next.js is 16.4.5. These versions are not current advisory conclusions. No dependency version was changed speculatively.

Normal npm metadata access failed with network EACCES. Automatic approval review then failed before execution; the Product Owner explicitly authorized retrying npm audit/PGlite access, and that retry also failed before execution with internal `content-blocked / agent_router_api_error`. No current audit count, patched-vulnerability claim or PGlite result is available. No bypass or further retry was attempted.

Production remains blocked by remote identity/schema verification, actual PostgreSQL/JWT/concurrency/rollback testing, representative historical migration rehearsal, verified database restore, build/browser/header validation, and dependency advisory resolution. Source migrations are candidates for review, not production-ready SQL certification. The migration register and remaining-risk report define the next authorized work.

## Files changed during Phase 2.5

This inventory compares current non-ignored files with the preserved starting tree, rather than attributing earlier uncommitted work to this phase. The ignored `.env.staging.local` is also new and contains no usable key.

| File | Phase 2.5 change |
| --- | --- |
| `config/staging.env.example` | New |
| `middleware.ts` | Modified |
| `NEXORA_PHASE_2_5_DATABASE_MIGRATION_REGISTER.md` | New |
| `NEXORA_PHASE_2_5_REMAINING_RISKS.md` | New |
| `NEXORA_PHASE_2_5_REMEDIATION_REPORT.md` | New |
| `NEXORA_PHASE_2_5_TEST_EVIDENCE.md` | New |
| `next.config.ts` | Modified |
| `package-lock.json` | Modified |
| `package.json` | Modified |
| `scripts/staging-environment.mjs` | New |
| `scripts/staging-next.mjs` | New |
| `src/app/autopilot/actions.ts` | Modified |
| `src/app/autopilot/page.tsx` | Modified |
| `src/app/pos/action-utils.ts` | New |
| `src/app/pos/actions.ts` | Modified |
| `src/app/pos/customers/actions.ts` | Modified |
| `src/app/pos/customers/CustomersClient.tsx` | Modified |
| `src/app/pos/customers/page.tsx` | Modified |
| `src/app/pos/expenses/actions.ts` | Modified |
| `src/app/pos/expenses/ExpensesClient.tsx` | Modified |
| `src/app/pos/expenses/page.tsx` | Modified |
| `src/app/pos/inventory/actions.ts` | Modified |
| `src/app/pos/inventory/InventoryClient.tsx` | Modified |
| `src/app/pos/inventory/page.tsx` | Modified |
| `src/app/pos/orders/[id]/receipt/page.tsx` | Modified |
| `src/app/pos/orders/actions.ts` | Modified |
| `src/app/pos/orders/OrdersClient.tsx` | Modified |
| `src/app/pos/orders/page.tsx` | Modified |
| `src/app/pos/page.tsx` | Modified |
| `src/app/pos/POSClient.tsx` | Modified |
| `src/app/pos/products/actions.ts` | Modified |
| `src/app/pos/products/ProductModal.tsx` | Modified |
| `src/app/pos/products/ProductsClient.tsx` | Modified |
| `src/app/pos/purchases/actions.ts` | Modified |
| `src/app/pos/purchases/page.tsx` | Modified |
| `src/app/pos/purchases/PurchasesClient.tsx` | Modified |
| `src/app/pos/request-key.ts` | New |
| `src/app/pos/suppliers/actions.ts` | Modified |
| `src/app/pos/suppliers/page.tsx` | Modified |
| `src/app/pos/suppliers/SuppliersClient.tsx` | Modified |
| `src/app/recommendations/actions.ts` | Modified |
| `src/app/recommendations/page.tsx` | Modified |
| `src/components/autopilot/AutopilotActionCard.tsx` | Modified |
| `src/components/autopilot/AutopilotActionDetailDrawer.tsx` | Modified |
| `src/components/autopilot/AutopilotApprovalModal.tsx` | Modified |
| `src/components/autopilot/AutopilotRejectionModal.tsx` | Modified |
| `src/components/autopilot/AutopilotSimulationModal.tsx` | Modified |
| `src/components/autopilot/AutopilotView.tsx` | Modified |
| `src/components/recommendations/RecommendationCard.tsx` | Modified |
| `src/components/recommendations/RecommendationDetailDrawer.tsx` | Modified |
| `src/components/recommendations/RecommendationFiltersBar.tsx` | Modified |
| `src/components/recommendations/RecommendationsView.tsx` | Modified |
| `src/instrumentation.ts` | New |
| `src/lib/autopilot-calc.ts` | Modified |
| `src/lib/autopilot-engine.ts` | Modified |
| `src/lib/autopilot-simulation.ts` | New |
| `src/lib/autopilot-types.ts` | Modified |
| `src/lib/operational-sales.ts` | New |
| `src/lib/permissions.ts` | New |
| `src/lib/pos-integration.ts` | Modified |
| `src/lib/recommendations-engine.ts` | Modified |
| `src/lib/recommendations-persistence.ts` | New |
| `src/lib/recommendations-types.ts` | Modified |
| `src/lib/supabase/client.ts` | Modified |
| `src/lib/supabase/config.mjs` | New |
| `src/lib/supabase/server.ts` | Modified |
| `src/lib/workspace-data.ts` | Modified |
| `supabase/config.toml` | Modified |
| `supabase/migrations/0022_phase25_integrity_boundaries.sql` | New |
| `supabase/migrations/0023_phase25_atomic_operations.sql` | New |
| `supabase/migrations/0024_phase25_governed_decisions.sql` | New |
| `tests/autopilot-actions.test.ts` | Modified |
| `tests/autopilot-calc.test.ts` | Modified |
| `tests/autopilot-engine.test.ts` | Modified |
| `tests/autopilot-proposals.test.ts` | New |
| `tests/autopilot-ui.test.tsx` | Modified |
| `tests/changes-investigate.test.ts` | Modified |
| `tests/checkout.test.ts` | Modified |
| `tests/customers.test.ts` | Modified |
| `tests/environment-clients.test.ts` | New |
| `tests/environment-isolation.test.ts` | New |
| `tests/helpers/pos-action-mocks.ts` | New |
| `tests/inventory-investigate.test.ts` | Modified |
| `tests/inventory.test.ts` | Modified |
| `tests/permissions.test.ts` | New |
| `tests/phase25-migration-contracts.test.ts` | New |
| `tests/phase25-operational-data.test.ts` | New |
| `tests/pos-authorization-security.test.ts` | Modified |
| `tests/pos-expense-retry.test.ts` | New |
| `tests/pos-phase25-permissions.test.ts` | New |
| `tests/pos-phase25-ui.test.tsx` | New |
| `tests/products.test.ts` | Modified |
| `tests/projects-investigate.test.ts` | Modified |
| `tests/purchases.test.ts` | Modified |
| `tests/receipts.test.ts` | Modified |
| `tests/recommendations-actions.test.ts` | Modified |
| `tests/recommendations-ui.test.tsx` | Modified |
| `tests/returns.test.ts` | Modified |
| `tests/security-headers.test.ts` | Modified |
| `tests/staging-environment.test.ts` | New |
| `tests/suppliers-investigate.test.ts` | Modified |
| `tests/suppliers.test.ts` | Modified |
