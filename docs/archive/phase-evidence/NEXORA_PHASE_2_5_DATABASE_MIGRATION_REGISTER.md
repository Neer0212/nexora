# Phase 2.5 database migration register

Date: 2026-11-15. No migration was executed locally or remotely in this task. No PostgreSQL parser or runtime was available. Source contract tests are not SQL validation. Migration versions reported by previous audits have not been independently re-read from staging.

## Existing chain recovered and preserved

Every file below is unchanged from the verified pre-Phase-2.5 snapshot. Earlier uncommitted edits to 0016, 0018 and 0019 are intentionally retained.

| Filename | Purpose / affected objects | Dependency and current evidence |
| --- | --- | --- |
| `0001_nexora_foundation.sql` | Foundational business, membership, dataset, operational schemas and RLS | Supabase auth/schema prerequisites; local source recovered |
| `0002_create_business_rpc.sql` | Business onboarding RPC | 0001; local source recovered |
| `0003_data_hub_rows.sql` | Dataset row storage | Foundation/datasets; local source recovered |
| `0004_goals.sql` | Goals persistence | Foundation; local source recovered |
| `0005_workspace_roles_and_quality.sql` | Workspace roles and quality model | Earlier foundation; local source recovered |
| `0006_pos_schema.sql` | POS product/order fields and checkout | Earlier product/order schema; local source recovered |
| `0007_pos_hardening.sql` | Checkout, return and stock routines | 0006; local source recovered |
| `0008_operational_platform.sql` | Purchases, receiving, notifications and operational fields | Earlier POS schema; local source recovered |
| `0009_pos_transaction_lock.sql` | Checkout stock locking | Earlier checkout; local source recovered |
| `0010_product_sku_constraint.sql` | Product SKU constraint correction | Products; local source recovered |
| `0011_inventory_constraints.sql` | Stock integrity constraints | Products/inventory; local source recovered |
| `0012_purchase_stock_fixes.sql` | Purchase stock handling | Purchases/receiving; local source recovered |
| `0013_order_idempotency.sql` | Order retry identity and checkout overload | Orders/checkout; local source recovered |
| `0014_harden_returns.sql` | Four-argument return RPC | Orders/stock/idempotency; local source recovered |
| `0015_add_customer_is_active.sql` | Customer soft-delete flag | Customers; local source recovered |
| `0016_fix_customer_rls.sql` | Customer RLS remediation | Customer flag; pre-existing modified source preserved |
| `0017_decision_scenarios.sql` | Saved scenarios and access restrictions | Foundation; local source recovered |
| `0018_recommendations.sql` | Additive recommendation schema, lifecycle events, grants/triggers/RPC | Foundation/scenarios; pre-existing modified source preserved, invalid coalesce superseded only by 0024 |
| `0019_autopilot_governance.sql` | Actions, events, governance transitions | 0018/scenarios; pre-existing modified source preserved |
| `0020_add_returned_order_status.sql` | Add `returned` order enum label | Existing enum; originally untracked, staging application unknown |
| `0021_fix_pos_return_overload.sql` | Drop three-argument return, retain four-argument version | 0014 and committed 0020; originally untracked, staging application unknown |

Data strategy for the recovered chain: preserve the actual source and archive; do not replay historical files against an existing database merely because version metadata differs. Existing 0018 additive transformations require historical-data rehearsal. Recovery for already-applied historical migrations must be planned against the actual catalog and a verified backup; this task did not test or authorize rollback.

0020 must complete and commit before another transaction uses the new enum label. 0021's comment claims explicit ownership, but its statements only change search path and grants; 0023 replaces that function and sets explicit ownership. This documentation discrepancy does not justify editing the preserved migration. There is no evidence that staging currently has either return fix.

## New forward migrations — written only

### 0022_phase25_integrity_boundaries.sql

- Dependencies: verified definitions for 0001–0021, committed returned enum, public operational/governance tables, Supabase auth roles. PostgreSQL 15+ for the security-invoker reconciliation view. Explicit prerequisite check rejects missing core governance/enum objects; it is not a substitute for full catalog comparison.
- Objects: permission functions; private receipt/validation/tenant helpers; `operation_receipts`; sensitive table and column grants/RLS; operational write policies; notifications; tenant triggers; original-order/item references and return counters; scoped order retry index; inventory baseline and reconciliation view; immutable movement/receipt/baseline triggers.
- Preservation: scan old tenant relationships and abort on first mismatch with table/row/field IDs. Do not delete or repair any historical row. Capture observed stock and historical movement totals without creating retrospective movements. Retain existing single-column FKs so PostgREST embeds are not made ambiguous by duplicate composite relationships. Existing audit triggers and revocations retain history.
- Locks/cost: full historical scans, index creation, new columns, policy changes and baseline aggregation can hold substantial locks. Schedule a write pause and measure duration against representative table sizes. Snapshot/baseline correctness requires a transaction and no concurrent rollout writes.
- Recovery: run as one migration transaction only after verified preflight and staging authorization; failure must roll back the file. After commit, freeze writes and diagnose before an additive correction. Restoration to a separate staging target from a verified backup is the recovery rehearsal; do not casually drop receipt/baseline/audit objects.
- Evidence: source inspection, independent review and static contracts only. Not parsed, executed, applied or restore-tested.

