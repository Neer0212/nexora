# Nexora Phase 2.6B — seven-migration compatibility

Recorded: 2026-11-17T05:35:23.177Z (UTC); 2026-11-17, Asia/Calcutta. Product Owner: Neer.

**Scope:** staging project `zhkvjxttphydtzpbraak` only, read-only assessment. No remote SQL, operational RPC, migration, fixture, Auth-user creation, backup/restore, settings change or other remote mutation was executed. Production was not accessed. No commits, pushes, merges, deployments or branch changes occurred. `.env.local` was not read; dotenv loading was disabled for local tests. Existing files remain preserved.

Statuses: VERIFIED = observed evidence; FAILED = demonstrated mismatch/check failure; BLOCKED = required access/tooling unavailable; NOT TESTED = no execution evidence; INFERRED = conclusion from source, metadata or provider documentation.

| Migration | SHA-256 | Register equality |
| --- | --- | --- |
| 0022_phase25_integrity_boundaries.sql | `52ca75cee5522be22745ccfe7ebf698f28256902ced8c9413ed76f8c2878c98f` | VERIFIED |
| 0023_phase25_atomic_operations.sql | `10155df09f07dbc5f1aeb389d6f9850184c282648a56ffb496362c9594706ae8` | VERIFIED |
| 0024_phase25_governed_decisions.sql | `456a319151a6cb85402fea2f58e79a3b89648699677de9759694eb046afdd474` | VERIFIED |
| 0025_phase26a_ownership.sql | `df9a0007e845d47a4e8de874a246226f34120c970a9ba05f023343655adb81ac` | VERIFIED |
| 0026_phase26a_expense_integrity.sql | `dd23b024edb7d67ba2b8bf22d0dc7b7efbf1577bdeb212a15168c92e9c4c9bd6` | VERIFIED |
| 0027_phase26a_privileges.sql | `588970e25707c67370368d597a184deba90598b425e27b62f79944c42f2f4a16` | VERIFIED |
| 0028_phase26a_checkout_contract.sql | `04b0efc4a52706126a1942661738510c4cef60d99521029e0bc17b015c023d1c` | VERIFIED |

## Verified sequence and boundaries

Candidate sequence: existing 0001–0021 → 0022 → 0023 → **corrected 0024** → 0025 → 0026 → 0027 → 0028. Live history lists all 21 older versions, but their statement content and catalog must still be reconciled. Do not replay/repair 0001–0021. If returned is unexpectedly absent despite 0020 history, stop for a separate correction decision. Enum additions must commit before use: never wrap 0020 and consumers in one transaction. Every pending file is a separate whole-file transaction with ON_ERROR_STOP and immediate postconditions; never blindly replay a failed or partly applied file.

Local clean and synthetic historical 0001–0028 chains passed in 2.6A; that is not Supabase compatibility proof. No correction migration or migration-file edit was made in this mission.

| File | Prerequisites | Observed staging | Object/grant conflicts | Historical behavior | Lock/scan implications | Current compatibility |
| --- | --- | --- | --- | --- | --- | --- |
| 0022 | Reviewed 0001–0021 tables/helpers; committed returned enum; exact notification policy name | Old stock/POS functions and governance names displayed; committed enum catalog/table prerequisites not freshly certified | New operation_receipts, return links/counters, tenant triggers and stock baselines; partial objects would conflict | All mapped tenant references must match; rejects mismatches; preserves observed legacy stock gaps | Row-by-row reference scans across 22 tables, baseline INSERT per product, FK/index/DDL locks; uniqueness scan | BLOCKED current catalog and all-tenant data preflight |
| 0023 | 0022 private helpers/ledger; exact obsolete signatures; ten-argument checkout available | Displayed obsolete checkout9/return4/stock3/adjust7 match intended DROP signatures; ten-arg exists | DROP without CASCADE fails on external dependants; replacements must have exact named inputs | No migration business-data rewrite; unknown stock/cost, duplicate purchase lines or inconsistent old refunds remain operationally ineligible | Function DDL; no financial history replay; dependent object locks | BLOCKED dependency graph/ACL/trigger refresh; observed signatures support intended upgrade |
| 0024 | 0022/0023 helpers and reviewed 0018/0019 tables/triggers; corrected hash | Transition functions displayed with old bodies; refresh/proposal functions not displayed | Existing proposal index/initial-state trigger would conflict; old functions replaced; nullable confidence preserved | Duplicate non-null (business,recommendation,action_type) groups abort; existing decisions/object evidence preserved | Duplicate scan and ordinary unique index; nullable-column DDL; governance function/trigger locks | BLOCKED duplicate-proposal counts and exact table/catalog check |
| 0025 | 0022–0024 boundaries, valid existing memberships and Auth FKs | Owner-transfer function not displayed; owner policy/index/data refresh unavailable | Existing owner index/triggers/table names or invalid FK state require review; no guessed owner | Exactly one owner per workspace required; abort 23514 for zero/multiple owners; memberships preserved | SHARE ROW EXCLUSIVE on businesses/business_users; aggregation + ordinary partial unique index; stronger DDL locks possible | BLOCKED owner counts/FKs and concurrent safety on actual platform |
| 0026 | 0025 transfer; finite non-null nonnegative amount/tax; exact expense model | Actual expense constraints/rows not freshly inspectable | Event-table/constraint/trigger conflicts and unexpected numeric type must be reconciled | Abort invalid expense IDs; preserves valid values; creates observed historical_baseline per expense with no invented actor/time | Expense write lock; numeric type alteration/check scans can take ACCESS EXCLUSIVE; event index and baseline INSERT scan | BLOCKED financial counts/types/size and snapshot recovery |
| 0027 | 0026 events; postgres/supabase_admin roles and approved owner permissions | Managed role/default/effective ACL refresh unavailable | Global + schema default revocation; preserves explicit legitimate RPC grants/business-event INSERT; inherited dangerous grants trigger abort | No historical business normalization; role memberships not edited; unknown inherited grants fail postcondition | Catalog grant loops, column revocations and policy/trigger locks; no bulk business rewrite | BLOCKED actual role inheritance/default ACLs and authoring-role authority |
| 0028 | 0022–0027; ten-arg checkout definer; nine-arg absent; expense_events exists | Fresh old checkout is invoker and nine-arg exists; versioned wrapper not displayed | Applying 0028 alone must reject; current app must not fall back to legacy checkout | No business DML; adds versioned invoker surface only | Function DDL; no data scan | BLOCKED until full prior chain and postconditions verified |

## Recovery and unresolved dependencies

Before a future write, quantify actual table sizes, dependant views/functions/triggers, lock waits, owner privileges and row counts under verified all-tenant read visibility. 0022 replaces permissive policies intentionally; ensure no manually introduced policy/trigger remains unreviewed. 0027 may abort on inherited privileges or insufficient authority to change supabase_admin defaults. Never use CASCADE, delete records, disable governance or weaken RLS to force success.

Within an uncommitted whole-file transaction, failure rolls back. After commit, no destructive rollback script is certified. Recovery requires a separately tested isolated snapshot restore or a separately reviewed forward repair. Source-history drift in 0019 is not repaired by altering historical migration files. The seven pending files supersede specified functions only; full remaining-object drift must be assessed. **No migration is approved compatible with current staging yet.**
