# Nexora Phase 2.6A — financial integrity tests

Date: 2026-11-17, Asia/Calcutta. Product Owner: Neer.

This certification covers isolated **local PostgreSQL 17.12**, Node v24.22.1, Next.js 16.4.5 and the existing working tree. **No staging SQL, staging RPC, remote fixture/Auth creation, production access, commit, push, merge or deployment occurred in Phase 2.6A.** The npm registry was used only for approved advisory reads. Local unauthenticated HTTP requests were limited to loopback.

**Result: specified local financial/stock/rollback tests PASS.**

## A-08 expense contract and journal

Application amount/tax are separate finite nonnegative fields with two decimal places and the existing numeric(14,2) magnitude bound 999999999999.99. Tax is not constrained to amount: no requirement supports that rule. PostgreSQL numeric typmods round before CHECK evaluation, so 0026 uses numeric plus explicit scale/range/finite CHECKs to reject 0.001 rather than store 0.00. Existing NOT NULL constraints remain. Negative amount/tax, NaN, Infinity, NULL, extra precision and overflow are rejected; zero amount with valid independent tax is accepted. Cross-tenant supplier references fail 23514.

The previous created_at/metadata-only audit model could not explain edits or deletion. New expense_events records immutable before/after snapshots for creation/update/deletion in the same transaction, plus actor identity and database role. A cutover historical_baseline snapshots each existing expense with NULL actor and no invented historical event time. Primary-key retry inserts cannot create duplicate events. A creation followed by edit/delete retains exactly three events and the deleted financial state. This is an audit journal, **not a double-entry accounting ledger**; stale ordinary DML updates do not gain optimistic concurrency control.

## Canonical application/database contract

The application calls process_pos_checkout_v26a with exactly business_id/customer_id/discount/payment_method/items/idempotency_key. It sends no aggregate totals or order number and has no legacy fallback. Missing function errors fail before a sale. Wrapper 0028 delegates only to the corrected canonical 0023 checkout, whose catalog prices/tax/stock/receipt computations are verified locally. AST extraction of actual RPC calls across seven action modules finds one matching local catalog signature for every named payload. These contract tests verify names/parameters; local mocks alone do not prove remote installation.

Checkout example: quantity 2 × price 10.05 gives subtotal 20.10, tax 1.01 at 5%, discount 1.00, receipt/payment 20.11; caller display prices of zero do not change catalog totals. Same-key replay returns the same order; altered payload fails. Negative quantities, oversized discount, wrong-tenant customer/product and viewer requests fail.

Partial and full returns verify original counters/status, signed refund orders/items/payments and stock restoration. Combined refund is exactly 20.11, never twice restored. Fractional cent allocations and zero-value sale/refund pass. Excess return and return-after-full fail. Purchases use atomic header/items with authoritative totals; keyed receiving records exact received quantities and one movement on replay, rejects excess and foreign supplier/product. Cancellation records one actor receipt and is replay-safe. Product opening stock records one matching movement; manual changes require owner/admin and cannot make stock negative.

## Genuine concurrency and failure injection

Six concurrent pairs use separate psql backends and a shared future PostgreSQL clock barrier; evidence records distinct PIDs and ready times before the barrier. Mutation locks are exercised by genuinely overlapping transactions.

- Competing checkouts for stock 1: exactly one sale, final stock 0, one -1 movement.
- Same-key checkout: both responses identify the same sale; a subsequent lost-response retry creates nothing new.
- Two partial returns: two bounded refunds, exact total/payment reconciliation, returned quantity 2 and two matching stock movements.
- Two receiving requests: aggregate received quantity remains at ordered quantity; subsequent excess fails. Same-key receiving produces one movement.
- Competing ownership transfers: one winner, one stale actor denial, exactly one owner.

Fail-only test triggers raise P0001 after inserting operation receipts for checkout, return, purchase creation and receiving. At that point headers/items/payment/stock/counters have already been touched. Full JSON snapshots of financial tables/products/movements/receipts before and after match exactly; removal of only the test trigger permits the original-key retry. Ownership rollback is separately tested after role changes. No existing trigger is disabled or grant widened for test success. Final movement reconciliation has no discrepancy, products have no negative stock, and every test order total equals summed payments.

Canonical evidence: [results.json](artifacts/phase26a/20261116205027-878f46/results.json), [postchecks.json](artifacts/phase26a/20261116205027-878f46/postchecks.json). Earlier runs are retained, including failures; the canonical run supersedes their results rather than deleting them. Each SQL assertion includes its query, actor, output, SQLSTATE and exit code. Catalog definitions/owners/ACLs, policies, constraints, default privileges, roles and memberships are captured in postchecks.json.

