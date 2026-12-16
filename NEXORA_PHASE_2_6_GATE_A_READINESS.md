# Nexora Phase 2.6 — Gate A readiness

Report date: 2026-11-17, Asia/Calcutta. Product Owner: Neer.

**Gate A verdict: CONDITIONAL. Phase 2.6 remains INCOMPLETE. Gate B is not authorized.** Repository preservation and live staging HTTP identity are verified. The independently captured database catalog establishes a baseline, but it is dated November 15; current dependency and historical-data preflights, PostgreSQL rehearsal, authenticated tests and restoration remain outstanding.

**No database writes occurred during Gate A. Production was not accessed.** No migration, fixture, Auth user, operational RPC, deployment, commit, push, branch change, dependency installation or application correction was performed. Local verification and creation of this report/supporting evidence are the only audit activities that produce local artifacts. Supplying staging credentials or asking to continue did not approve Gate B.

## 1. Repository baseline and preservation

| Check before creating this report | Observed result |
| --- | --- |
| Repository | `C:\Users\Neer\Desktop\Projects\nexora` |
| Branch | `fix/security-remediation-phase-2` |
| Full HEAD | `0a1267ae7a01e8b17db33d417a7adfbc88f102ad` |
| Tracked inventory | 658 paths; none missing |
| Modified tracked files | 79 |
| Expanded untracked inventory | 40 files |
| Staged changes | 0 |
| Tracked diff | 2,491 insertions; 3,542 deletions |
| Phase 2.5 inventory comparison | Matches its reported final counts |
| Protected original files | 34 checked; zero mismatches |
| Original tracked/untracked paths | None missing |

The full path inventory, status and diff summary are in `repository-baseline-2026-11-17.json` in the evidence directory below. This report adds one untracked file; it does not alter the starting 79 modified tracked files. Matching inventory counts alone would not prove source equality: protected files were also compared with the original manifest, and relevant Phase 2.5 source was inspected.

Original migrations 0001–0021, earlier reports, AGENTS.md, the original migration compatibility test and `.env.local` remain preserved. The environment file was compared privately with its archived bytes; no credential content was emitted. Pre-existing uncommitted modifications to 0016, 0018 and 0019, and originally untracked 0020/0021, were retained. Phase 2.5 source, tests, reports and migrations 0022–0024 remain present.

The original archive remains at:

`C:\Users\Neer\.codex\visualizations\2026\11\15\01a1dd9e-e37b-75d3-ba21-18aed1461b1a\nexora-phase25-baseline\complete-working-tree.zip`

Its size is 684,319,716 bytes. Its SHA-256 was independently recomputed and matches `c7432391c407cc86ac9ef39a664bba2f134f6edd8acfd9ad345c5ab843c05cf8`. This private archive contains credentials. It is a filesystem preservation artifact, **not a verified database backup**. Its original entry-by-entry verification is previous evidence; Gate A rechecked the archive hash and protected files rather than repeating all 44,278 entry checks.

## 2. Evidence and provenance

Supporting local evidence:

`C:\Users\Neer\.codex\visualizations\2026\11\15\01a1dd9e-e37b-75d3-ba21-18aed1461b1a\nexora-phase26-gate-a`

| Artifact | Evidence |
| --- | --- |
| `repository-baseline-2026-11-17.json` | Branch, HEAD, tracked/untracked paths, status, preservation comparisons |
| `staging-identity-2026-11-17.json` | Sanitized live HTTPS identity results; no key or JWT |
| `staging-catalog-2026-11-15.csv` | Original successful catalog SELECT export, preserved from Downloads |
| `staging-catalog-2026-11-15.json` | Parsed catalog, including stored migration statements and actual function definitions |
| `migration-source-comparison.json` | Local-versus-recorded statement comparison and differing statements |
| `evidence-manifest.json` | Supporting artifact sizes and SHA-256 checksums |

The catalog CSV is 420,611 bytes, SHA-256 `fbf864f05f67426588a8f8cfa02b7ccea2511487612a7aec57f139553badcb50`. The UI export operation reported a timeout, but the resulting downloaded file was found, parsed and checked. The successful SQL result and export establish catalog evidence; an export timeout alone would not.

