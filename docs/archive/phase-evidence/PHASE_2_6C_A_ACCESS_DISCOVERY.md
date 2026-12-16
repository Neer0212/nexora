# Nexora Phase 2.6C-A — access discovery

Date: 20 November 2026, Asia/Calcutta. Discovery evidence timestamps are UTC. Product Owner: Neer.

**Outcome: BLOCKED for dedicated database access. Discovery/preparation completed; no SQL was executed.** Production was not accessed. No database, role, grant, Auth, Storage or project setting was changed. No commit, push or deployment occurred.

## Local checkpoint

- Branch: `fix/security-remediation-phase-2`.
- HEAD: `ceb9ea529d02fe770d46e5d3c20cef48121e9a75`.
- Parent: `0a1267ae7a01e8b17db33d417a7adfbc88f102ad`.
- At task start: no staged or unstaged tracked changes; exactly the eight approved excluded files remained untracked.
- All 28 on-disk migration hashes match the Phase 2.6A register. The approved checkpoint and existing files are preserved.
- Original external archive: 684,319,716 bytes; SHA-256 `c7432391c407cc86ac9ef39a664bba2f134f6edd8acfd9ad345c5ab843c05cf8`, reverified locally without extraction.

The initial snapshot, configuration-presence checks and migration hashes are in [baseline.json](artifacts/phase26c-a/baseline.json). New preparation reports/scripts/artifacts are uncommitted additions. They do not modify the existing checkpoint or application code.

## CLI discovery

The sandbox PATH does not resolve Supabase CLI. The previously located official npm-cached Windows executable was inspected at:

`C:/Users/Neer/AppData/Local/npm-cache/_npx/aa8e5c70f9d8d161/node_modules/@supabase/cli-windows-x64/bin/supabase.exe`

Its official launcher/package metadata resolves that existing platform binary. Version/help execution verified **3.1.0**. No installation/update occurred. It advertised a newer version, but none was installed. The following local/account-status commands were executed through approved host access:

```text
supabase --version
supabase --help
supabase whoami --help
supabase whoami --output-format json --log-level error
```

For `whoami`, a process wrapper captured output in memory, printed only exit/status booleans and suppressed all raw account output. Exit 0 with a parsed JSON object confirms an **authenticated CLI account response**. It does not prove a project-specific token scope, a database login, a read-only privilege boundary or remote database identity. CLI-managed credentials were never directly inspected/copied. No `login`, `link`, project list, `status` secret dump, `db` operation, migration command or SQL inspection was invoked. Version/help also displayed an update advisory; no database was queried by the agent.

## Local configuration

| Observation | Verified result | Limit |
| --- | --- | --- |
| `.env.staging.local` | Only three public staging keys configured: environment selector, URL, publishable key; URL matches exact staging origin and public key is populated | Values suppressed; no direct read-only connection configured |
| `.env.local` | Not read | Its contents are not a discovery source |
| `supabase/.temp/project-ref` | Matches `zhkvjxttphydtzpbraak` | Cached linkage is not fresh remote identity proof |
| Cached PostgreSQL version | `17.11.0.018` | Cache is not a live server-version query |
| Current process database/Supabase credentials | No populated inspected credential variable names | Credentials in a different shell or OS credential store are not assumed usable |
| `psql`, Node `pg` | `psql` not resolved by current PATH; `node_modules/pg` absent | No client installed; host-wide absence is not proven |
| Docker executable | Not visible to sandbox at known user path | Prior host execution succeeded in 2.6A; no Docker operation needed or attempted here |

Public application keys cannot be used as a PostgreSQL catalog login. Existing app clients/launcher and instrumentation pin the application origin, but that does not authorize their execution in this mission. The launcher was read as source only because it also inspects `.env.local`. No application was launched.

## Fresh dashboard discovery

Existing Chrome authentication reached only:

- `https://supabase.com/dashboard/project/zhkvjxttphydtzpbraak`
- The staging Database schema visualizer and `/database/roles` pages, through observed navigation links.

The live overview showed **nexora-staging**, exact staging API origin `https://zhkvjxttphydtzpbraak.supabase.co`, Healthy, Free/Nano, Singapore, no branches, last migration `fix_pos_return_overload`, and no backups. This refreshed provider identity is independent of cached CLI linkage. The dashboard main-branch PRODUCTION badge linked to the staging ref; it was not the forbidden production project.

The role page showed the protected Supabase service roles, plus **postgres as the sole displayed project database role**. No custom certification login was displayed. It included `supabase_read_only_user`, a protected managed service role. Expanding its disabled attribute panel showed:

| Attribute | Displayed value |
| --- | --- |
| LOGIN | true |
| SUPERUSER | false |
| BYPASSRLS | true |
| CREATEROLE / CREATEDB / REPLICATION | false |

Role names alone do not establish suitability. Its effective table/function grants, membership/inheritance, credential availability and intended provider use are unverified. It is not a dedicated least-privilege role for Nexora certification. No password reset, role action menu, Add role, Connect/API-key control or mutable switch was used. No attempt was made to log in as any displayed database role.

Discovery outcome was recorded at `2026-11-20T14:03:00.426Z`; see [discovery-evidence.json](artifacts/phase26c-a/discovery-evidence.json). Dashboard metadata was read only; SQL Editor was not opened or executed. No full user/customer/business dataset was read or exported.

## Exact blocker

No suitable dedicated login/credential has been established. An authenticated dashboard/CLI account and a managed BYPASSRLS role cannot substitute for audited read-only database access. Fresh catalog and historical-data execution remain **BLOCKED**.

Next requirement is a separately approved provision/review of `nexora_cert_ro`, its effective PUBLIC/inherited permissions and the restricted reporting visibility described in [the role proposal](PHASE_2_6C_A_READ_ONLY_ROLE_PROPOSAL.md). Trusted psql/TLS endpoint and private credential delivery must then be verified. This report executes none of that setup.

Skills consulted: computer-use SKILL.md and its guidance/confirmation references; current CUA browser documentation governed the actual browser operations. No SQL/testing execution or remote provisioning skill was invoked.
