# Nexora Phase 2.6C-A — security and credential handling

Date: 20 November 2026, Asia/Calcutta. **No provisioning or SQL execution occurred.** This document is a future access-handling plan, not authorization to change secrets, roles, grants or project settings.

## Target boundary

Only project `zhkvjxttphydtzpbraak` and exact origin `https://zhkvjxttphydtzpbraak.supabase.co` are permitted. Production `ymoavopubdtkvfrcsjal` is forbidden. The live authenticated staging dashboard verified ref/name/origin. Cached linkage and a database named postgres are insufficient. Before a future connection, independently attest the provider's actual endpoint mapping and project ref; compare TLS certificate/hostname and exact login.

The prepared runner currently allows only direct host `db.zhkvjxttphydtzpbraak.supabase.co`, port 5432, database postgres and proposed user nexora_cert_ro. This allowlist does **not** claim the endpoint is reachable or verified. It rejects arbitrary hosts/username suffixes and has no default connection URL. If the machine needs a Supavisor pooler/IPv4 route, obtain exact provider mapping and a separately reviewed runner variant, not a guessed hostname or credentials. Do not connect through the local PostgreSQL container or reuse admin passwords. No DNS override, TLS bypass or production fallback.

## Credentials and configuration

- Do not ask for password/token/JWT/connection strings in chat. Use an approved private OS/password-manager mechanism or secure local prompt.
- The task inspected `.env.staging.local` only to report public key names/presence and exact staging URL match; values were suppressed. `.env.local` was not read, loaded, hashed or modified.
- The CLI's official credential store was used only by its own `whoami` operation. Raw CLI account output remained in memory and was suppressed. No token store, session or browser hidden state was inspected.
- A publishable/anon application key is not a PostgreSQL login. `postgres`, service_role, CLI-backed postgres and managed BYPASSRLS login credentials cannot substitute for nexora_cert_ro.
- Endpoint/CA/user/output settings are nonsecret, stored outside Git in a private config derived from the example. No config password/token/connection URL field exists. Secure input is password-only.
- Do not reuse credentials from production, staging administration, users or local containers. Credential creation/expiry/rotation/revocation require a separately approved administrator action.

## Prepared executor safeguards

[inspect.ps1](scripts/phase26c-a/inspect.ps1) defaults to a local plan print. `-Execute` exists solely for a future separately approved run. It requires explicit target/effective-read-only attestations, verified trusted absolute psql path, validated exact direct target and a CA file. Historical execution additionally requires all-tenant aggregate-view coverage attestation. The password is prompted through Read-Host -AsSecureString only after checks, never in command arguments, source, report or console.

Each child process receives an explicitly cleared environment plus required OS fields and process-local libpq settings. No inherited DATABASE_URL/PGSERVICE/PGPASSFILE/PGHOST/PGOPTIONS/service-role credentials can restore another target. The password is passed via child PG environment only; source and arguments contain no value. `psql -X -w` disables startup rc and fallback prompt; all SELECT text goes to standard input. BEGIN READ ONLY and ROLLBACK, pg_catalog search path, statement/lock/idle/connect limits and verify-full are mandatory. No DML/DDL, operational RPC, role switch, claim impersonation, fixture, COPY, sequence advance or Auth/Storage operation is issued.

SecureString must briefly be converted to plaintext for libpq. The unmanaged BSTR is zeroed in finally and password references are discarded; a managed immutable string/process environment can still exist transiently in process memory. Do not claim perfect memory erasure. Run on a trusted private local host without transcript/debug/capture; no child command-line or environment dump. Do not expose processes to unrelated users. No credentials are written to disk by the runner.

Plan/catalog function definitions may contain secrets even though metadata SELECTs are read-only. The runner stops on common key/JWT/private-key/credential-URL patterns before saving output. This is a coarse guard, not comprehensive secret detection; ambiguous output needs private contextual review/redaction before any report/Git addition. Raw stderr is suppressed, not archived. Generic errors identify only query ID and stop; they do not print connection addresses or returned rows. Query results go only to a new approved private directory outside Git; nothing is overwritten. Future approval must define that directory's ACL/encryption/retention. Catalog outputs are not automatically safe to publish.

Reports may include project ref, function source, schema metadata, migration hashes, query ID/count, timestamps and minimal approved UUIDs. They must omit keys/passwords/JWTs/user sessions and complete business record exports. The historical executor returns counts only from exact reviewed views. No customer/supplier/contact/payment values are needed to prepare access.

## Effective read-only access audit

Before use, separately review attributes, transitive membership/SET/ADMIN options, ownership, PUBLIC grants, column/table/sequence/function/default privileges, database TEMP/CREATE, schema CREATE, large-object/file/program access and managed privileges. `default_transaction_read_only` and NOINHERIT do not override PUBLIC privileges. A function called by SELECT can mutate through SECURITY DEFINER, so reviewed query text must not invoke arbitrary application functions; restricted reporting views must have safe dependencies. No such grant changes or privilege probes involving writes are executed now.

The managed supabase_read_only_user role shown by the dashboard has LOGIN and BYPASSRLS enabled. That enables global visibility and requires careful review; it is not accepted as the dedicated least-privilege connection. Its password/grants were not obtained. Do not alter a protected service role.

## Validation performed and limits

Local-only checks: checkpoint identity/status, migration/archive hashes, Node source syntax, PowerShell parser, SELECT-shape/static map checks and runner plan-only route. No password prompt or connection/SQL occurred. Full SQL parsing/behavior/TLS/client execution, dedicated grants, actual role audit and result masking are **NOT TESTED/BLOCKED**, not certified from source. CLI account authentication and dashboard identity/role attributes are observed evidence only.

Stop on any target/credential/grant/scope mismatch. Do not install clients, change security controls, use an elevated fallback, relax timeouts or modify roles/data to make discovery succeed. Revocation requires separately approved disable-login/session/grant cleanup with no CASCADE. Preserve the checkpoint, excluded files and original archive.
