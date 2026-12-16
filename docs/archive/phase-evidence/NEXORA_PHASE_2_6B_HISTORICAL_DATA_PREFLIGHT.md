# Nexora Phase 2.6B — historical-data preflight

Recorded: 2026-11-17T05:35:23.177Z (UTC); 2026-11-17, Asia/Calcutta. Product Owner: Neer.

**Scope:** staging project `zhkvjxttphydtzpbraak` only, read-only assessment. No remote SQL, operational RPC, migration, fixture, Auth-user creation, backup/restore, settings change or other remote mutation was executed. Production was not accessed. No commits, pushes, merges, deployments or branch changes occurred. `.env.local` was not read; dotenv loading was disabled for local tests. Existing files remain preserved.

Statuses: VERIFIED = observed evidence; FAILED = demonstrated mismatch/check failure; BLOCKED = required access/tooling unavailable; NOT TESTED = no execution evidence; INFERRED = conclusion from source, metadata or provider documentation.

**Overall: BLOCKED — dedicated read-only database access unavailable. Zero historical-data queries ran. Unknown is not zero. No customer, supplier, payment or transaction record export was made.**

| Finding | Table | Count / identifiers | Migration or gate | Expected behavior / decision |
| --- | --- | --- | --- | --- |
| Blank/null titles | recommendations | UNKNOWN; no IDs read | Historical acceptance/recommendation gate; 0024 future refresh | 0018 already appears applied; no replay. Owner requires halt on real blank titles. Existing 0024 adds an insert guard, not a historical title rewrite |
| Zero/multiple owners | businesses/business_users | UNKNOWN; no IDs read | 0025 BLOCKED | Reject 23514 and retain memberships; owner must decide valid owner; never choose automatically |
| Invalid owner user/tenant references | business_users/auth.users | UNKNOWN; no IDs read | 0025/constraint preflight BLOCKED | Inspect validated FK/membership relationships; do not create users or repair orphaned roles |
| NULL/negative/nonfinite expense amount/tax | expenses | UNKNOWN; no IDs read | 0026 BLOCKED | Reject historical values with IDs; no silent zero, deletion or numeric rounding |
| Cross-tenant supplier and other references | purchases/expenses/inventory_transactions plus full 0022 map | UNKNOWN; no IDs read | 0022 BLOCKED | Missing/foreign parent rejects 23514; preserve rows pending explicit decision |
| Repeated product lines | purchase_items | UNKNOWN; no IDs read | Receiving eligibility after 0023 | Migration preserves lines; receiving must reject ambiguous product-level duplicates; decide audited remediation later |
| Unknown/invalid stock, price, cost, tax | products/inventory/legacy movements | UNKNOWN; no IDs read | 0022 cutover/0023 operational gate | Observed balances preserved; NULL stock/cost can block operations rather than migration; no fabricated stock opening |
| Stock versus signed legacy movements | products/inventory_transactions | UNKNOWN; no IDs read | 0022 reconciliation gate | Store balance and legacy total separately; mismatch is visible history, not automatically repaired |
| Unlinked returns/invalid old totals | orders/order_items/payments | UNKNOWN; no IDs read | 0022 new links/0023 return eligibility | New links remain NULL for old history; legacy returned status is ineligible; no assumed refund linkage |
| Duplicate proposal identity | autopilot_actions | UNKNOWN; no IDs read | 0024 BLOCKED | Duplicate non-null recommendation identity aborts before unique index; no merge/delete |
| Null confidence/object evidence/legacy statuses/categories | recommendations/autopilot_actions | UNKNOWN; no IDs read | Preservation verification | 0024 preserves lifecycle/null confidence/object evidence as locally tested; real records remain unverified |
| Other conflicts / historical financial totals | All affected relations | UNKNOWN; no IDs read | Full dependency/data gate | Validate uniqueness, FK status, item/header/payment reconciliation and arithmetic before enabling workflows |

## Prepared queries and evidence discipline

[Historical SELECT draft](C:/Users/Neer/Desktop/Projects/nexora/scripts/phase26b/historical-read-only.sql) contains aggregate examples for the previously observed 0001–0021 columns. It was not executed. It is not a complete preflight: the full 0022 tenant-reference map and order/purchase financial eligibility must also be covered after verifying actual columns. Do not reference new original_order_id/returned_quantity columns before their existence is established. No operational helper/RPC may be called to gather this evidence.

On future approved access, first prove all-tenant row visibility; a SELECT returning zero under RLS is not proof of no invalid data. Report table/count first. Retrieve at most ten record UUIDs per nonzero finding only if needed, with aggregate total and explicit truncation. No names, contacts, notes, customer identifiers beyond indispensable UUIDs, payment credentials or full records. Any unresolved data decision is BLOCKED. If aggregate execution times out, stop/plan bounded batches; do not export full data or remove the timeout.

The accepted 0018 updated_at exception remains documented with synthetic snapshots retained. It does not authorize normalizing real blank titles or staging data.
