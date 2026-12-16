# Nexora Phase 2.6C-A — dedicated read-only role proposal

Date: 20 November 2026, Asia/Calcutta. **PROPOSED ONLY — not provisioned or executed.** Staging only: `zhkvjxttphydtzpbraak`. No production access or grant/role change is authorized by this document.

## Proposed identity and attributes

Use a new, dedicated, time-bounded login named `nexora_cert_ro`, provisioned only after explicit Product Owner approval by an authorized database administrator. Do not repurpose `postgres`, service-role API credentials, `cli_login_postgres` or protected `supabase_read_only_user`.

Required attributes: LOGIN, NOSUPERUSER, NOINHERIT, NOCREATEDB, NOCREATEROLE, NOREPLICATION, NOBYPASSRLS; connection limit 2; credential expiry at the end of the approved audit window. Require TLS certificate/hostname verification and an independently verified staging endpoint. Do not reuse staging administrator, production, application or local-container credentials. The login owns no schema, table, function, sequence or reporting view.

Set role defaults to `default_transaction_read_only=on`, `search_path=pg_catalog`, `statement_timeout=30s`, `lock_timeout=2s`, `idle_in_transaction_session_timeout=15s`. These are defense in depth, not a privilege boundary: ordinary role/session settings can be overridden, so effective object permissions must independently forbid mutations. Bound heavy scans by a reviewed batch/window plan rather than removing safeguards.

No membership in postgres, supabase_admin, authenticator, authenticated, service_role, pg_read_all_data, replication, file access, server-program, or other managed/elevated groups. NOINHERIT alone is insufficient: SET/ADMIN membership options and transitive memberships must also be absent. Do not give a user-controlled JWT a role claim that can impersonate this direct database login.

## Required minimum permissions

| Access | Proposal | Reason |
| --- | --- | --- |
| Database | CONNECT to the staging database only | Dedicated direct read session |
| Schema/catalog metadata | Normal safe `pg_catalog` access plus only required USAGE | Definitions/ACL metadata, not system secrets |
| Migration history | USAGE on `supabase_migrations`; SELECT only `version`, `name`, `statements` | Content reconciliation; version equality alone is insufficient |
| Public application tables | No raw business-table SELECT by default | Avoid full customer/supplier/payment data export |
| Auth/Storage tables | No direct credential/session/object-table access | Orphan/invariant counts exposed through approved reporting views |
| Restricted reporting schema | USAGE on non-API schema `nexora_certification`; SELECT on exact approved count views only | All-tenant aggregates without raw rows |
| Application functions | No operational/trigger SECURITY DEFINER EXECUTE | A SELECT-only label does not prevent function-mediated writes |
| Sequences | No USAGE or UPDATE; metadata only | `nextval`/`setval` are writes |
| DML/DDL/special table powers | No INSERT, UPDATE, DELETE, TRUNCATE, TRIGGER, REFERENCES, MAINTAIN or schema/database CREATE | Read-only credentials must remain safe if transaction defaults are changed |
| Large objects/files | No ownership, write, filesystem or program privileges | Avoid privileges outside ordinary table DML |

Database TEMP may be granted to PUBLIC by default. A direct REVOKE from the login cannot cancel a PUBLIC grant. An explicit strict no-TEMP policy therefore needs separate review of any global PUBLIC revoke and restoration of necessary existing roles' grants; do not silently alter those defaults. If temporary-object creation cannot be excluded without unacceptable platform impact, document it as a read-only-boundary limitation and stop for a decision. The prepared client issues no temporary-object statement.

Likewise, existing PUBLIC EXECUTE grants on SECURITY DEFINER functions can make a newly created SELECT-only login dangerous. NOINHERIT does not exclude PUBLIC. Review effective function privileges over all user schemas; private reporting views must not call unreviewed functions. A REVOKE from the audit login cannot negate PUBLIC privileges. Any required PUBLIC-grant normalization is a separately approved security change with explicit legitimate grants, not part of this preparation task. Existing managed-role inheritance/default grants must be checked before access certification.

## RLS and cross-tenant counts

Ordinary NOBYPASSRLS direct table reads without app membership can return zero rows. That would create a false clean historical preflight. Joining `authenticated`, forging an actor GUC, adopting tenant owners or using a service-role client is not an acceptable substitute.

Preferred design: an approved non-API reporting schema with exact views for the predicates in [inspection-plan.json](scripts/phase26c-a/inspection-plan.json). Views expose one count per condition, not arbitrary query filters or whole records. Their trusted owner must have independently verified all-tenant source visibility, including Auth `id` only where needed. The login itself remains NOBYPASSRLS and cannot adopt the owner. Views must not be security_invoker if that would apply the audit login's empty RLS visibility; enforce a reviewed owner/security-barrier strategy without exposing predicate functions or broader source objects. FORCE RLS can constrain an ordinary table owner too, so all-tenant visibility must be proved, not inferred from ownership.

The reporting owner thus has elevated **read visibility**, a material security-sensitive setup requiring explicit approval. Review view source/dependencies/ACLs and establish an independent total/count reference before claiming nonzero or zero aggregate results valid. Catalog metadata may be visible without USAGE on public/Auth, but helper functions must not be invoked for data inspection. If managed-schema permissions prevent this exact reporting design, prepare a restricted reviewed query gateway/provider-generated aggregate export instead. Do not add BYPASSRLS or unrestricted `pg_read_all_data` to the audit login merely to get counts.

The plan currently defines 101 candidate aggregate views. Provision only reviewed, applicable views after checking actual schema version. Views referring to 0022–0026 objects must not be created prematurely. A view returning safe UUID samples (maximum ten per nonzero finding) is an optional separately approved extension; the supplied executor currently returns counts only. Query body text for historical raw SELECTs is a design template for the trusted reporting owner, not execution authority for the audit login.

## Provisioning and revocation

An administrator must receive a separate approved setup plan, confirm exact staging provider identity, review privileges/view definitions and credential delivery, then provision the new role/views transactionally. No executable role/grant DDL or password-bearing setup script is provided in this task. No password belongs in a migration or SQL editor snippet.

Deliver the credential privately via an OS/password-manager secure prompt or approved secret mechanism. The prepared psql runner accepts a local secure password prompt and process-local libpq environment; no secret is passed in arguments or emitted. A nonsecret endpoint config resides outside Git; it contains no password or connection URL. Administrator and audit login permissions must be separated.

After the approved window: administrator disables login and terminates its remaining sessions if authorized, removes exact audit/view/history grants, and revokes the credential. Review dependencies before dropping the audit login or temporary reporting views; no CASCADE. Preserve audit evidence/checksums and record the access change. Role expiry alone does not end existing sessions. This revocation also requires an authorized action; none is executed now.

**Decision: setup requires separate approval.** Until effective privileges and all-tenant reporting coverage are verified, no connection or SQL execution is allowed.
