# Nexora Phase 2.6A — security remediation and local certification

Date: 2026-11-17, Asia/Calcutta. Product Owner: Neer.

This certification covers isolated **local PostgreSQL 17.12**, Node v24.22.1, Next.js 16.4.5 and the existing working tree. **No staging SQL, staging RPC, remote fixture/Auth creation, production access, commit, push, merge or deployment occurred in Phase 2.6A.** The npm registry was used only for approved advisory reads. Local unauthenticated HTTP requests were limited to loopback.

**Verdict: LOCALLY COMPLETE, with the accepted historical 0018 exception. Nexora is not certified production-ready. No staging execution is authorized by this verdict.**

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

## Baseline and preservation

Branch: `fix/security-remediation-phase-2`. HEAD: `0a1267ae7a01e8b17db33d417a7adfbc88f102ad` initially and finally. Phase 2.6A initial snapshot: 79 modified tracked files, no staged changes, 658 tracked paths; substantial Phase 2.5 work retained. The preserved original archive remains 684,319,716 bytes and matches SHA-256 `c7432391c407cc86ac9ef39a664bba2f134f6edd8acfd9ad345c5ab843c05cf8`; 34 protected files match, including .env.local, 0001–0021 and prior reports. 0001–0023 match the pre-2.6A manifest. Exactly three pre-existing nonignored files changed relative to that snapshot: checkout action, its contract test and the approved 0024 syntax edit. No unexpected original-file deletion or change was found.

Original source snapshot, full Git status and file hashes: `C:/Users/Neer/.codex/visualizations/2026/11/15/01a1dd9e-e37b-75d3-ba21-18aed1461b1a/nexora-phase26a-baseline/inventory.json`. Final expanded inventory/status and phase-relative changes: artifacts/phase26a/final-repository-state.json. Sensitive env hashes/values are excluded from the final public evidence; private preservation comparisons report booleans only.

## Corrections

- **A-03, locally VERIFIED:** 0025 enforces a single owner, owner-only atomic transfer, membership guard/RLS restrictions and immutable ownership events. It preserves existing valid membership records and fails on ambiguous historical ownership. Concurrent transfer and injected ownership rollback pass.
- **A-08, locally VERIFIED:** 0026 enforces existing amount/tax scale/range/finite/nonnegative requirements at the database boundary and adds immutable expense baseline/change/deletion snapshots without fabricated historical actors. No arbitrary tax-to-amount rule was introduced.
- **A-06, locally VERIFIED:** 0027 removes audit dangerous privileges, locks generated trails to SELECT and normalizes global plus public default grants for reviewed creator roles. Existing workflows and newly created future objects are tested.
- **Checkout contract, locally VERIFIED:** 0028 adds versioned process_pos_checkout_v26a; application sends only its six supported arguments and fails closed on an older database. PostgreSQL verifies catalog-derived totals; extracted application named calls match actual local catalog signatures.
- **0024 parser defect, locally VERIFIED:** only the explicitly approved CASE parentheses changed. Old/new hashes and original bytes are recorded in the migration register.

The Product Owner explicitly accepted the unchanged 0018 recommendation timestamp backfill as a documented historical exception, with original snapshots retained and a requirement to **halt on real blank titles**. Four synthetic recommendation updated_at values change; new→pending is the documented status mapping. Original titles, reason, evidence, nullable confidence, creation times and other original fields are preserved in the checked projection. Full before/after field differences remain in results.json; the original records remain in the local phase26a_evidence snapshot tables. This acceptance authorizes no data repair, migration edit or remote operation.

## Evidence and execution limits

`node scripts/phase26a-postgres.mjs` followed by `node scripts/phase26a/postchecks.mjs artifacts/phase26a/20261116205027-878f46/results.json`. Docker is invoked through the user-verified absolute executable path `C:\Users\Neer\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe`, with context `desktop-linux`.

Authorization tests connect over the isolated container's Unix socket, then execute `SET LOCAL ROLE authenticated` with transaction-local synthetic `request.jwt.claim.sub` and `request.jwt.claim.role`. The asserted database role is neither superuser nor BYPASSRLS. This exercises real PostgreSQL policies, privileges, locks and triggers; **it is not signed JWT validation, Supabase Auth or PostgREST/HTTP testing**. Privileged setup and state inspection are distinguished from authenticated mutations. PostgreSQL's locally reproduced Auth schema has only users(id,email) and uid()/role() helpers; it does not reproduce the entire managed Supabase platform.

Canonical evidence: [results.json](artifacts/phase26a/20261116205027-878f46/results.json), [postchecks.json](artifacts/phase26a/20261116205027-878f46/postchecks.json). Earlier runs are retained, including failures; the canonical run supersedes their results rather than deleting them. Each SQL assertion includes its query, actor, output, SQLSTATE and exit code. Catalog definitions/owners/ACLs, policies, constraints, default privileges, roles and memberships are captured in postchecks.json.

The Gate A report and all four Phase 2.5 reports were reviewed alongside source/migrations. Gate A's captured staging catalog remains historical evidence; no fresh staging SQL was run. Former returns enum/overload corrections were present in that catalog, while application contract and ownership/expense/default-grant issues required local forward corrections. No local result is presented as deployed behavior.

Skills consulted: code-review and its authentication/recovery reference; installed Next.js headers/server-actions documentation was read before code work. Trusted CodeRabbit CLI was unavailable on inspected PATH, so no CodeRabbit authentication or cloud review ran. GSD workflows were unavailable in inspected tool/skill locations; the baseline, migration dependency register and evidence scripts supply explicit phase tracking. No UI redesign, browser automation or package update was performed.

## Changed source and deliverables

| Existing path | Phase 2.6A change |
| --- | --- |
| src/app/pos/actions.ts | modified |
| tests/checkout.test.ts | modified |
| supabase/migrations/0024_phase25_governed_decisions.sql | modified |

New migrations: 0025_phase26a_ownership.sql, 0026_phase26a_expense_integrity.sql, 0027_phase26a_privileges.sql, 0028_phase26a_checkout_contract.sql. All eight required reports are in the repository root. Local harness/tests are under scripts/phase26a-postgres.mjs and scripts/phase26a/; the new mocked deployment contract test is tests/phase26a-contracts.test.ts. The full new-file list, including retained failed-run evidence, is recorded in final-repository-state.json.

## Separate staging decision

Staging is suitable for consideration of a **new, conditional approval**, after review of the seven pending candidates 0022–0028 and corrected 0024 hash. Before any remote write, independently refresh staging identity/catalog/history/data preconditions and complete a successful isolated backup restoration. Compare actual definitions, grants and owners; quantify invalid history and locks. Then present exact target, hashes, writes, fixture budget and recovery to the Product Owner. Prior approval for 0022–0024 does not approve these additional migrations. Production remains prohibited.
