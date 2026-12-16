# Nexora Phase 2.6A — historical compatibility

Date: 2026-11-17, Asia/Calcutta. Product Owner: Neer.

This certification covers isolated **local PostgreSQL 17.12**, Node v24.22.1, Next.js 16.4.5 and the existing working tree. **No staging SQL, staging RPC, remote fixture/Auth creation, production access, commit, push, merge or deployment occurred in Phase 2.6A.** The npm registry was used only for approved advisory reads. Local unauthenticated HTTP requests were limited to loopback.

**Result: PASS for the specified synthetic fixtures with the accepted 0018 exception. It does not certify production records.**

The Product Owner explicitly accepted the unchanged 0018 recommendation timestamp backfill as a documented historical exception, with original snapshots retained and a requirement to **halt on real blank titles**. Four synthetic recommendation updated_at values change; new→pending is the documented status mapping. Original titles, reason, evidence, nullable confidence, creation times and other original fields are preserved in the checked projection. Full before/after field differences remain in results.json; the original records remain in the local phase26a_evidence snapshot tables. This acceptance authorizes no data repair, migration edit or remote operation.

Fixtures originate at 0001, then add operational history after 0008 and a signed return after the committed 0020 enum. Sources: scripts/phase26a/history-foundation.sql, history-operational.sql, history-returns.sql. They include owner/member memberships, four legacy recommendation statuses (accepted/reviewed/new/dismissed), nullable confidence, nested object JSONB evidence, Unicode title, unknown nullable price/cost/stock, existing orders/refund, repeated purchase product lines, stock balance 7 against legacy movement total 2 and warehouse balance 5, and a zero/unusual-category expense. No record was taken from a remote database.

Before 0022, snapshot original fields for businesses, memberships, products, warehouse inventory, movements, purchases/items, orders/items, payments and expenses. After 0028, assert every original row remains with every original field unchanged. Recommendation snapshots are captured before 0018 and compared with the explicitly recorded lifecycle/timestamp transformations. The stock cutover baseline records balance 7 and legacy sum 2, retaining the unexplained past difference; it does not invent movements or reconcile warehouse balance 5. Null stock/cost remains unknown.

## Negative historical preflights

Each invalid fixture is introduced in the same transaction as its candidate migration. Failure rolls back both the fixture and all candidate DDL/DML; pre/post record snapshots must match. This tests rejection without deleting historical rows.

| Synthetic fixture | Migration | SQLSTATE | Result |
| --- | --- | --- | --- |
| blank-title | 0018 | 23514 | passed; rollback=true |
| cross-tenant-expense-supplier | 0022 | 23514 | passed; rollback=true |
| multiple-owners | 0025 | 23514 | passed; rollback=true |
| expense-NaN | 0026 | 23514 | passed; rollback=true |
| expense-negative | 0026 | 23514 | passed; rollback=true |

Expense NULL is rejected by the original NOT NULL schema; it is not a legitimate historical state to fabricate. Negative/NaN expenses formerly permitted by numeric storage are surfaced before 0026. Historical repeated purchase lines remain intact and are explicitly rejected for receiving; unknown-price/stock products cannot be sold; an unlinked signed historical return cannot be returned again. This preserves information while exposing unresolved operational eligibility. Any real affected records require identified-data decisions before rollout.

## Final preservation and rejection assertions

- **PASSED** — businesses: original columns preserved
- **PASSED** — business_users: original columns preserved
- **PASSED** — products: original columns preserved
- **PASSED** — inventory: original columns preserved
- **PASSED** — inventory_transactions: original columns preserved
- **PASSED** — purchases: original columns preserved
- **PASSED** — purchase_items: original columns preserved
- **PASSED** — orders: original columns preserved
- **PASSED** — order_items: original columns preserved
- **PASSED** — payments: original columns preserved
- **PASSED** — expenses: original columns preserved
- **PASSED** — recommendation content/null/object evidence preserved excluding recorded status/timestamp changes
- **PASSED** — cutover inventory discrepancy retained
- **PASSED** — nullable unknown stock preserved
- **PASSED** — historical expense baseline has no fabricated actor
- **PASSED** — repeated historical purchase lines fail clearly
- **PASSED** — unlinked historical return does not masquerade as eligible sale
- **PASSED** — unknown historical stock/cost checkout fails clearly

Canonical evidence: [results.json](artifacts/phase26a/20261116205027-878f46/results.json), [postchecks.json](artifacts/phase26a/20261116205027-878f46/postchecks.json). Earlier runs are retained, including failures; the canonical run supersedes their results rather than deleting them. Each SQL assertion includes its query, actor, output, SQLSTATE and exit code. Catalog definitions/owners/ACLs, policies, constraints, default privileges, roles and memberships are captured in postchecks.json.

