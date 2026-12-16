# Nexora Phase 2.6C-A — historical preflight plan

Date: 20 November 2026, Asia/Calcutta. **Prepared only; all actual historical-data counts remain BLOCKED.** No local or remote SQL was executed, no record dataset was exported, and no data was normalized/deleted.

## Scope and prepared statements

[inspection-plan.json](scripts/phase26c-a/inspection-plan.json) contains **101 labeled historical aggregate candidates**, each with a schema prerequisite, migration/eligibility mapping and preservation behavior. [historical-templates.sql](scripts/phase26c-a/historical-templates.sql) contains SELECT-only predicate templates for the future trusted reporting owner. [historical-aggregate-reads.sql](scripts/phase26c-a/historical-aggregate-reads.sql) reads only exact proposed reporting views. No view is created by any supplied script.

The runner's historical route reads these restricted views only; it will not issue the raw source-table templates. It requires separately confirmed all-tenant visibility. No operational helper, application RPC, auth.uid()/role() execution, actor GUC impersonation, fixture or raw Auth/customer/payment dump is used.

## Coverage matrix

| Group | Preflight | Migration / preservation behavior |
| --- | --- | --- |
| Recommendations | Blank/null titles; historical confidence NULL; object-shaped evidence; legacy statuses/categories; invalid non-null confidence | Owner's blank-title halt rule retained. 0018 timestamp exception is historical and accepted with snapshots; no replay. 0024 preserves existing lifecycle/unknown confidence/object evidence rather than inventing values |
| Autopilot | Duplicate non-null business/recommendation/action_type identity; confidence and pending secondary-state coherence; action/scenario/recommendation references; orphan events | 0024 duplicate guard rejects before unique-index creation; do not merge/delete. Existing audit metadata remains verbatim |
| Ownership/membership | Exactly one owner per business; duplicate memberships; user/business FK orphans; unknown/null roles; ownership event consistency where table exists | 0025 rejects ambiguous owner state with 23514. Do not pick an owner, create a missing Auth user, relocate memberships or transfer ownership |
| Expenses | NULL/negative/nonfinite amount/tax, current range/scale, supplier/project tenant references; journal historical-baseline coverage when applicable | 0026 guard rejects invalid old values; CHECK/type drift examined separately. No tax<=amount rule. Preserve legitimate historical records; baseline event is an observation, not invented actor/history |
| Stock/inventory | Unknown/nonfinite/negative product balances/cost/prices/tax, warehouse inventory quantity, invalid movement quantities/cost; product versus signed legacy total and warehouse total; postcutover reconciliation if view exists | 0022 records separate observed balance and old movement total; gaps are preserved. 0023 stock operations fail on unknown opening stock. No stock repair, fictitious movement, recount or cost overwrite |
| Purchases | Repeated product line groups, missing parents/cross-tenant suppliers/products, invalid ordered/received/cost, header/item/subtotal/tax/shipping arithmetic | 0022 rejects tenant mismatches. 0023 preserves repeated history but rejects ambiguous receiving. Cancellation/receiving state is inspected, not changed |
| Orders/returns/payments | Tenant/customer/project/product/invoice/original links; duplicated business idempotency keys; header arithmetic, item/header/tax, signed payment sum, invalid line numerics, legacy returned rows, new original links/counters if present | 0022 uniqueness and references can block. 0023 old inconsistent orders are ineligible for refund; negative quantities/totals can be valid signed refunds. No corrective refund or payment mutation |
| Audit/decision provenance | Orphan recommendation/Autopilot events, decision creator FK, ownership journal invariants and audit constraint/trigger/grant source | No audit row deletion/recreation or governance bypass. Fresh schema evidence precedes view data reads |
| All tenant references | **22 mapped reference edges** from canonical 0022, including original_order/item links where present | Extracted from local migration source without calling its database helper. Every missing/foreign reference rejects; no silent NOT VALID or data normalization |
| Tenant/workspace coverage | **21 tenant-guard relations**, each with missing tenant-parent and missing business-parent predicates | Children derive business from order/purchase header; direct business tables check actual FK parent. Independent totals are needed to prove no RLS filtering |

The map includes orders→customer/project/original order; order_items→product/original item; purchases→supplier; purchase_items→product; inventory→product; movements→product/supplier; expenses→supplier/project; projects→customer; invoices→customer/project; payments→customer/invoice/order; actions→recommendation/scenario; dataset_rows/data_imports→dataset. All fields are conditional on actual catalog existence, with post-0022 original links explicitly marked.

## Schema-aware ordering

First capture catalog/history/definitions with the dedicated read-only metadata route. Do not assume staging still ends at 0021 merely because the 20 November overview's last-migration name matched the old audit. Verify the history table/column definitions and all prerequisites. Select only applicable reporting-view definitions for the confirmed schema; absent postcutover objects yield **NOT APPLICABLE/NOT YET PRESENT**, not a SQL failure or clean-data conclusion. The full historical runner is intentionally not ready to execute against a partly provisioned view set: review and hash-pin an applicable query subset first, with explicit coverage gaps recorded.

Examples:

- Before 0022, orders.original_order_id, item original links/returned_quantity, ledger_version and reconciliation view do not exist; count legacy returned status without calling those rows proven orphan refunds.
- Original inventory uses `quantity`, not `quantity_on_hand`; the new draft was corrected from source inspection before execution. This corrected only new preparation assets, not migration or checkpoint source.
- Expense historical-baseline coverage applies only to cutover IDs. Postcutover-created expenses legitimately have no historical_baseline event. No captured cutover population means the coverage check is BLOCKED for interpretation.
- Existing recommendation status/category domains must be compared to actual enum/text constraints. Local new→pending backfill history does not authorize running that transformation remotely.
- Historical stock/payment differences may be legitimate legacy/open/unpaid states. Count them for investigation and classify eligibility rather than declaring all mismatches corrupt.

## Visibility, identifiers and privacy

Current count/affected-ID values for every group are **UNKNOWN**. No query ran. An ordinary SELECT-only audit role with no RLS membership can see zero rows while violations exist; never certify that as clean. The preferred reporting owner/view design needs verified all-tenant source visibility including FORCE RLS behavior and table totals. Count outputs use only `count`; no titles, notes, contacts, amounts per transaction, emails, credentials, JWTs or full records are returned by the supplied historical executor.

If a nonzero count needs investigation, a later separately approved view may expose at most ten UUIDs for that predicate, plus total and truncation indicator. Do not broaden to arbitrary filters or SELECT *. No Auth session/password table SELECT is granted; Auth orphan checks require only the reporting owner's user-ID visibility and safe aggregate result.

## Costs, failures and gate decision

Several counts scan full relations and grouped indexes; tenant references join parent tables, and legacy stock/payment/purchase totals aggregate history. Measure relation size/estimates from catalog first. Use indexed joins and review EXPLAIN plans only in a later permitted mission; do not perform EXPLAIN ANALYZE or unrestricted scans now. Each later query should have timeouts/read-only transaction, UTC duration and evidence hash. Repeated snapshots can drift between independent read-only transactions: before migration approval, plan a coherent snapshot/maintenance window and repeat critical counts immediately before the separately approved write.

Access denied, incomplete view coverage, missing column, timeout, ambiguous owner, invalid expense, duplicate proposal/keys or cross-tenant violation blocks migration approval. No cleanup, trigger disablement, role widening or data repair follows automatically. Exact offending predicate/count and minimal identifiers must be reviewed by the Product Owner. **No historical migration compatibility is certified by this preparation.**
