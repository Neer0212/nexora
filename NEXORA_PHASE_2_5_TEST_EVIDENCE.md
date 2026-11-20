# Phase 2.5 test evidence

Date: 2026-11-15. Workspace: `C:/Users/Neer/Desktop/Projects/nexora`. Final source test run started at 12:08:44 Asia/Kolkata. No database target or real authenticated user was used in any executed test.

## Final integrated results

| Command / check | Category | Actual result | Target / authentication |
| --- | --- | --- | --- |
| `npm.cmd test -- --reporter=dot` | Vitest unit, mocked action, React DOM, static source-contract tests | **61 files, 987 passed, 0 failed, 0 skipped**; exit 0; 6.61 seconds | Local process; mocked Supabase, no JWT/RLS execution |
| `.\node_modules\.bin\tsc.cmd --noEmit --incremental false` | TypeScript compile checks | Exit 0, no diagnostics | Local; no build or server |
| `npm.cmd run lint` | Repository ESLint | Exit 0; **0 errors, 17 warnings**, all in unchanged bundled `.agents/skills/vercel-optimize` files | Local; skill files retained |
| Targeted ESLint after strict-default reader correction (nine changed source/test files) | ESLint | Exit 0, no diagnostics | Local |
| `git -c core.safecrlf=false diff --check` | Tracked whitespace verification | Exit 0, no output | Local Git read |
| `node scripts/staging-next.mjs check` | Configuration fail-closed check | Expected exit 1: missing staging public/anon key | Local only; no remote call |
| Snapshot archive/inventory verification | Preservation | 44,278 archived entries verified before edits; ZIP hash recorded in remediation report | Local archive, not DB backup |
| Final SHA-256 comparison against snapshot | Preservation | 34 protected original files checked: original env files, migrations 0001–0021, prior reports, AGENTS.md and original migration compatibility test unchanged; no original tracked/untracked paths missing | Local, secret values not printed |

Vitest printed its existing Vite config-loader compatibility notice. Investigation regression tests inject database errors and assert rejection rather than incomplete success. No application caller uses the explicit partial-read opt-out. These mocked errors do not represent database connections.

An earlier integration run had 969 passed and three stale test failures: receipt mocks lacked `maybeSingle` and incorrectly conflated a query failure with not-found, and an approval-note expectation retained the old wording. The receipt tests now distinguish no matching tenant row from a query failure, and the note expectation matches the authorized administrator wording. Earlier transient type errors in expense replay and a synthetic subprocess environment were also corrected before the final checks above.

## Coverage actually exercised

| Test area | Scope and assertions | Limits |
| --- | --- | --- |
| Recommendations | Generated-only refresh payload, retained lifecycle response, error/no-RPC rejection, nullable confidence and object evidence serialization, explicit workspace selection, legacy categories/statuses, lifecycle result handling and UI retry | Mocked database persistence/transitions |
| Autopilot | Candidate generation, pending-only proposal payload, repeated deterministic identity inputs, authoritative persisted IDs, permission rejection, simulation assumption validation, workspace currency and UI failure/empty states | No actual unique-index, trigger or audit execution |
| Checkout | Positive bounded quantities, request key, active-workspace/role checks, authoritative receipt handling, RPC failures and retry identity | No live stock decrement, catalog SQL calculation, lock or payment record |
| Returns | Partial/full RPC payloads, ID/quantity/key validation, errors, UI retained retry key and remaining quantities | No valid real return has been executed; mocked success is not acceptance evidence |
| Purchases/inventory/products | Atomic-RPC payload mapping, received quantities, cancellation, opening-stock separation, metadata-only edits, role matrix and UI error/retry | No transaction rollback, concurrent receiving or ledger reconciliation executed |
| Expenses/customers/suppliers/receipts | Tenant filters, approved roles, input validation, exact expense duplicate payload matching, error-versus-not-found behavior | Ordinary DML mocked; no JWT or FK check |
| POS role matrix | Owner/admin/member/viewer and unsupported role behavior through action functions; 108 focused matrix cases | Mocks supply role context; no real Supabase role/JWT |
| React DOM interactions | Nine focused POS cases plus recommendation/Autopilot tests cover partial-return/receiving requests, visible failures, disabled states, retry keys and catalog price display | jsdom/React DOM; no Playwright, actual browser, visual or responsive certification |
| Environment | Exact host/key rules, wrong-host/redirect rejection, client configuration and installed Next dotenv-loader behavior with synthetic values | No staging identity or production request |
| Operational data | Seven strict query-error paths, all tenant filters, authoritative header allocation, full/partial signed refunds, cent allocation and unposted-order exclusion | Pure/mocked analytical transformations, not SQL finance tests |
| Migration contracts | Eight explicit source checks for enum separation, obsolete signatures, grants, receipt scope, historical guards, evidence/null preservation, notification write role and provenance | String/source assertions only; **not SQL parsing or execution** |