All four Phase 2.5 reports were read: remediation, migration register, test evidence and remaining risks. Prior Phase 2/2.1/2.3/2.4 reports were recovered. The actual earlier tenant report filename is `NEXORA_PHASE_2_3_LIVE_TENANT_SECURITY_REPORT.md`. Their results remain historical claims unless independently corroborated below.

## 3. Staging environment identity

The only permitted remote origin is `https://zhkvjxttphydtzpbraak.supabase.co`. Production project `ymoavopubdtkvfrcsjal` remains prohibited.

The Product Owner privately populated `.env.staging.local`. It now contains the staging environment selector, exact staging origin and a usable public key. The original production `.env.local` is unchanged. Neither file contained a direct database connection setting at inspection. No inherited Supabase/database environment variables were found in the inspected process environment. Credentials were never printed.

Independent evidence:

1. On November 15, the authenticated Supabase dashboard showed project `nexora-staging` at the exact approved project URL, Healthy, Singapore, Free/Nano. Its displayed last migration was `fix_pos_return_overload`. The dashboard's main-branch “Production” badge describes the staging project's main branch; it does not identify the prohibited production project. No backups or branches were shown; this is UI evidence, not proof of all provider backup entitlements.
2. Refreshed HTTPS GET `/auth/v1/settings`: HTTP 200, returned `sb-project-ref: zhkvjxttphydtzpbraak`, at `2026-11-16T19:33:48.901Z` — November 17 locally.
3. Refreshed HTTPS GET `/auth/v1/.well-known/jwks.json`: HTTP 200, same returned reference, at `2026-11-16T19:33:49.163Z`. The earlier November 15 JWKS response contained one key. The refreshed response body was discarded.

Requests were pinned to the approved TLS origin, used only the locally held public key, rejected redirects and performed no mutation. The sandbox initially denied network access earlier in this audit; the exact read-only checks succeeded through approved escalation. A URL, opaque key or cached CLI link alone was not accepted as identity proof.

`node scripts/staging-next.mjs check` now passes. It validates configuration locally; it does not inspect database state. Cached CLI linkage also names staging, and cached PostgreSQL metadata is `17.11.0.018`.

Environment source inspection found:

- `dev`, `build` and `start` launch through `scripts/staging-next.mjs`, reading the separate staging file.
- `scripts/staging-environment.mjs` explicitly blanks inherited and Next dotenv database/Supabase variables, then sets the approved public configuration. Empty overrides prevent production dotenv fallback.
- Configuration validation requires the exact staging origin and rejects secret/service-role keys. It also rejects reusing the original environment's public key. Opaque publishable-key identity is established by live checks, not its prefix.
- Browser and server clients, middleware and startup instrumentation use the same guarded configuration. Client fetch restricts the destination and rejects HTTP redirects. Instrumentation validates even when the normal launcher is bypassed.
- No alternate Supabase client initialization or direct database client was found in the inspected application source. This is a source-search result, not a runtime proof of every third-party code path.
- Local seeding is disabled; no missing seed fixture was fabricated. Local PostgreSQL major version is configured as 17.

A staging public key is sufficient for public/Auth reachability, **not privileged catalog access, migrations, backups or Auth fixture administration**. No working direct SQL connection or dump/restore runtime is currently configured. The previously verified SQL editor provided the catalog read; a later Computer Use attempt stopped because it could not verify the current browser URL. No further browser interaction was attempted after that stop.

## 4. Captured database catalog

Catalog query timestamp: `2026-11-15T06:59:57.859943+00:00`. PostgreSQL: **17.11**, aarch64, `server_version_num=170011`. Database/session/current role: `postgres`.

One catalog-only SELECT captured 14 sections:

| Section | Entries |
| --- | ---: |
| Migration history, with stored statements | 21 |
| Relevant relations | 27 |
| Columns, defaults, nullability and column ACLs | 359 |
| Constraints and validation flags | 118 |
| Indexes | 93 |
| Enum labels | 49 |
| Functions, definitions, owner, SECURITY DEFINER, search path, ACL | 21 |
| Policies | 41 |
| Triggers, including internal FK triggers | 230 |
| Default privileges | 6 |
| Database roles | 31 |
| Role memberships | 25 |
| Views | 0 |
| Identity | One object |

The relevant relations cover businesses/memberships, customers, products, warehouse inventory, movements, orders/items/payments, purchases/items, suppliers, expenses, recommendations/events, decision scenarios and Autopilot/actions/events, plus supporting operational tables. Existing FK constraints, indexes and governance triggers are captured; no missing foundation column or trigger was established by the targeted source comparison.

Catalog inspection under `postgres` **does not prove authenticated JWT/RLS enforcement**. In the captured role definitions, anon/authenticated have no superuser or BYPASSRLS attribute. `postgres` and `service_role` have BYPASSRLS. `postgres` is not marked superuser in this managed installation. Role membership information must be considered alongside ACLs; privileged inspection is not a substitute for application-role requests.

No business-record compatibility counts were queried. Catalog row estimates, frequently `-1`, cannot establish that staging is empty. Dependency edges from `pg_depend`, current lock activity and complete effective schema privileges were not captured. Refresh the catalog and add those checks before any rollout.

## 5. Migration reconciliation

All local migrations 0001–0024 are present. The captured remote history contains **0001–0021**, with matching local migration names. **0022–0024 are absent.** This is dated catalog evidence; refresh immediately before an approved write.

| Versions | Status and comparison |
| --- | --- |
| 0001–0015 | Present in history; no substantive statement difference detected by text comparison |
| 0016 | Present; local executable content matches after excluding a recorded trailing comment entry |
| 0017–0018 | Present; no substantive recorded-statement difference detected |
| 0019 | Present; local-versus-recorded statements 16 and 19 differ: transition and immutability definitions |
| 0020 | Applied; `public.order_status` includes `returned` |
| 0021 | Applied; three-argument return removed; four-argument return retained |
| 0022–0024 | Local forward candidates; not in captured remote history |

The comparison uses a quote/dollar-body-aware statement splitter and comment/whitespace normalization. **It is neither a PostgreSQL parser nor semantic equivalence certification.** Actual deployed definitions were separately inspected for the critical routines. Matching migration version or stored text does not prove live catalog equality.

Actual 0019-related drift:

- Live Autopilot rejection uses valid `coalesce`; current local 0019 and its recorded historical rejection use invalid `pg_catalog.coalesce`. Apart from that line, its normalized body matches current local source. Its body differs from the recorded migration definition.
- Live Autopilot immutability body matches current local 0019 after comment/whitespace normalization, but the deployed function is SECURITY DEFINER while local 0019 specifies SECURITY INVOKER. Its body also differs from recorded historical SQL.
- Live recommendation transition still contains invalid `pg_catalog.coalesce` in dismissal/completion branches. Those branches were not executed during Gate A. Migration 0024 replaces both lifecycle routines with corrected forward definitions.

The Phase 2.5 statement about three invalid lifecycle branches is consistent with the preserved **local historical source**; it does not mean all three remain in the actual staging catalog. Do not edit/replay applied 0019 to conceal this drift.

**Both earlier returns defects are resolved in the captured catalog.** There is exactly one four-argument `process_pos_return`; no three-argument overload remains. The enum contains `returned`. Successful real returns are still unverified, and the new five-argument partial-return routine has not been installed. **Do not rerun 0020 or 0021 blindly.**

### Pending files and immutable review hashes

| Migration | SHA-256 |
| --- | --- |
| `0022_phase25_integrity_boundaries.sql` | `52ca75cee5522be22745ccfe7ebf698f28256902ced8c9413ed76f8c2878c98f` |
| `0023_phase25_atomic_operations.sql` | `10155df09f07dbc5f1aeb389d6f9850184c282648a56ffb496362c9594706ae8` |
| `0024_phase25_governed_decisions.sql` | `9fcb0d9975050bba59a086e98bdcda168aef037fe7d0269d1e2c99bc157e5214` |

