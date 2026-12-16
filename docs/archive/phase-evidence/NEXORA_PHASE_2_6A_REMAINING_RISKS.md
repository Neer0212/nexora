# Nexora Phase 2.6A — remaining risks

Date: 2026-11-17, Asia/Calcutta. Product Owner: Neer.

This certification covers isolated **local PostgreSQL 17.12**, Node v24.22.1, Next.js 16.4.5 and the existing working tree. **No staging SQL, staging RPC, remote fixture/Auth creation, production access, commit, push, merge or deployment occurred in Phase 2.6A.** The npm registry was used only for approved advisory reads. Local unauthenticated HTTP requests were limited to loopback.

**Local certification COMPLETE with the Product Owner-accepted historical exception. Production readiness remains INCOMPLETE; no staging write is approved by this report.**

| Risk | Status / evidence | Required next step |
| --- | --- | --- |
| Remote schema and drift | NOT TESTED during 2.6A. Gate A captured 0001–0021 and divergent 0019 definitions; its catalog is dated. | Separate read-only target/catalog refresh, compare content to corrected local definitions and all migration hashes. |
| Staging migrations 0022–0028 | Local only, no new remote approval. | Review revised seven-file plan and revised 0024 hash; no reuse of prior three-file Gate B approval. |
| Real JWT/RLS/Auth/browser workflows | NOT TESTED; local SET ROLE is actual PostgreSQL RLS but not managed authentication. | Separate approved two-tenant/four-role PostgREST and browser matrix, all flows and retry/error states. |
| Backup/restore | NOT TESTED; original ZIP is filesystem preservation, not database restoration. | Verify staging-only full backup/restoration to isolated target before any approved write; include Auth/Storage limitations. |
| Dependency advisories | VERIFIED: 5 high/15 moderate full graph; 2 high/2 moderate runtime graph. Exploitability is not automatically established. | Separately test compatible remediations; reassess vendor ExcelJS bundle and dev-service exposure; explicit risk acceptance if unresolved. |
| Historical recommendation timestamp | ACCEPTED exception by Product Owner; before/after retained. | Retain snapshots; no original migration edit. |
| Real blank titles / invalid owners/expenses/references | Synthetic guards verified; real prevalence UNKNOWN. | Halt and identify affected IDs; explicit data decisions without deletion or arbitrary rewrites. |
| Historical duplicate purchase lines/null stock/cost/unlinked returns | Preserved and intentionally ineligible in local tests. | Inventory actual affected records and agree audited eligibility/repair policy before rollout. |
| Scale/locks | Tiny-fixture durations include Docker overhead; no large-load benchmark. | Measure representative staging table sizes/lock waits with a maintenance plan and verified recovery. |
| Expense conflict and accounting | Immutable journal added; ordinary DML can still overwrite stale concurrent edits. Not double-entry accounting. | Define edit conflict/idempotent-delete requirements before broader accounting certification. |
| Form reload/recreated intent | Mounted request keys do not guarantee recovery after reload/new intent. | Browser lost-response/reload tests and persisted pending-intent design remain separately scoped. |
| CSP and TLS | Local HTTP delivers headers; unsafe-inline remains; no deployed TLS behavior/browser execution certification. | Separate browser/CSP/TLS review; nonce architecture requires tested rendering/cache decisions. |
| Audit retention/offboarding | Immutable events and RESTRICT FKs can block business/product/user deletion. | Agree archival/offboarding policy; never weaken audit protections for deletion. |
| Independent CodeRabbit review | CLI unavailable on inspected PATH; no auth or cloud review ran. | Use trusted installed CLI through the documented skill workflow when available. |
| Production environment | Staging-only guards intentionally reject production. | A separate authorized release/configuration/security review is mandatory; this task authorizes no production connection. |

No unresolved risk is erased by passing local mocks or PostgreSQL tests. The locally complete verdict covers only Phase 2.6A's stated local acceptance criteria, not Phase 2.6's remote/restore/browser release gates.
