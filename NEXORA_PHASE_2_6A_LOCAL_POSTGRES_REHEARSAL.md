# Nexora Phase 2.6A — local PostgreSQL rehearsal

Date: 2026-11-17, Asia/Calcutta. Product Owner: Neer.

This certification covers isolated **local PostgreSQL 17.12**, Node v24.22.1, Next.js 16.4.5 and the existing working tree. **No staging SQL, staging RPC, remote fixture/Auth creation, production access, commit, push, merge or deployment occurred in Phase 2.6A.** The npm registry was used only for approved advisory reads. Local unauthenticated HTTP requests were limited to loopback.

**Result: PASS locally, with the explicitly accepted historical exception.**

`node scripts/phase26a-postgres.mjs` followed by `node scripts/phase26a/postchecks.mjs artifacts/phase26a/20261116205027-878f46/results.json`. Docker is invoked through the user-verified absolute executable path `C:\Users\Neer\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe`, with context `desktop-linux`.

Docker Desktop 4.99.0 and Engine 29.9.3 were reverified through approved host execution; the sandbox alone could not see the executable. PostgreSQL image: `postgres@sha256:0d938e975177bef9f1f61f3f9dbcf2e0aa0a139568f66d3415ed8892eb97f6ac`, verified against local RepoDigests; --pull=never. PostgreSQL reports 17.12. Container `nexora-phase26a-20261116205027-878f46`, volume `nexora-phase26a-20261116205027-878f46-data`, network none, no published ports. Credentials are generated only for this local container, passed by environment-variable name and excluded from evidence. No remote .env file or remote connection string is read by the PostgreSQL harness. Containers and volumes are retained.

| Check | Actual result |
| --- | --- |
| Clean chain | 0001–0028: 28/28, each in its own transaction |
| Historical chain | 0001–0028: 28/28; 23/23 compatibility/preflight checks |
| PostgreSQL tests | 47/47 test groups passed, zero current failures |
| Concurrency | Six overlapping request pairs, distinct backend PIDs, shared database-time barriers |
| Vitest | 990/990 tests across 62 files, exit 0 |
| TypeScript | --noEmit --incremental false: exit 0 |
| ESLint | Exit 0; zero errors, 17 pre-existing bundled skill warnings |
| Production build | Exit 0; compiled in 12.8 seconds; 49 static pages generated |
| Whitespace | git -c core.safecrlf=false diff --check: exit 0 |
| Actual HTTP headers | GET /login and /icon.png on 127.0.0.1:3266: 200, six headers, no unsafe-eval |
| Dependency advisories | Full: 20 affected entries (5 high, 15 moderate); production-only: 4 (2 high, 2 moderate) |
| Real Supabase JWT/remote browser tests | NOT TESTED in this local-only mission |
| Database backup restoration | NOT TESTED in this local-only mission |

## Migration timings

Measured values include Docker exec/psql startup and local IPC, not just PostgreSQL execution. They are tiny synthetic fixtures and cannot establish staging downtime or production lock duration.

| Migration | Clean milliseconds | Historical milliseconds |
| --- | ---: | ---: |
| 0001_nexora_foundation.sql | 353 | 326 |
| 0002_create_business_rpc.sql | 253 | 304 |
| 0003_data_hub_rows.sql | 234 | 266 |
| 0004_goals.sql | 267 | 255 |
| 0005_workspace_roles_and_quality.sql | 264 | 258 |
| 0006_pos_schema.sql | 274 | 261 |
| 0007_pos_hardening.sql | 253 | 256 |
| 0008_operational_platform.sql | 286 | 273 |
| 0009_pos_transaction_lock.sql | 242 | 248 |
| 0010_product_sku_constraint.sql | 254 | 362 |
| 0011_inventory_constraints.sql | 257 | 292 |
| 0012_purchase_stock_fixes.sql | 261 | 283 |
| 0013_order_idempotency.sql | 301 | 274 |
| 0014_harden_returns.sql | 269 | 266 |
| 0015_add_customer_is_active.sql | 256 | 267 |
| 0016_fix_customer_rls.sql | 265 | 279 |
| 0017_decision_scenarios.sql | 267 | 273 |
| 0018_recommendations.sql | 270 | 278 |
| 0019_autopilot_governance.sql | 290 | 261 |
| 0020_add_returned_order_status.sql | 261 | 264 |
| 0021_fix_pos_return_overload.sql | 271 | 255 |
| 0022_phase25_integrity_boundaries.sql | 362 | 336 |
| 0023_phase25_atomic_operations.sql | 342 | 265 |
| 0024_phase25_governed_decisions.sql | 299 | 252 |
| 0025_phase26a_ownership.sql | 279 | 299 |
| 0026_phase26a_expense_integrity.sql | 289 | 292 |
| 0027_phase26a_privileges.sql | 283 | 295 |
| 0028_phase26a_checkout_contract.sql | 249 | 280 |

0022 scans tenant references and inserts stock baselines for every product; it holds operational DDL/index locks. 0024 scans duplicate proposals and builds an ordinary unique proposal index. 0025–0027 costs and recovery are documented in the migration register. No large-data load/lock benchmark was performed.