Dependency graph: foundation/operational 0001–0017 → recommendation 0018 → Autopilot 0019; enum 0020 must commit before enum use; return correction 0021 → boundaries 0022 → atomic operations 0023 → coordinated governed decisions 0024. At SQL-object level, 0024 principally uses 0022 helpers and 0018/0019 schema; its declared rollout prerequisite also includes 0023. Follow the declared sequential order.

PostgreSQL enum additions are not generally forbidden inside transactions. An added value cannot be used until the addition transaction commits. 0020 is already committed in this baseline, and none of the three proposed pending files adds the `returned` value. A clean historical rehearsal must retain that commit boundary.

### Compatibility, privileges and recovery analysis

| File | Captured prerequisites and intended effect | Risks / required checks |
| --- | --- | --- |
| 0022 | Core operational/governance relations and committed enum exist. Installs permission/tenant helpers, operation receipts, return-reference/counter fields, scoped retry index, stock baselines, reconciliation view and immutable triggers; replaces selected policies/grants | Full tenant scans, aggregation, ALTER TABLE and ordinary index creation can hold substantial locks. First historical anomaly aborts; affected-row population is unknown. Existing target policy/trigger/index names, effective inherited/column grants and all relation prerequisites need a refreshed check. Baseline INSERT is a real write for **every existing product**, not only test fixtures. Run whole file in one transaction with writers paused. Preserve all old records; no automatic cleanup |
| 0023 | All four exact obsolete signatures to DROP exist: nine-argument checkout, four-argument return, three-argument receiving, seven-argument stock adjustment. Existing ten-argument checkout can be replaced | DROP uses no CASCADE; unknown dependants must abort. `pg_depend` still needs inspection. Installs canonical checkout, five-argument return, purchase-create, keyed receiving, cancellation, stock adjustment and product-save/private stock primitive. No historical record rewrite. Verify all replacements/grants before any app write; retain transaction atomicity |
| 0024 | Recommendation/Autopilot schema and old transition functions exist; 0022/0023 installation is required first | Unique proposal index aborts duplicates without merging/deleting them. Confidence nullability changes and new initial-state trigger must be rehearsed against historical rows and restore loading. Existing decisions/null confidence/object evidence must remain intact. Corrected transition definitions and proposal persistence are not runtime tested |

None of the pending files has been executed or parsed by PostgreSQL in this phase. There is no proven recovery procedure yet. Transaction rollback is the proposed pre-commit recovery; after commit, freeze writes and use a separately verified isolated restore or reviewed additive repair. Never use destructive rollback snippets, blind retries or `CASCADE` to force installation.

## 6. Existing application implementation and database mismatch

| Area | Source recovered / verified | Captured staging status |
| --- | --- | --- |
| Roles | Shared application capability policy supports owner/admin/member/viewer; unknown roles fail closed | Membership-only policies remain in many tables; 0022 not installed |
| Recommendations | Generated-only refresh payload; preserved lifecycle mapping, null confidence and object evidence; visible errors; no direct-write fallback | `refresh_recommendations` absent; old transition has invalid dismissal/completion coalesce and membership-only authorization |
| Autopilot | Generates proposals from recommendations, persists via RPC, uses persisted IDs; approval/simulation permission checks; fail-closed errors and labelled assumptions | `propose_autopilot_actions` absent; existing transition is membership-only. Local dedupe/audit claims still need real tests |
| Checkout | Authoritative calculation delegated to new RPC; request UUID, workspace checks, receipt handling | Old nine- and ten-argument overloads remain. **Current app passes `p_subtotal=0`, `p_tax=0`, `p_total=0`; deployed checkout trusts them. Running it now can create zero-valued order/payment headers despite nonzero item values** |
| Returns | Keyed five-argument partial/full request; remaining-quantity UI; retained form retry key | Only four-argument whole-return routine exists; new request contract cannot be assumed to work |
| Purchases | Atomic create, keyed receiving, cancellation; correct quantity/total column mapping | Create/cancel RPCs absent; old receiving signature remains |
| Products/stock | Master-data save separated from opening/manual stock; ledger-producing RPC requests | Product-save helper absent; old stock adjustment and direct table writes remain |
| Expenses | Finite/nonnegative app validation; caller UUID and exact same-tenant payload comparison on creation retry | Routine DML remains; no database amount/tax CHECK constraints or immutable expense journal |
| Tenant references | Explicit app scope and pending general database reference guards | Original single-column references do not all enforce same-business relationships |
| CSP/environment | Production-mode source excludes unsafe-eval; narrow staging connections and guarded clients | Actual application HTTP response/build/browser delivery not tested; unsafe-inline remains |

