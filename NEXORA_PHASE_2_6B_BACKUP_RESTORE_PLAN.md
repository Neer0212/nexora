# Nexora Phase 2.6B — backup and restore plan

Recorded: 2026-11-17T05:35:23.177Z (UTC); 2026-11-17, Asia/Calcutta. Product Owner: Neer.

**Scope:** staging project `zhkvjxttphydtzpbraak` only, read-only assessment. No remote SQL, operational RPC, migration, fixture, Auth-user creation, backup/restore, settings change or other remote mutation was executed. Production was not accessed. No commits, pushes, merges, deployments or branch changes occurred. `.env.local` was not read; dotenv loading was disabled for local tests. Existing files remain preserved.

Statuses: VERIFIED = observed evidence; FAILED = demonstrated mismatch/check failure; BLOCKED = required access/tooling unavailable; NOT TESTED = no execution evidence; INFERRED = conclusion from source, metadata or provider documentation.

## Available evidence

Live staging overview: FREE plan, Nano, No backups, No branches. Detailed backup/PITR settings were not opened before dashboard tooling became blocked. Supabase's [backup documentation](https://supabase.com/docs/guides/platform/backups) and [Free-plan FAQ](https://supabase.com/kb/faqs/platform/free-plan-backups), consulted on 2026-11-17, state that Free projects require manual exports; automatic daily backups are offered on paid plans. Project-specific export permissions and PITR availability remain unverified. No backup artifact or restore attempt was produced in this mission.

The earlier NEXORA_PHASE_2_6_BACKUP_RESTORE_EVIDENCE.md is a blocked preparation record, not a working runbook. Its Docker-unavailable blocker is superseded by 2.6A local Docker/PostgreSQL execution evidence; its three-file plan/old 0024 hash are obsolete. NEXORA_BACKUP_AND_RESTORE_RUNBOOK.md is missing. The original filesystem ZIP is repository preservation, not a database backup.

| Component | Required artifact/verification | Current status |
| --- | --- | --- |
| Schema | Tables/types/functions/RLS/constraints/triggers/indexes/ACLs with schema history | NOT TESTED backup |
| Business data | Consistent snapshot and sequence values, encrypted private output; row counts/checksums | NOT TESTED backup |
| Roles/default grants | Reviewed role definitions, ownership/memberships/default ACLs; no password/log export | NOT TESTED backup |
| Migration history | Explicit supabase_migrations capture and file/version reconciliation | No backup; live display only |
| Managed Auth | Separately scoped auth user/identity/relationship coverage; secure credential-bearing artifacts | NOT TESTED; default CLI exclusions must be verified |
| Storage | Bucket/object metadata and separate actual object-file copy/checksums | NOT TESTED; DB backups do not restore object bytes |
| Settings/services | Auth providers/redirects/SMTP/signing/service configuration handled separately | NOT TESTED; do not expose or change secrets |
| Automated backups/PITR | Provider entitlement, retention, downloadable format and recovery target evidence | Overview No backups; detailed configuration BLOCKED |
| Isolated restore | New network-isolated local PG17 target; schema/data/query/security consistency | NOT TESTED; earlier clean/historical rehearsal is not snapshot restoration |

## Separate execution approval required

This is a plan, not authorization. Later approval must identify staging ref, exact export schemas/components, secure destination, authorized read access to protected Auth/Storage components, isolated local restore/rehearsal target and data-retention handling. An aggregate-only audit login will not supply a complete backup. No elevated connection may be substituted during 2.6B.

Use an explicit verified staging endpoint, TLS verification and credentials through a secure prompt/process mechanism, never arguments/logs/source/chat. Validate the actual installed CLI's help and defaults before choosing commands: standard Supabase dump flows can exclude managed schemas, so a public schema-only export must never be described as complete. Do not use cached linkage as target proof. Prefer custom-format PostgreSQL logical artifacts with explicit component manifests and a coherent snapshot. Record UTC snapshot time, file byte sizes/SHA-256, pg_dump version, components excluded and recovery point. Encrypt sensitive Auth/business data outside Git with a separately agreed retention policy. Role credentials require independent recreation, not plaintext export.

Reverify Docker/official pinned PostgreSQL 17 image. Restore into an empty, separately named isolated local container/database/volume with independent local credentials, network none and no remote targets. Reconstruct required managed-schema dependencies and reviewed roles locally. Restore pre-data, data and post-data in normal archive dependency order; do not use --disable-triggers, ALTER DISABLE TRIGGER, weakened RLS/ACLs, CASCADE or deletion to force success. Existing governance is never disabled on staging or on an already operating restored target. A missing/incompatible object or failed constraint is a hard stop, not an ignored error.

After full reconstruction verify source versus restored migration history, definitions, owners/ACLs/defaults/RLS, constraints/index validity, sequence state, aggregate business checksums/counts and membership/Auth references. Run core read queries and local authorization/financial checks; repeat historical upgrade on a separate copy. Managed Auth service/session/JWT configuration and actual Storage bytes need their own verification: a bare PG17 restore cannot certify those services. A successful complete restore must be evidenced before a separately approved migration write.

Committed migration recovery should use a separately approved disposable target or verified snapshot restoration, with recorded data-loss window. Do not reset/destroy the current staging environment. Provisioning a disposable remote project/branch requires separate explicit approval; Free plan evidence does not establish that facility available.
