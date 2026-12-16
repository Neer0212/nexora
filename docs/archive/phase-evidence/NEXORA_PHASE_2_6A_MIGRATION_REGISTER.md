# Nexora Phase 2.6A — migration register

Date: 2026-11-17, Asia/Calcutta. Product Owner: Neer.

This certification covers isolated **local PostgreSQL 17.12**, Node v24.22.1, Next.js 16.4.5 and the existing working tree. **No staging SQL, staging RPC, remote fixture/Auth creation, production access, commit, push, merge or deployment occurred in Phase 2.6A.** The npm registry was used only for approved advisory reads. Local unauthenticated HTTP requests were limited to loopback.

**Status: reviewed and executed locally only. No remote migration is certified applied.**

Sequence: 0001–0019 → **0020 COMMIT** → 0021 → 0022 → 0023 → corrected 0024 → 0025 → 0026 → 0027 → 0028. Migration 0005's viewer enum addition also commits before later use. Every file is submitted using psql --single-transaction and ON_ERROR_STOP. Never wrap the entire chain in one transaction. The enum experiment confirms SQLSTATE 55P04 when an added label is consumed before commit, and verifies that failed addition rolls back.

| Migration | SHA-256 |
| --- | --- |
| 0001_nexora_foundation.sql | `17bdf30639a253d626980f9b65ebeb032e340ec5179adf3c147b565aa9e59dc8` |
| 0002_create_business_rpc.sql | `2cd6644fcc870b8c7c704118c5b551799f3f5fc90b5b1c0c62356f5d2ef6eff7` |
| 0003_data_hub_rows.sql | `0dfd6eb56602ad708b03156d676d17a1ebeeb3a178d67cbf0133fd6b7458f58b` |
| 0004_goals.sql | `d0867db78b2471aee9d82a397306d1bc060068f18c117c1a115a72fe31e519c2` |
| 0005_workspace_roles_and_quality.sql | `c130d934ed42977ff7b964fa23130cc850cc19ec1335aca8856e2ae795141113` |
| 0006_pos_schema.sql | `f1e5e8f5bb641ed00aba74fb91c62b5ef8c64904669f3487884f5b0f467d0e4c` |
| 0007_pos_hardening.sql | `a1b41440cdb9389a7b32ae30513b7012500548a796a6acdc397001a204159402` |
| 0008_operational_platform.sql | `4abc3e3217d9aa9d949a440af3abbd725e0676333072bcf927cac94fb68980b2` |
| 0009_pos_transaction_lock.sql | `05e041d9981d9841930bd544a7b451f7b8b605ba163dd57e4574402211aacc0e` |
| 0010_product_sku_constraint.sql | `b392a1452691f24b65e15a3bc996331ca632d53c2a57760ee6608c4e1a483e10` |
| 0011_inventory_constraints.sql | `0b8f511fb2f4a45c34ac900c1ff355d17070d93017a0d9553188930853aefa05` |
| 0012_purchase_stock_fixes.sql | `dd5654fef22c1b7b4f0ff3a13394d7f168e3aabfa6ee5f7c198e75892bf56687` |
| 0013_order_idempotency.sql | `a957406208243232eba64ce13bc814cfe278c115e9473ce14b4328e30cc3a295` |
| 0014_harden_returns.sql | `9dc47edbaf8301ee8794b790c258c2c25d3d8992f9a2f7c1b17dab7210fa95a1` |
| 0015_add_customer_is_active.sql | `d04ccf7545e534d8320f3627407e0805a7b2d07b8c50cbee64c31ce59287b133` |
| 0016_fix_customer_rls.sql | `e1db2859414cd937c01d91da3b9780b11ea330485e73525c8d827686b13efec1` |
| 0017_decision_scenarios.sql | `646e6ef1e964b70cc51d18eef21b44dcf84aa8773e920074e55e4de46977d385` |
| 0018_recommendations.sql | `049579698b2a3317202f460e692eb796a744ebadc1032a7331d2fd416a17f71a` |
| 0019_autopilot_governance.sql | `7857c35f7b69102124950cab03bde8aa360e0dd799f81590a7f4e3a1946d3b1f` |
| 0020_add_returned_order_status.sql | `debdabe685f41fc1c538e65b6b18b3c3d6644c43f83425c9a720579288fe8758` |
| 0021_fix_pos_return_overload.sql | `1cc82aaed1e41dace890009d10eff0c2a0091b095165d15c0da1dde66115eb21` |
| 0022_phase25_integrity_boundaries.sql | `52ca75cee5522be22745ccfe7ebf698f28256902ced8c9413ed76f8c2878c98f` |
| 0023_phase25_atomic_operations.sql | `10155df09f07dbc5f1aeb389d6f9850184c282648a56ffb496362c9594706ae8` |
| 0024_phase25_governed_decisions.sql | `456a319151a6cb85402fea2f58e79a3b89648699677de9759694eb046afdd474` |
| 0025_phase26a_ownership.sql | `df9a0007e845d47a4e8de874a246226f34120c970a9ba05f023343655adb81ac` |
| 0026_phase26a_expense_integrity.sql | `dd23b024edb7d67ba2b8bf22d0dc7b7efbf1577bdeb212a15168c92e9c4c9bd6` |
| 0027_phase26a_privileges.sql | `588970e25707c67370368d597a184deba90598b425e27b62f79944c42f2f4a16` |
| 0028_phase26a_checkout_contract.sql | `04b0efc4a52706126a1942661738510c4cef60d99521029e0bc17b015c023d1c` |