The application and database must be brought to the same reviewed version before workflow testing. A successful staging-key check does not make this application/schema combination safe to use.

## 7. Security and integrity findings

Severity here is an engineering assessment from source/catalog evidence. No unauthorized mutation or exploit was executed.

| ID | Severity / finding | Evidence and required action |
| --- | --- | --- |
| A-01 | High — incompatible checkout financial contract | App `src/app/pos/actions.ts:48–51` sends zero aggregate values; old deployed checkout consumes them. Prevent checkout until approved 0023 installation and verified totals |
| A-02 | High — live role policy too permissive | Viewer/member membership permits routine writes/product edits and membership-only governance. 0022/0024 are intended corrections; prove every role with JWT requests |
| A-03 | High — owner-only transfer not enforced, including after proposed migrations | `business_users` has `admins can manage memberships` FOR ALL, using/checking `is_business_admin`, plus broad DML grants. Admins can assign themselves owner or change owner memberships. No captured membership guard or pending 0022–0024 restriction prevents it. A narrow forward correction and separate SQL approval are required |
| A-04 | High — financial/stock direct mutation surface | Captured financial/stock table DML grants and incomplete tenant references bypass intended atomic boundaries. 0022/0023 intend revocations and tenant enforcement; verify effective table/column/inherited grants |
| A-05 | High — recommendation transition runtime defect | Captured dismissal/completion branches use `pg_catalog.coalesce`. 0024 corrects them; successful real lifecycle/audit execution remains required |
| A-06 | Medium — audit and future-object privileges | Captured event tables grant authenticated `SELECT, TRUNCATE, TRIGGER, REFERENCES, MAINTAIN` despite row append-only triggers. 0022 revokes their grants and restores SELECT. Default privileges still broadly expose future tables/sequences/functions to anon/authenticated; 0022–0024 do not normalize defaults. Inspect owner/role inheritance and review a forward default-privilege correction. RLS does not constrain TRUNCATE |
| A-07 | Medium — return EXECUTE documentation mismatch | 0021 comment says authenticated-only; explicit anon EXECUTE still exists on the surviving invoker return. RLS may still deny unauthenticated mutation; no anonymous exploit is claimed. 0023 replaces the routine with explicit ACLs |
| A-08 | Medium — expense validation is application-only | Captured expenses constraints have no numeric amount/tax checks; 0022 retains authorized routine DML. Direct clients can submit values rejected by the app, including negative amounts and PostgreSQL numeric NaN inputs. No successful input test was run. Database validation and expense audit expectations need a narrow reviewed correction/decision |
| A-09 | High verification blocker — concurrency, rollback, history and recovery unproved | No real financial/RLS/concurrency/restore acceptance test has run. Source contracts are insufficient |
| A-10 | Medium — retry lifetime/workspace resolution | Mounted forms retain retry intent only until reload/navigation. General workspace resolution selects first membership with limit(1); explicit browser workspace behavior remains unverified |
| A-11 | Medium — deletion, warehouse and projection semantics | Immutable trails can block cascades/SET NULL; product stock becomes authoritative while old warehouse balances remain observations. Autopilot assumptions are labelled projections, not independently authoritative finance. Rehearse and document supported behavior |
| A-12 | Unverified — dependencies and delivered CSP | Current advisory information absent. ExcelJS 4.4.0 parses user uploads in the browser; reachability cannot be dismissed as server-only. CSP retains unsafe-inline. Build/browser/header verification remains outstanding |

