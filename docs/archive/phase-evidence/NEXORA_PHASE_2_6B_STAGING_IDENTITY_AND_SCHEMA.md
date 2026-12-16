# Nexora Phase 2.6B — staging identity and schema

Recorded: 2026-11-17T05:35:23.177Z (UTC); 2026-11-17, Asia/Calcutta. Product Owner: Neer.

**Scope:** staging project `zhkvjxttphydtzpbraak` only, read-only assessment. No remote SQL, operational RPC, migration, fixture, Auth-user creation, backup/restore, settings change or other remote mutation was executed. Production was not accessed. No commits, pushes, merges, deployments or branch changes occurred. `.env.local` was not read; dotenv loading was disabled for local tests. Existing files remain preserved.

Statuses: VERIFIED = observed evidence; FAILED = demonstrated mismatch/check failure; BLOCKED = required access/tooling unavailable; NOT TESTED = no execution evidence; INFERRED = conclusion from source, metadata or provider documentation.

Repository: [baseline.json](C:/Users/Neer/Desktop/Projects/nexora/artifacts/phase26b/baseline.json). Local tests/contracts/bundle: [local-evidence.json](C:/Users/Neer/Desktop/Projects/nexora/artifacts/phase26b/local-evidence.json). Dashboard observations: [dashboard-observations.json](C:/Users/Neer/Desktop/Projects/nexora/artifacts/phase26b/dashboard-observations.json). Public HTTPS probe: [public-preflight.json](C:/Users/Neer/Desktop/Projects/nexora/artifacts/phase26b/public-preflight.json). Advisory refresh: [advisory-refresh.json](C:/Users/Neer/Desktop/Projects/nexora/artifacts/phase26b/advisory-refresh.json).

## Repository preservation

Branch `fix/security-remediation-phase-2`; HEAD `0a1267ae7a01e8b17db33d417a7adfbc88f102ad`. Before local additions: 79 modified tracked files, 95 untracked paths, 658 tracked paths, nothing staged. Full status, inventory, byte hashes and diff summary are in baseline.json. The baseline script itself accounts for its recorded 96th untracked path. All previously hashed non-environment files match Phase 2.6A; its intentionally null manifest self-hash is excluded from equality checks. No unexpected source/package/migration difference was found. 0001–0023 match the original manifest; approved 0024 equals exactly the original text with two approved parentheses. All 28 migration hashes match the 2.6A register. The original archive hash was reverified as `c7432391c407cc86ac9ef39a664bba2f134f6edd8acfd9ad345c5ab843c05cf8`; archive hashing did not extract environment files. No existing report was changed.

| Migration | SHA-256 | Register equality |
| --- | --- | --- |
| 0022_phase25_integrity_boundaries.sql | `52ca75cee5522be22745ccfe7ebf698f28256902ced8c9413ed76f8c2878c98f` | VERIFIED |
| 0023_phase25_atomic_operations.sql | `10155df09f07dbc5f1aeb389d6f9850184c282648a56ffb496362c9594706ae8` | VERIFIED |
| 0024_phase25_governed_decisions.sql | `456a319151a6cb85402fea2f58e79a3b89648699677de9759694eb046afdd474` | VERIFIED |
| 0025_phase26a_ownership.sql | `df9a0007e845d47a4e8de874a246226f34120c970a9ba05f023343655adb81ac` | VERIFIED |
| 0026_phase26a_expense_integrity.sql | `dd23b024edb7d67ba2b8bf22d0dc7b7efbf1577bdeb212a15168c92e9c4c9bd6` | VERIFIED |
| 0027_phase26a_privileges.sql | `588970e25707c67370368d597a184deba90598b425e27b62f79944c42f2f4a16` | VERIFIED |
| 0028_phase26a_checkout_contract.sql | `04b0efc4a52706126a1942661738510c4cef60d99521029e0bc17b015c023d1c` | VERIFIED |

## Identity and access evidence

| Check | Result | Limit |
| --- | --- | --- |
| Project identity | VERIFIED in live provider dashboard: nexora-staging; exact ref and API origin shown | Authenticated account is elevated for management; no SQL/editor query used |
| Reachability | VERIFIED for provider dashboard; project Healthy/Nano/Singapore | Fresh public HTTPS GETs failed in this execution environment |
| Migration history | VERIFIED live display: 0001–0021; inserted-at values Unknown | Recorded migration SQL does not prove catalog equality |
| Database version | BLOCKED fresh check; 2026-11-15 SQL reported PostgreSQL 17.11; cached 17.11.0.018 | Local certification used 17.12; cache is not live server proof |
| Supabase CLI | Cached official package metadata version 3.1.0 found; no CLI on sandbox PATH | Launcher/authentication check blocked by approval-review infrastructure; no login/projects list |
| Public configuration | VERIFIED: .env.staging.local public configuration accepted by existing staging validator | Opaque key target not independently proven by successful fresh HTTPS response |
| Read-only SQL | BLOCKED — dedicated read-only database access unavailable | Owner explicitly forbade postgres password/service-role/elevated substitutes or role provisioning |
| Backup | VERIFIED overview: No backups; FREE plan; no branches | Detailed backup settings/PITR not freshly inspected |
| Remaining dashboard reads | BLOCKED by automatic approval review internal resource-routing error | No further action was executed and no security restriction was bypassed |

The dashboard main-branch badge says PRODUCTION but its link remains the approved staging ref. That UI label does not identify the forbidden production project. Only approved-project links were opened; project/organization selectors and secret controls were not opened.

## Catalog coverage

Fresh dashboard evidence covers public function names, named arguments and invoker/definer markers, with full displayed bodies read for checkout (ten arguments), recommendation transition and Autopilot transition. Function owners, search paths, ACLs, column grants, defaults, role inheritance, complete table definitions, enums, constraints, triggers, policies and index validity remain **BLOCKED for fresh certification**. The 2026-11-15 catalog is retained as dated evidence, never relabeled as current.

[Draft catalog SELECTs](C:/Users/Neer/Desktop/Projects/nexora/scripts/phase26b/catalog-read-only.sql) records the required queries, including PostgreSQL 17 MAINTAIN checks. It was not executed. Comparing actual pg_get_functiondef and catalog properties to [canonical 2.6A catalog](C:/Users/Neer/Desktop/Projects/nexora/artifacts/phase26a/20261116205027-878f46/postchecks.json) remains mandatory.

## Local verification

Fresh: 990/990 Vitest tests, 62 files, exit 0; TypeScript --noEmit --incremental false exit 0; ESLint exit 0, zero errors/17 existing warnings. Tests used an assessment-only config with envDir:false and synthetic masked environment. No browser business workflow, signed JWT or staging operation was run. Production build/header results are prior 2.6A evidence, not a fresh 2.6B run; the usual launcher reads .env.local and was deliberately not executed.

The initially generated contract parser omitted an unqualified enum argument and reported one false mismatch. The parser was corrected without changing application/SQL; the initial evidence is retained. The already passing test suite was not redundantly rerun. Final local comparison: 16 named RPC payloads, zero mismatches.
