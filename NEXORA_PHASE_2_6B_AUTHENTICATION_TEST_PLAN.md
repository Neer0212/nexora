# Nexora Phase 2.6B — authentication and authorization test plan

Recorded: 2026-11-17T05:35:23.177Z (UTC); 2026-11-17, Asia/Calcutta. Product Owner: Neer.

**Scope:** staging project `zhkvjxttphydtzpbraak` only, read-only assessment. No remote SQL, operational RPC, migration, fixture, Auth-user creation, backup/restore, settings change or other remote mutation was executed. Production was not accessed. No commits, pushes, merges, deployments or branch changes occurred. `.env.local` was not read; dotenv loading was disabled for local tests. Existing files remain preserved.

Statuses: VERIFIED = observed evidence; FAILED = demonstrated mismatch/check failure; BLOCKED = required access/tooling unavailable; NOT TESTED = no execution evidence; INFERRED = conclusion from source, metadata or provider documentation.

## Feasibility findings

Actual Auth provider/signup/SMTP/redirect/signing/PostgREST role configuration is **BLOCKED for fresh certification**. Public GET /auth/v1/settings and /rest/v1/ failed; no JWT/sign-in/user list was obtained. Dashboard identity is verified, but that does not prove JWT role mapping or user-test readiness. Prior local SET ROLE tests are real PostgreSQL policy tests, not managed Supabase Auth.

[Supabase JWT documentation](https://supabase.com/docs/guides/auth/jwts), [claims reference](https://supabase.com/docs/guides/auth/jwt-fields) and [role documentation](https://supabase.com/docs/guides/database/postgres/roles) describe the expected model: the validated signed token's role controls PostgREST database role; sub identifies the user. Application business roles owner/admin/member/viewer live in business_users and are not four separate PostgreSQL login roles. auth.uid() should resolve the UUID sub, and auth.role() the role claim from transaction-local request claims. Their actual staging definitions, grants and authenticator membership require fresh read-only catalog capture; the exact implementation is not certified here. User sessions generally require staging issuer, authenticated role/audience, valid expiry/signature and stable sub; do not require the legacy anon/service token ref field on every user JWT.

Live displayed recommendation/Autopilot bodies check membership, not approved capabilities. Existing EXECUTE/RLS may materially affect reachability; that must be measured with real JWTs after correction. Do not mint synthetic privileged JWTs or use service-role responses as RLS evidence.

## Later bounded test design

After separate backup/restore, migration and fixture approval, create two new isolated businesses and eight dedicated test identities: owner/admin/member/viewer per business. Use an enabled authentication mechanism verified beforehand, with credentials stored privately and synthetic noncustomer data. Do not repurpose existing users/businesses or change signup/provider settings. Admin Auth creation, if required, is explicitly separate trusted setup and never the RLS test client. If required authentication/cleanup facilities are unavailable, stop for a plan decision.

| Operation | Owner | Admin | Member | Viewer |
| --- | --- | --- | --- | --- |
| Read tenant data | Allow | Allow | Allow | Allow |
| POS checkout/returns | Allow | Allow | Allow | Deny |
| Customer/supplier writes | Allow | Allow | Allow | Deny |
| Purchase creation/receiving | Allow | Allow | Allow | Deny |
| Expenses | Allow | Allow | Allow | Deny |
| Product master/manual stock | Allow | Allow | Deny | Deny |
| Recommendation governance / Autopilot approval | Allow | Allow | Deny | Deny |
| Workspace settings | Allow | Allow | Deny | Deny |
| Ownership transfer | Current owner only | Deny | Deny | Deny |

Execute allowed and denied operations using real signed Supabase sessions and PostgREST requests, plus matching browser flows. Verify tenant A cannot read/write/reference tenant B products, customers, suppliers, orders, recommendations/actions or memberships. Test viewer direct DML/RPCs, stale owner, missing membership, tampered/expired/wrong issuer tokens, unknown capability and invalid business-role assignments. Unknown enum roles must fail; no manager/staff role is introduced. Use dedicated read-only inspection to verify state after failed writes.

Capture sanitized HTTP status, response error code/SQLSTATE where returned, actor test label and aggregate before/after state; no JWT/password/API-key/session output. A denied UPDATE can validly return 200/zero rows under RLS, so inspect preserved data. Capture exact responses rather than promising 403 for every denial. Include cross-tenant references, ownership concurrency, genuine stock/return/receiving overlap, duplicate-key retries, lost responses and atomic rollback. No such request ran during this mission.

Candidate fixture ceiling for a later detailed approval: two businesses/eight Auth users; eight products/four customers/four suppliers; up to twelve purchase headers, 24 sale headers, 24 return headers, twelve recommendations/eight actions/eight expenses with bounded items/events. Proposed ceiling is 1,500 new public rows and 1,000 authenticated test requests, including journal/ledger receipts; exact allocation must be revised after read-only preflight. These are proposed writes, not executed or authorized now.

Cleanup must respect RESTRICT audit FKs and immutable events; do not promise simple deletion of test users/workspaces. Prefer a separately approved disposable target; otherwise retain a named fixture namespace with reviewed archival policy. No delete/reset or teardown authorization is implied.

## Future dedicated read-only access — separate approval item

Do not provision now. A dedicated login should be NOINHERIT, NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOREPLICATION, NOBYPASSRLS, with no membership in postgres/supabase_admin/service_role/authenticator/authenticated or file/program/replication roles. Require verified staging host/ref, TLS certificate verification, bounded connection count/expiry, private credential delivery, statement/lock timeouts and explicit CONNECT/schema access only. Set default_transaction_read_only as defense in depth; it is user-changeable and does not itself make credentials read-only.

Catalog access may use PostgreSQL's normal metadata visibility and safe metadata functions; grant only required migration-history SELECT(version,name,statements). No application operational EXECUTE, sequence USAGE/UPDATE, business DML, schema CREATE, database CREATE/TEMP or server-file privileges. Check effective/inherited PUBLIC grants as well as direct ACLs. Existing PUBLIC EXECUTE on SECURITY DEFINER routines can defeat a naive SELECT-only login: revoking from the login alone cannot negate PUBLIC. Any required PUBLIC-grant correction is a separately reviewed mutation with explicit legitimate-user grants, not an action in this mission.

For trustworthy all-tenant aggregate preflight without BYPASSRLS/global raw-data grants, separately approve reviewed restricted reporting views in a non-API schema, owned by a trusted role, exposing only specified counts and bounded UUIDs from the full 0022 map/ownership/expense/proposal/financial predicates. Grant the login USAGE on that schema and SELECT on those exact views only. If that implementation cannot satisfy coverage and read-only effective permissions, use a reviewed read-only query gateway/export mechanism instead; do not silently grant pg_read_all_data/BYPASSRLS or Auth credential-table access. Auth orphan checks can be exposed as counts/UUIDs without SELECT on credential-bearing Auth columns. The reporting-view creation and any global privilege cleanup require a new explicit Product Owner approval.