A-03 survives the current three-migration proposal and prevents satisfying owner-only ownership-transfer acceptance. A-08 is a separate database integrity gap; Phase 2.5 already acknowledges incomplete expense journaling. Existing reports must not be amended to hide either issue. No additional migration is created or authorized in Gate A.

## 8. Historical-data compatibility preflight still required

Before migration writes, use approved staging-only read access to obtain counts and securely retained offending IDs for:

- Cross-tenant/orphan references in orders/items, purchases/items, inventory/movements, expenses, projects, invoices/payments, scenarios/actions and dataset lineage.
- Duplicate order retry keys, duplicate `(business_id,recommendation_id,action_type)` proposal identities and repeated product lines within historical purchases.
- Null/negative/NaN/out-of-range stock, price, cost, tax and quantities; line/header disagreement; receiving totals inconsistent with ordered quantities.
- Existing orders/returns that cannot be safely refunded, legacy returned states and missing historical relationships.
- Recommendation nullable confidence, object evidence, original statuses/categories and blank/unusual titles permitted by the original schema.

Use representative **synthetic historical fixtures** based on original 0001 and the earlier audit findings in isolated local databases. These are not production data. Exercise clean-chain and historical upgrades separately. Preserve before/after values, IDs, event records, null confidence, object-shaped evidence, inventory observations and repeated purchase lines. If a migration rejects a fixture, record the exact fixture and required decision; do not delete or rewrite it silently.

0022 captures a cutover baseline and legacy movement sum; it does not reconcile all historical inventory gaps. Null stock/cost and repeated purchase lines can remain intentionally ineligible after installation. Quantify affected records before deciding the rollout is acceptable.

## 9. Independently rerun local checks and missing tooling

| Verification | Result |
| --- | --- |
| `npm.cmd test -- --reporter=dot`, November 17 | 987 passed across 61 files; exit 0; 10.67 seconds |
| `tsc.cmd --noEmit --incremental false`, November 17 | Exit 0; no diagnostics |
| `npm.cmd run lint`, November 17 | Exit 0; zero errors, 17 existing bundled-skill warnings |
| `git -c core.safecrlf=false diff --check` | Exit 0; no whitespace findings |
| Staging launcher check | Exit 0; populated staging configuration accepted |
| Real authenticated database tests | 0 |
| Migration/concurrency/rollback/history execution | 0 |
| Verified database restores | 0 |
| Application browser/build/delivered headers | Not executed |
| Current dependency advisory audit | UNVERIFIED |

Tests use mocks, jsdom and source assertions. They independently reproduce Phase 2.5's local results, **not database correctness**. No dependency changes were made. Relevant installed versions include Next 16.4.5, React 19.2.8, Vitest 4.1.11, Vite 8.2.2, esbuild 0.28.2, Supabase JS 2.112.4, SSR 0.12.5 and ExcelJS 4.4.0. These are installed-version observations, not patched/advisory conclusions.

Supabase CLI, psql, pg_dump, pg_restore, Docker and CodeRabbit were not resolved on the inspected PATH; local PostgreSQL client/PGlite packages were absent. Prior npm/PGlite attempts were rejected before execution by internal automatic-approval infrastructure errors. The user has authorized retrying npm access, but no current advisory or PGlite success is claimed here. Database tooling, secure staging SQL/dump access and a local isolated restore runtime remain necessary.

Skills consulted in this audit: `C:\Users\Neer\.agents\skills\code-review\SKILL.md` and its authentication reference, and the installed computer-use skill/guidance for the prior read-only dashboard/catalog inspection. No CodeRabbit cloud review or Playwright application test ran. No frontend/application code was written during Gate A.

## 10. Exact proposed Gate B scope — approval required