Authorization tests connect over the isolated container's Unix socket, then execute `SET LOCAL ROLE authenticated` with transaction-local synthetic `request.jwt.claim.sub` and `request.jwt.claim.role`. The asserted database role is neither superuser nor BYPASSRLS. This exercises real PostgreSQL policies, privileges, locks and triggers; **it is not signed JWT validation, Supabase Auth or PostgREST/HTTP testing**. Privileged setup and state inspection are distinguished from authenticated mutations. PostgreSQL's locally reproduced Auth schema has only users(id,email) and uid()/role() helpers; it does not reproduce the entire managed Supabase platform.

## Failures retained and resolved

- Original 0024: parser SQLSTATE 42601; fixed only by the Product Owner-approved parentheses.
- Early historical fixture: nonexistent orders.metadata, SQLSTATE 42703. Only the synthetic fixture was corrected; orders schema unchanged.
- Early return test: wrong positional UUID/JSONB argument order, SQLSTATE 42883. Test corrected to the actual catalog signature; application uses named parameters correctly.
- Early Autopilot test: simulated→rejected is invalid. It now asserts denial, then uses simulated→pending_approval→rejected. The existing state machine was retained.
- Strict historical comparison detected updated_at changes from unchanged 0018. Explicit differences are retained and the Product Owner accepted this exception; it is not silently excluded from evidence.

The Product Owner explicitly accepted the unchanged 0018 recommendation timestamp backfill as a documented historical exception, with original snapshots retained and a requirement to **halt on real blank titles**. Four synthetic recommendation updated_at values change; new→pending is the documented status mapping. Original titles, reason, evidence, nullable confidence, creation times and other original fields are preserved in the checked projection. Full before/after field differences remain in results.json; the original records remain in the local phase26a_evidence snapshot tables. This acceptance authorizes no data repair, migration edit or remote operation.

Canonical evidence: [results.json](artifacts/phase26a/20261116205027-878f46/results.json), [postchecks.json](artifacts/phase26a/20261116205027-878f46/postchecks.json). Earlier runs are retained, including failures; the canonical run supersedes their results rather than deleting them. Each SQL assertion includes its query, actor, output, SQLSTATE and exit code. Catalog definitions/owners/ACLs, policies, constraints, default privileges, roles and memberships are captured in postchecks.json.

## Test inventory

- **PASSED** — actual application RPC names and parameters match PostgreSQL catalog
- **PASSED** — role 1 owner: real RLS read and cross-tenant isolation
- **PASSED** — role 1 owner: routine expense boundary
- **PASSED** — role 2 admin: real RLS read and cross-tenant isolation
- **PASSED** — role 2 admin: routine expense boundary
- **PASSED** — role 3 member: real RLS read and cross-tenant isolation
- **PASSED** — role 3 member: routine expense boundary
- **PASSED** — role 4 viewer: real RLS read and cross-tenant isolation
- **PASSED** — role 4 viewer: routine expense boundary
- **PASSED** — role 5 owner: real RLS read and cross-tenant isolation
- **PASSED** — role 5 owner: routine expense boundary
- **PASSED** — role 6 admin: real RLS read and cross-tenant isolation
- **PASSED** — role 6 admin: routine expense boundary
- **PASSED** — role 7 member: real RLS read and cross-tenant isolation
- **PASSED** — role 7 member: routine expense boundary
- **PASSED** — role 8 viewer: real RLS read and cross-tenant isolation
- **PASSED** — role 8 viewer: routine expense boundary
- **PASSED** — unknown capability and missing membership fail closed
- **PASSED** — admin cannot assign, demote, remove or relocate owners
- **PASSED** — owner/admin legitimate non-owner membership edits remain available
- **PASSED** — workspace creation retains one owner and direct ownerless creation is denied
- **PASSED** — expense finite/nonnegative constraints and tenant references
- **PASSED** — expense retries create one event and edits/deletion retain immutable history
- **PASSED** — checkout uses catalog prices, exact rounded tax/discount and immutable receipt
- **PASSED** — checkout invalid quantities/totals/tenant inputs roll back
- **PASSED** — partial/full returns reconcile refunds, counters, status and stock
- **PASSED** — atomic purchase creation and keyed receiving preserve totals and stock
- **PASSED** — product metadata, opening stock and manual stock permissions
- **PASSED** — recommendation refresh preserves null/object evidence and lifecycle events
- **PASSED** — recommendation dismissal and Autopilot dedupe/governance execute on PostgreSQL
- **PASSED** — existing audit objects and future postgres/supabase_admin defaults are least privilege
- **PASSED** — movement reconciliation remains exact after all committed operations
- **PASSED** — concurrent scarce-stock checkouts: exactly one sale commits
- **PASSED** — simultaneous same-key checkout and lost-response retry create one sale
- **PASSED** — concurrent partial returns preserve refund, quantities and movements
- **PASSED** — concurrent receiving and duplicate receiving keys remain bounded
- **PASSED** — checkout rollback after order/payment/stock work and retry are atomic
- **PASSED** — return rollback after refund/counter/stock work and retry are atomic
- **PASSED** — purchase header/items and receiving rollback then retry are atomic
- **PASSED** — fractional and zero-value checkout/returns allocate every cent
- **PASSED** — all role capabilities and operational boundaries agree with approved policy
- **PASSED** — Autopilot rejection, invalid transition and direct mutation protections
- **PASSED** — concurrent ownership transfers serialize and retain exactly one valid owner
- **PASSED** — final inventory and financial ledger reconciliation after concurrency/rollback
- **PASSED** — PostgreSQL enum addition cannot be consumed before transaction commit
- **PASSED** — valid cancellation records actor and is replay-safe
- **PASSED** — ownership transfer rolls back both roles and audit after injected failure
