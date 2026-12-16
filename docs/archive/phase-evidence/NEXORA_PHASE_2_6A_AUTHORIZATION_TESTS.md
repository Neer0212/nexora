# Nexora Phase 2.6A — authorization tests

Date: 2026-11-17, Asia/Calcutta. Product Owner: Neer.

This certification covers isolated **local PostgreSQL 17.12**, Node v24.22.1, Next.js 16.4.5 and the existing working tree. **No staging SQL, staging RPC, remote fixture/Auth creation, production access, commit, push, merge or deployment occurred in Phase 2.6A.** The npm registry was used only for approved advisory reads. Local unauthenticated HTTP requests were limited to loopback.

Authorization tests connect over the isolated container's Unix socket, then execute `SET LOCAL ROLE authenticated` with transaction-local synthetic `request.jwt.claim.sub` and `request.jwt.claim.role`. The asserted database role is neither superuser nor BYPASSRLS. This exercises real PostgreSQL policies, privileges, locks and triggers; **it is not signed JWT validation, Supabase Auth or PostgREST/HTTP testing**. Privileged setup and state inspection are distinguished from authenticated mutations. PostgreSQL's locally reproduced Auth schema has only users(id,email) and uid()/role() helpers; it does not reproduce the entire managed Supabase platform.

**Result: local database authorization tests PASS. Real Supabase JWT/PostgREST certification is NOT TESTED.**

Two isolated fixture tenants use eight independent synthetic Auth IDs: owner/admin/member/viewer in each. Every role executes real same-tenant/cross-tenant product reads, cross-tenant expense insertion rejection, direct product mutation rejection and its routine expense boundary. All eleven principal capabilities are checked for all eight actors; customer/supplier insertion and manual stock adjustment boundaries are executed for each. The application permission suite separately checks unknown roles. Database unknown capabilities and missing memberships fail closed. The supported enum is unchanged.

| Operation | Owner | Admin | Member | Viewer |
| --- | --- | --- | --- | --- |
| Read | Allow | Allow | Allow | Allow |
| Routine POS/customer/supplier/purchase/expense | Allow | Allow | Allow | Deny |
| Product master/manual stock/governance/settings | Allow | Allow | Deny | Deny |
| Ownership transfer | Current owner only | Deny | Deny | Deny |

This table is the approved policy; SQL capability checks cover the full table, while actual allowed/denied workflow invocations are the named tests in the rehearsal report. It is not a claim that every business operation ran via every role in a real browser.

## A-03 ownership

Admin self-promotion, owner demotion/deletion, membership tenant relocation, forged transfer GUC, cross-business transfer and transfer to a user outside the workspace are rejected. Direct UPDATE/DELETE of an owner can return zero affected rows because of RLS; tests inspect preserved ownership rather than falsely expecting every denied UPDATE to raise an exception. Non-owner member management stays available to owner/admin. Onboarding via create_business retains exactly one owner; direct ownerless business INSERT is revoked. Privileged owner removal triggers deferred SQLSTATE 23514 and rolls back.

Transfers serialize on a workspace lock, verify current authenticated actor after acquiring it, keep old owner as admin, promote the existing valid member and record one immutable event. In the concurrent pair, exactly one succeeds and the stale owner fails 42501. A fail-only audit trigger causes P0001 after the two role mutations; the entire membership snapshot and event count remain unchanged. No governance trigger is disabled.

## A-06 effective grants

Audit trails/receipts/baselines/movements are SELECT-only for authenticated. Effective INSERT/UPDATE/DELETE/TRUNCATE/TRIGGER/REFERENCES/MAINTAIN checks pass; direct expense-event TRUNCATE and UPDATE fail 42501. Global and public default privileges are exercised by newly created table, sequence and function under each of postgres and supabase_admin. Authenticated future SELECT/USAGE/EXECUTE and anon future function EXECUTE are absent. Existing application RPC grants and legitimate owner/admin business-event INSERT still work; event DELETE is denied. Migration postconditions detect inherited dangerous audit grants rather than silently revoking arbitrary role memberships. Managed Supabase role inheritance must still be rechecked remotely under a separate approval.

Canonical evidence: [results.json](artifacts/phase26a/20261116205027-878f46/results.json), [postchecks.json](artifacts/phase26a/20261116205027-878f46/postchecks.json). Earlier runs are retained, including failures; the canonical run supersedes their results rather than deleting them. Each SQL assertion includes its query, actor, output, SQLSTATE and exit code. Catalog definitions/owners/ACLs, policies, constraints, default privileges, roles and memberships are captured in postchecks.json.