**Remote target: staging project `zhkvjxttphydtzpbraak` only.** No other remote project or disposable branch with a different project reference is implicitly permitted. The preferred disposable remote target would require separately naming and approving its reference. Under the present restriction, use isolated local PostgreSQL 17 rehearsal/restore databases and bounded, non-destructive live staging fixtures. If that recovery environment cannot be established, do not migrate the existing staging environment.

Approval requested for the following conditional sequence, not immediate blind migration:

1. Privately establish staging SQL/dump access and local PostgreSQL 17 tools. Keep credentials out of chat, arguments, reports and environment files used by the app. Preserve `.env.local` and repository dependencies. Refresh HTTPS/provider/SQL identity, migration history/catalog, `pg_depend`, effective privileges and the data preflight above. Unexpected state or offending historical rows stops rollout and requires a reviewed decision.
2. Create staging schema, data and supported roles/grants backup artifacts using the verified connection; record sizes/checksums. Restore into a separate local isolated database and verify migration history, schema, business rows, relations, audits and representative application queries. Auth identities, managed Auth behavior, Storage metadata/objects and provider backups/PITR must each be accounted for. A schema-only dump, roles dump or local database restore alone is not a complete Supabase-service backup. Do not disable governance triggers or weaken security. If historical restore loading fails, resolve it before staging writes.
3. In separate isolated local rehearsal databases, exercise clean 0001–0024 and representative historical upgrades, with the 0020 commit boundary. No staging reset or destruction. Measure locks/timing and prove rollback. These local targets must be loopback/local, with no other remote connection strings.
4. With staging writers paused and all preconditions satisfied, apply **only the hash-pinned 0022, 0023 and 0024 files above**, sequentially, each as one transaction. Before/after each file, verify target, file hash, catalog, effective grants/policies, data preservation and migration-history recording. Reload PostgREST schema cache only for approved staging if required. Stop on unexpected behavior; inspect partial state before any retry. Do not rerun 0001–0021 or use migration-repair commands to conceal drift.
5. Create the bounded fixtures below only in a new manifest-owned namespace such as `phase26_<run-id>_a/b`, with newly generated UUIDs and confirmed ownership. Keep a complete fixture-ID/operation manifest. No existing business is reused, and no outbound email/SMS/invites are sent. Administrative SQL/Auth access may provision fixtures and inspect results; **all role/RLS assertions use real user JWTs via PostgREST**.
6. Execute the exact workflow/role/concurrency tests below, capture sanitized HTTP status/SQLSTATE and resulting rows. Run the guarded production-mode build locally, start its HTTP server, verify actual response headers and browser workflows against this approved staging dataset. No deployment is included.
7. Read-only npm advisory retrieval remains permitted through the approved route; do not change dependency versions without a documented targeted remediation. Produce the remaining Phase 2.6 evidence/runbooks after their respective operations, with CONDITIONAL/INCOMPLETE verdicts for anything unverified.

### Fixture and mutation budget

Initial planned namespace:

| Record | Initial scope |
| --- | ---: |
| Independent tenants | 2 |
| Auth test identities | 8: owner/admin/member/viewer per tenant |
| Memberships | 8 |
| Products with controlled opening stock | 16 total, including scarce-stock and rounding cases |
| Customers / suppliers | 4 / 4 total |
| Purchases / purchase items | 8 / 16, created via canonical RPC |
| Seed orders / order items / payments | 12 / 24 / 12, via canonical checkout |
| Expenses | 12 |
| Recommendations / saved scenarios / proposals | 12 / 4 / 8 |

Retry/concurrency/workflow tests may create additional records, bounded to **100 successful checkout/return operations, 40 purchase-create/receive/cancel operations, 40 product-save/stock-adjustment operations, 40 routine customer/supplier/expense mutations and 80 recommendation/Autopilot/scenario operations**, including initial setup operations. Limit total fixture-generated public rows to 5,000, including movements, events, receipts and notifications. Stop and request expanded approval if the budget is insufficient. Failed attempts and replays are expected to create zero extra financial/movement rows and will be verified.