Focused workstream runs (overlapping the integrated suite; do not add these counts): POS 252/252 across 12 files, recommendations/Autopilot 207/207 across nine files before the final small UI adjustment, environment/security 58/58 across five files, and root operational/static/parity/environment selection 30/30 across four files.

## Checks not executed

- PostgreSQL parsing, clean migration-chain execution or historical upgrade execution: no available database runtime. PGlite retrieval was blocked before successful download.
- Real staging identity, migration history or catalog inspection: no usable staging credentials/connection. Cached CLI reference is insufficient evidence.
- Authenticated PostgREST/JWT tests: **0**. No test users or tenant fixtures were created. No real role test passed in this task.
- Concurrent SQL checkout/return/receiving, duplicate receipt replay, direct write denial and failure rollback: **0** real database tests.
- Build, application server, Playwright/browser, responsive accessibility or deployed HTTP headers: not run; staging key missing. No production access or deployment was attempted.
- `npm audit --json`: no current result. Both initial and explicitly authorized npm-only retry attempts hit approval infrastructure failure before execution. Normal metadata access separately failed network EACCES.
- CodeRabbit: trusted CLI not resolved on PATH; no auth check or review started.
- Database backup/restore: not run. The verified filesystem ZIP is not a substitute.

## Required authenticated staging matrix

After separate staging authorization, create or use dedicated approved fixtures for two business tenants and all four supported roles. Use actual authenticated user tokens against PostgREST; record target reference, sanitized role/tenant fixture IDs, endpoint, expected/actual result, and before/after row counts. A privileged SQL connection may inspect results but cannot substitute for JWT/RLS assertions.

1. For every role, verify cross-tenant SELECT/INSERT/UPDATE/DELETE denial and same-tenant allowed operations. Viewer writes must fail; member product/stock/governance/settings writes must fail. Unknown roles must not gain privileges.
2. Exercise direct table and column-level financial/stock/lifecycle writes; RPC execute ACLs; notification deletion; append-only audit/movement update, delete and truncate. Inspect inherited grants and private helper access.
3. Run valid checkout and verify exact catalog totals, discount/tax boundaries, order/items/payment/stock/movements/receipt. Forge totals, negative/fractional/NaN/overflow inputs, wrong-tenant product/customer, duplicate products and insufficient stock. Invalid input must leave no partial records.
4. Run valid partial and full returns, checking refund order/items/payment, original status, remaining counters and stock. Cover fractional quantities and penny rounding, zero-value orders, ineligible/legacy inconsistent orders, excess quantity, wrong tenant, duplicate item, same-key replay and changed-key payload.
5. Run create/receive/cancel purchases. Item failure must leave no header; repeated receive key must leave one movement; excess/cross-tenant/duplicate-history cases must reject. Check cancellation actor receipt.
6. Use overlapping connections and a synchronized start for scarce-stock checkout, same-order returns and same-purchase receiving. Verify final stock/refund/received limits and absence of duplicate movements. Inject a transaction failure after header/item/stock mutation in disposable fixtures and prove rollback; retry with the original key.
7. Exercise recommendation pending→accepted→in_progress→completed, dismissal/reopen and invalid/duplicate transitions; verify actor/event count and null/object evidence preservation on repeated refresh. Insert terminal state directly and confirm denial.
8. Generate Autopilot proposals twice, verify dedupe/initial governance, then approve, reject, simulate and reopen with real authorized users. Verify immutable audit identity and cleared stale simulation state. No real external execution is permitted.
9. Compare cutover baseline plus version-25 movement sum to current product stock after all operations. Historical unexplained movement gaps must remain visible rather than being filled with invented movements.
10. Rehearse historical datasets and restore before release; execute browser workflows against the authorized migrated staging environment and verify delivered headers.

Acceptance remains incomplete until the required real execution evidence exists.
