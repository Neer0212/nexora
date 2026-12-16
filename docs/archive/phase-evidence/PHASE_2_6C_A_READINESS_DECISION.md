# Nexora Phase 2.6C-A — readiness decision

Date: 20 November 2026, Asia/Calcutta.

**BLOCKED — safe dedicated read-only database access has not been established.** Access discovery and inspection-plan preparation are complete. Phase 2.6B remains **NOT READY**. No staging certification, migration, production readiness or deployment is authorized by these reports.

## Evidence

| Gate | Status | Finding |
| --- | --- | --- |
| Local checkpoint | VERIFIED | fix/security-remediation-phase-2, ceb9ea529d02fe770d46e5d3c20cef48121e9a75, original parent retained; no initial tracked/staged changes |
| Existing preservation | VERIFIED | Eight excluded files retained; all 28 migration working hashes match 2.6A register; original archive SHA-256 reverified |
| CLI execution/authentication | VERIFIED with limit | Existing official CLI 3.1.0 runs; whoami exit 0/JSON authenticated response; raw account output suppressed; not a database credential |
| Staging provider identity | VERIFIED | Live dashboard exact staging ref, name and origin; Healthy/Free/Nano/Singapore |
| Dedicated custom audit role | BLOCKED | Role page displays postgres only as project role; no suitable custom login/credential established |
| Protected provider read role | VERIFIED attributes / not accepted | supabase_read_only_user LOGIN=true, BYPASSRLS=true, SUPERUSER=false; effective grants/credentials/managed use not verified |
| Read-only connection configuration | BLOCKED | Local public staging env/cache only; no dedicated SQL connection configured; no populated inspected credential env variables |
| SQL/client runtime | BLOCKED / not executed | psql not on inspected PATH, Node pg absent; no client install or SQL; pooler/CA/endpoint verification pending |
| Prepared inspection plan | VERIFIED preparation | 22 catalog SELECTs; 101 aggregate candidates; 22 tenant reference edges/21 tenant-guard tables; 16 app RPC calls extracted |
| Runner static checks | VERIFIED preparation | PowerShell parser/Node syntax/SELECT shape/map coverage and plan-only invocation; execution/TLS/grants/SQL behavior untested |
| Actual catalog/data certification | BLOCKED | No fresh direct catalog/historical queries or returned counts in this task |

The existing dashboard main PRODUCTION badge still refers to the staging project's main branch. No production navigation occurred. No connection control/password/API-key page was opened; no SQL Editor use, RPC, database writes, role/grant creation, Auth/Storage mutation, settings change, migration, commit, push or deployment occurred.

## Required next decision

Approve a separately scoped **access provisioning/review** mission if desired, limited to staging and the role/reporting design in the proposal. Exact administrator operations and managed-role/default/PUBLIC permission implications must be reviewed before execution. It must cover a dedicated expiring nexora_cert_ro login, no elevated memberships, effective read-only grants and approved aggregate views with proved all-tenant source visibility. No managed-role password substitution or BYPASSRLS on the audit login.

The 101 candidate views include version-dependent checks; provision only an explicitly applicable, reviewed subset after independent schema verification, with coverage gaps recorded. Creating a reporting owner/schema/views or normalizing dangerous PUBLIC/default grants expands security-sensitive access and is not implicitly approved here. If role provisioning or global cleanup cannot be safely authorized, use a restricted reviewed provider aggregate-export/query-gateway alternative. Do not interpret unavailable data as zero rows.

After access setup, separately confirm the endpoint/CA and secure credential mechanism, approved trusted client path and applicable hash-pinned queries. Only then may a new explicitly authorized read-only execution mission run the prepared catalog reader, compare bodies/ACLs/contracts against the canonical local catalog, and read applicable aggregate views. Future output must be private and reviewed for secrets; no password or connection string in chat/logs/arguments/source. Backup/restore, signed JWT tests, fixtures, migration writes and deployments require their own later approvals.

## Delivered files

1. [Access discovery](PHASE_2_6C_A_ACCESS_DISCOVERY.md)
2. [Dedicated read-only role proposal](PHASE_2_6C_A_READ_ONLY_ROLE_PROPOSAL.md)
3. [Catalog inspection plan](PHASE_2_6C_A_CATALOG_INSPECTION_PLAN.md)
4. [Historical preflight plan](PHASE_2_6C_A_HISTORICAL_PREFLIGHT_PLAN.md)
5. [Security and credential handling](PHASE_2_6C_A_SECURITY_AND_CREDENTIAL_HANDLING.md)
6. This readiness decision.

Supporting new scripts: scripts/phase26c-a/inspect.ps1, connection-config.example.json, inspection-plan.json, catalog.sql, historical-templates.sql, historical-aggregate-reads.sql, prepare.mjs and extend-plan.mjs. Evidence: artifacts/phase26c-a/baseline.json, discovery-evidence.json, prepared-query-inventory.json and final-preservation.json.

New files are uncommitted preparation artifacts. Existing checkpoint reports/application/migrations/config/environment and excluded files remain unchanged. The old missing Phase 2.6B final manifest remains disclosed; no historical evidence was overwritten or falsely reconstructed. See final-preservation.json for actual final status/new-file inventory and hashes.

**STOP: await Product Owner approval. No proposal or prepared SQL is executed by this verdict.**