**Migration scope is wider than fixtures:** 0022 changes grants/policies across public application tables, scans existing records and inserts one baseline per existing product; 0023 changes operational functions globally; 0024 changes Autopilot confidence/index and governance routines globally. No historical row deletion or business-wide cleanup is proposed. Global DDL duration and baseline row count cannot be estimated credibly until preflight counts are available.

### Exact acceptance operations

- **All eight tenant/role identities:** same-tenant reads; owner/admin/member checkout, returns, customer/supplier/purchase/receiving/expense writes; viewer denial. Product master/stock adjustment/recommendation governance/Autopilot approval/settings allowed only owner/admin. Ownership transfer allowed owner only. Verify unknown-role fail-closed behavior without changing the role enum. Both directions of cross-tenant read/mutation/reference denial, plus direct protected table/column/helper access denial. A-03 is expected to fail until separately corrected; do not label the matrix passed.
- **Recommendations:** initial pending insert, acceptance, in-progress/completion, dismissal/reopen, invalid/duplicate transitions, refresh/dedupe preserving lifecycle/null confidence/object evidence; actor/event creation, direct terminal insert/mutation and cross-tenant rejection.
- **Autopilot:** generation/persistence/dedupe, pending initial state, approval/rejection/simulation/reopen, invalid transitions, retry and tenant/actor/audit integrity. No external business execution.
- **Checkout:** catalog/custom-line totals, valid/invalid quantity/price/tax/discount, customer/product tenant references, insufficient stock, same-key replay/changed payload, concurrent scarce-stock requests, lost-response retry and transaction rollback.
- **Returns:** partial/full, duplicate/excess/ineligible/cross-tenant, simultaneous partial returns, fractional and cent-rounded/zero-value refunds, failure/retry. Verify original status/counters, refund header/items/payment, stock and movement together.
- **Purchases:** valid/invalid tenant references and quantities, atomic create, receiving/duplicate/excess/concurrent cases, cancellation/actor history and repeated historical product lines.
- **Inventory:** opening/manual/sale/return/receiving movements, negative-stock prevention, concurrent changes and retry. Compare product balances with immutable baseline plus version-25 movements; preserve unexplained legacy discrepancies.
- **Rollback/failure:** genuinely overlapping independent requests with a synchronized start. Use multi-item fixture failures after an earlier database mutation where the actual RPC permits it; verify zero partial rows and successful same-key retry. Fault-injection helpers or destructive restore/reset operations are confined to isolated local rehearsal databases. No live staging trigger disabling or test-failure DDL is approved.
- **Browser/HTTP/build:** real authentication/workspace selection and all requested POS/purchase/inventory/expense/recommendation/Autopilot/viewer/error workflows; console/network/redirect/duplicate-submission checks; production-mode local HTTP headers and totals/stock. A source CSP inspection does not satisfy header delivery.

After a committed migration failure or unexpected result, pause all test/application writes, retain evidence and diagnose. Pre-commit failures roll back the whole file. Restore recovery must already have succeeded in isolation; replacing/resetting existing live staging or moving to another remote target requires separate approval. Historical anomalies, changed migration hashes, new corrective SQL or additional target references likewise require a revised reviewed proposal and explicit approval.

**No new correction migration is included in this approval request.** Narrow forward fixes for ownership transfer, expense validation or default privileges must first be prepared under subsequently authorized correction work, reviewed with hashes and approved separately before remote execution. Passing existing migrations would not close those findings.

## 11. Gate decision

Repository handover and protected work are recovered. Staging is reachable and independently identifies the permitted project. The dated catalog corrects the earlier uncertainty about 0020/0021 and exposes both schema drift and the current application/database mismatch. Local verification reproduces 987 passing tests, but no real database, authenticated security, financial concurrency, restore, browser/build/header or current dependency certification has passed.

**Gate A: CONDITIONAL; Gate B awaits explicit Product Owner approval of section 10 and secure tooling/access prerequisites. Phase 2.6: INCOMPLETE. Production readiness is not certified.** Only this Gate A deliverable is produced now; later deliverables will not be populated with fabricated execution evidence.

**HANDOVER VERIFIED WITH LIMITATIONS**