## Approved 0024 syntax exception

Original SHA-256: `9fcb0d9975050bba59a086e98bdcda168aef037fe7d0269d1e2c99bc157e5214`. Corrected: `456a319151a6cb85402fea2f58e79a3b89648699677de9759694eb046afdd474`. Original bytes are preserved at `C:/Users/Neer/.codex/visualizations/2026/11/15/01a1dd9e-e37b-75d3-ba21-18aed1461b1a/nexora-phase26a-baseline/0024-original.sql`. A full-string equality check confirms the only edits are the two approved parentheses:

```diff
- IF kind IS DISTINCT FROM CASE r.category
+ IF kind IS DISTINCT FROM (CASE r.category
...
- ELSE 'general_investigation' END THEN
+ ELSE 'general_investigation' END) THEN
```

0001–0023 match the pre-Phase-2.6A SHA-256 manifest byte for byte. 0022 and 0023 are unmodified. No business logic, permissions or ordering changed in 0024.

## Forward correction contracts

| File | Preconditions and postconditions | Lock/scan costs | Recovery |
| --- | --- | --- | --- |
| 0025 | Phase 2.5 helpers and governance exist; historical workspaces must each have exactly one FK-valid owner. Creates unique partial owner index, deferred owner-count checks, invoker membership guard, owner-only atomic transfer and immutable ownership events. Owners/memberships are not rewritten during migration. | Explicit SHARE ROW EXCLUSIVE locks on businesses/business_users, membership aggregation and ordinary unique index creation. Holds writes until commit; table DDL can take stronger locks. | Whole-file transaction failure rolls back. Committed recovery requires reviewed forward repair or separately verified snapshot restoration; never guess historical owner. |
| 0026 | 0025 transfer exists; all expense amounts/tax are non-null, finite and nonnegative. Retains existing numeric(14,2) range while using numeric plus explicit scale checks. Creates one observed audit baseline per expense, then immutable created/updated/deleted events. | Explicit expense lock, full validation scans, numeric typmod removal may rewrite/scan table and acquire ACCESS EXCLUSIVE; two CHECK scans, one baseline insert per expense, ordinary event index. Quantify real sizes before any rollout. | Transactional abort on identified invalid IDs. Never delete invalid records; reviewed data decision first. After commit retain immutable journal and use forward correction. |
| 0027 | 0026 and reviewed Supabase owner roles exist. Revoke dangerous table/column grants, lock audit trails to SELECT, retain legitimate business-event INSERT; normalize global and public defaults for postgres/supabase_admin. Postcondition fails on inherited dangerous audit privileges. | Catalog loops and grant/policy/trigger locks; no historical business DML or role membership mutation. | Transactional rollback. After commit restore only reviewed required explicit grants; do not reapply broad defaults. |
| 0028 | Canonical ten-argument SECURITY DEFINER checkout exists, old nine-argument overload absent, expense_events exists. Exposes six-argument versioned invoker wrapper with explicit authenticated EXECUTE and no aggregate input surface. | Function DDL; no table scan or business DML. | Transactional rollback. If unavailable, application fails closed without fallback. After commit use reviewed forward replacement. |

Dependencies are cumulative; no file is a substitute for preceding canonical definitions. Prerequisite existence alone does not prove deployed function-content equality. A future remote preflight must compare pg_get_functiondef, owners, ACLs and policies with this locally verified catalog. All corrections are forward candidates; no CASCADE, trigger disabling or historical deletion is used. Actual staging SQL was not queried during this mission.

Canonical evidence: [results.json](artifacts/phase26a/20261116205027-878f46/results.json), [postchecks.json](artifacts/phase26a/20261116205027-878f46/postchecks.json). Earlier runs are retained, including failures; the canonical run supersedes their results rather than deleting them. Each SQL assertion includes its query, actor, output, SQLSTATE and exit code. Catalog definitions/owners/ACLs, policies, constraints, default privileges, roles and memberships are captured in postchecks.json.

