# Nexora Phase 2.6C-A — catalog inspection plan

Date: 20 November 2026, Asia/Calcutta. **Prepared, not executed.** Current HEAD is `ceb9ea529d02fe770d46e5d3c20cef48121e9a75`. Exact staging ref/origin only; no production access or SQL during this mission.

## Prepared assets

- [inspection-plan.json](scripts/phase26c-a/inspection-plan.json): 22 labeled catalog SELECTs, their prerequisites, expected local function hashes, all migration hashes, and 16 extracted application RPC call sites.
- [catalog.sql](scripts/phase26c-a/catalog.sql): readable SELECT statements, no DDL/DML, operational RPC calls or fixtures.
- [inspect.ps1](scripts/phase26c-a/inspect.ps1): plan-only by default; prepared future direct psql reader with target/access attestations, TLS verify-full, isolated process environment, read-only transactions and generic errors.
- [connection-config.example.json](scripts/phase26c-a/connection-config.example.json): no credential/connection URL; placeholder host/CA/output paths deliberately cannot execute.

No SQL parser/database rehearsal was run because this task prohibits SQL execution, including local experiments. Node source syntax and PowerShell source parsing passed; the plan-only PowerShell route was exercised without a connection or password prompt. Static checks verify SELECT statement shapes, no embedded semicolon/multi-statement jobs and complete reference-map coverage. These are preparation checks, not database syntax/privilege correctness certification.

## Query sequence and coverage

| Jobs | Evidence and decisions |
| --- | --- |
| identity | PostgreSQL version, current database/session/current role, read-only state and login attributes; refuse elevated actor |
| roles / role_memberships / role_settings | Nonsecret attributes; PostgreSQL 17 INHERIT/SET/ADMIN options, role timeouts/search paths; no `pg_authid`, passwords, arbitrary GUC values or sessions |
| schema_privileges / database_privileges | Effective USAGE/CREATE/CONNECT/TEMP for anon/authenticated/audit login; identify PUBLIC grants |
| migration_history | Versions/names/statements for all applied rows, including unexpected versions; compare 0001–0028 sources and corrected 0024 hash, not just 21/28 counts |
| tables / columns | Owners/kinds/ACLs, RLS/FORCE RLS, relation options, types/typmods/defaults/nullability/identity/generated flags; approximate sizes, never business record contents |
| constraints / enum_types | CHECK/FK/unique/PK, validation/deferral, enum label order including committed returned status and supported owner/admin/member/viewer |
| policies | Every predicate, permissive/restrictive flag, command and target role; detect extra permissive policies |
| functions | Complete pg_get_functiondef, argument names/types/defaults, owner, kind, definer/invoker, volatility, search_path/settings and raw ACL; Auth uid/role/jwt **definitions only** |
| triggers | Internal/FK/deferred and application triggers, enabled state, function identity and definition; no trigger invocation/disablement |
| indexes | Definition, unique predicate, ready/valid status and size; no index creation/reindex/maintenance |
| views | Reconciliation/reporting definition, owner/ACL/security_invoker/security_barrier options; review dependencies before executing any data view |
| default_privileges | Global/schema defaults for every object-creator role, including postgres/supabase_admin; future-object behavior inferred, not tested by CREATE |
| effective_table/column/sequence/function_grants | Full effective checks for anon/authenticated/audit login, including MAINTAIN, column grants and PUBLIC/role inheritance; no function execution |
| dependency_graph | Dependants of application functions/tables; obsolete signature DROP safety, without CASCADE or DDL |

The runner requires current/session user `nexora_cert_ro`, read_only on, LOGIN and the approved non-elevated attributes. That query does not prove provider project identity: `current_database()='postgres'` is common across Supabase projects. Independent live dashboard project ref plus reviewed provider endpoint/TLS evidence must be recorded **before** connection. Direct allowlisted hostname is a defense, not sufficient identity proof. Pooler/IPv4-only routes are not currently supported by this runner; an exact reviewed host/username mapping variant would be required rather than guessing or accepting arbitrary pooler credentials.

Catalog results can reveal hardcoded secrets in function/history definitions. The runner screens key/JWT/private-key/credential-URL patterns and stops before saving potential sensitive results; it is not a comprehensive secret scanner. Outputs stay in an approved private non-Git directory for contextual review/redaction. No raw catalog data or stderr is printed. Never assume source inspection alone proves no embedded credentials.

## Canonical comparison

Compare against [local PostgreSQL catalog](artifacts/phase26a/20261116205027-878f46/postchecks.json), not old staging exports. Record exact actual body/property hash and semantic differences; normalize line endings only for textual comparison and separately retain original bytes/hash. Source migration raw hash and pg_get_functiondef hash represent different formats, so equality is not expected between those two representations.

Every actual app RPC name/named payload in the plan must have exactly one compatible function; defaults and overloads must be reconciled. Particular requirements:

1. Checkout v26a six-argument wrapper exists with correct underlying ten-argument canonical body; nine-argument old overload absent. Server owns catalog totals, stable replay/stock locks and financial effects; inspect bodies, do not execute.
2. Return five-argument signature includes partial `p_items`, canonical original links/counters/signed refunds and eligibility; obsolete overloads absent.
3. Purchase create/receive/cancel, stock adjustment/product master RPCs have correct permission, tenant, idempotency and movement boundaries.
4. Recommendation refresh preserves lifecycle/null confidence/object evidence; transitions use owner/admin capability and valid COALESCE expression. Autopilot persistence/dedupe/approval/rejection/simulation validate actor and transition inputs.
5. Ownership transfer is owner-only/atomic with unique owner index, deferred cardinality and membership guards. Admin cannot mutate owner through direct table rights.
6. Expenses have explicit finite/nonnegative/range/scale validation plus immutable journal; audit trails lack direct DML/TRUNCATE/TRIGGER/REFERENCES/MAINTAIN. RLS is not a TRUNCATE defense.
7. No unsafe search path, wrong function owner, inherited EXECUTE/column grant, disabled trigger, invalid index, unvalidated tenant FK or duplicate permissive policy is omitted from drift review.

Migration-history equality is not SQL-content equality. Unexpected objects/partial migration/conflicting default grants or historical data must block application. Do not replay/repair migrations, create test objects or call functions to prove a catalog point in this phase. Enum 0020 must already be committed before later label use; inspect only, no ALTER.

## Later execution and evidence

Default local invocation prints the plan only:

```powershell
& .\scripts\phase26c-a\inspect.ps1
```

No execute invocation is authorized here. A later approved run supplies the verified absolute trusted psql path, private nonsecret config and explicit target/effective-privilege attestations. `-Execute` wraps each labeled SELECT in BEGIN READ ONLY / ROLLBACK, sets 30-second statement and 2-second lock limits and uses `-X -w` so psqlrc/fallback password prompts are excluded. No SQL command/credential appears in process arguments. Execution is preparatory and untested; psql is not available on the inspected PATH.

Capture UTC time, query hash/ID, target evidence, exact result grants/properties, statement duration, and SHA-256 of reviewed private evidence. Stop on missing columns/objects/access denial/timeout rather than interpreting empty or absent data as a pass. Definitions/settings/grants comparisons and data-view authorization precede aggregate execution. Real signed JWT/RLS, concurrency, migration/backup/restore remain separate later missions.