### 0023_phase25_atomic_operations.sql

- Dependencies: 0022, all exact old routine signatures, and committed 0020. Unexpected DROP dependants abort because no CASCADE is used.
- Objects: canonical ten-argument checkout, five-argument returns, atomic purchase create, four-argument keyed stock-in, cancellation, eight-argument manual stock adjustment, keyed product save, private stock primitive. Old nine-argument checkout, four-argument return, three-argument stock-in and seven-argument adjustment are removed.
- Preservation: no historical rewrite. Refuse inconsistent/legacy-ineligible returns, duplicate historical purchase-product lines, invalid receiving quantities/costs, unknown sellable cost/stock, and tenant mismatches. New mutations record movements/receipts in their transaction. Cancellation is monotonic; purchase UUID is its retry identity. Key reuse with changed payload fails.
- Financial semantics: catalog checkout values authoritative; custom lines use explicit validated negotiated values. Signed refund rows reference original records. Cumulative net entitlement prevents negative penny refunds and full-return rounding drift. Partial discount allocations may include a cent rounding correction. A zero-value return still tracks quantity/stock. Legacy status `returned` stays ineligible for another refund.
- Recovery: transactional installation; never remove the old routines without their replacements in the same transaction. After successful use, retain receipts and refund links. An additive patch or verified isolated restore must preserve committed transactions; no tested rollback exists yet.
- Evidence: mocked action tests validate request contracts; source tests validate selected text invariants. Real atomicity, row locks, rollback, receipt replay and financial allocations remain unexecuted.

### 0024_phase25_governed_decisions.sql

- Dependencies: 0022 permission/validation helpers, original 0018/0019 schema/triggers and the coordinated 0023 application rollout.
- Objects: nullable Autopilot confidence, proposal identity index/preflight, recommendation initial-state trigger, generated-content refresh, proposal persistence, corrected lifecycle transition routines, neutral future proposal audit text.
- Preservation: duplicate historical proposal identities abort with affected IDs; none are merged/deleted. Keep existing recommendation lifecycle/identity, all existing null confidence, JSONB object evidence and audit history. Existing proposal governance is not overwritten. New proposals always require approval. Updated audit wording applies only to future inserts.
- Recovery: execute as one transaction after duplicate/catalog checks. Abort safely on data conflicts. After commit, prefer additive repairs and preserve newly created events; no destructive rollback SQL is provided and no restore test has run.
- Evidence: independent application/SQL contract review and static/unit tests only; no PostgreSQL execution or authenticated integration.

## Staging rollout gate and exact preflight

1. Obtain the dedicated staging public key and a safely authenticated staging inspection path. Keep production inaccessible. Verify project reference independently through the provider and a harmless read-only query of database identity/version/current role. Never paste complete connection strings or tokens into evidence.
2. Read `supabase_migrations.schema_migrations`; compare actual function definitions/signatures, enum labels, policies, table/column grants, owner/search_path, indexes, constraints and trigger definitions with local source. A matching version number is insufficient.
3. Inventory dependency edges before each DROP; check duplicate order keys/proposals/purchase products, missing tenant parents, cross-business references, null/invalid/NaN amounts, stock and costs, legacy returns and line/header disagreements. Record precise affected IDs securely. The migration's first-error abort is not a complete affected-row report.
4. Back up **verified staging only** using an approved method, restore into a separate disposable staging target, and verify row counts, checksums, relationships, audit trails and application access. Measure restore time. No production backup is authorized.
5. Rehearse both clean chain and representative historical upgrade, including modified local 0018 compatibility. Capture before/after confidence, object evidence, state and audits; measure lock durations and movement cutover.
6. Present the reviewed definitions and rehearsal evidence to the Product Owner for explicit staging migration authorization. Apply one file transaction at a time, committing 0020 before later enum use. Do not infer approval from credentials or elapsed time.
7. Reload/verify the PostgREST schema cache and execute authenticated two-tenant/four-role tests described in the evidence report. Confirm the frontend and RPC versions are deployed together in an authorized staging environment.

No step involving staging execution above was performed in this task.
