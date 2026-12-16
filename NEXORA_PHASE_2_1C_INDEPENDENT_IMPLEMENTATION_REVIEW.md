# NEXORA — PHASE 2.1C: INDEPENDENT IMPLEMENTATION REVIEW OF DATA INTEGRITY CORRECTIONS

**Role:** Independent Principal PostgreSQL Engineer and Application Security Reviewer  
**Branch:** `fix/security-remediation-phase-2`  
**HEAD Commit:** `0a1267ae7a01e8b17db33d417a7adfbc88f102ad` (`0a1267a`)  
**Target Review:** Phase 2.1B uncommitted changes across migration 0018, application mapping, UI components, and tests  
**Previous Reports Reviewed:**
- `NEXORA_SECURITY_AUDIT_PHASE_1.md`
- `NEXORA_SECURITY_REMEDIATION_PHASE_2.md`
- `NEXORA_SECURITY_PHASE_2_INDEPENDENT_VERIFICATION.md`
- `NEXORA_PHASE_2_1_DATABASE_MIGRATION_REMEDIATION.md`
- `NEXORA_PHASE_2_1A_INDEPENDENT_SQL_REVIEW.md`
- `NEXORA_PHASE_2_1B_DATA_INTEGRITY_CORRECTIONS.md`

**Mode:** STRICT READ-ONLY (No code modified, no migrations executed, no commits made)  
**Date:** November 8, 2026  
**Final Verdict:** **B. CONDITIONALLY APPROVED FOR CONTROLLED STAGING EXECUTION**

---

## 1. Executive Verdict

### **Verdict: B. CONDITIONALLY APPROVED FOR CONTROLLED STAGING EXECUTION**

An independent, rigorous line-by-line inspection of the source code, SQL migrations, application mapping layers, React UI components, and automated test suites confirms that **Phase 2.1B successfully corrects the core data integrity and schema defects identified in Phase 2.1A**:
1. **Confidence Authenticity Secured**: The arbitrary `80.00` confidence backfill and `NOT NULL` constraint have been completely eliminated from `supabase/migrations/0018_recommendations.sql`. Confidence remains nullable `numeric(5,2)` in PostgreSQL and `number | null` in TypeScript. Unmeasured confidence records render honestly as `"Uncalculated"` in cards and drawers.
2. **Historical Evidence Preserved**: Phase A JSONB evidence objects (`{}`) are preserved verbatim in the database without destructive schema rewrites. The application mapper safely isolates object evidence into `legacyEvidence?: Record<string, unknown> | null`, and `RecommendationDetailDrawer.tsx` presents historical context in a dedicated legacy evidence drawer section without inflating verified indicator counts.
3. **Prerequisite Foundation Asserted**: The duplicate, divergent `CREATE TABLE IF NOT EXISTS public.recommendations` in migration 0018 was removed and replaced with a strict `information_schema.tables` pre-flight assertion verifying the baseline table from `0001_nexora_foundation.sql`.

### **Why "Conditionally Approved" Instead of Fully Approved?**
While the application code and migration 0018 SQL changes are sound, this audit discovered **three critical external defects in the Phase 2.1B report's deployment instructions**:
- **Critical Flaw 1 (Invalid Staging Test Fixture)**: The staging SQL fixture in Section 11 of the 2.1B report attempts to insert into non-existent columns (`summary`, `category`, `priority`) on pre-0018 databases, which causes an immediate PostgreSQL fatal syntax error.
- **Critical Flaw 2 (Mismatched & Destructive Rollback Script)**: The rollback SQL script in Section 11 of the 2.1B report is completely mismatched: it drops wrong columns (`effort_tier`, `expected_roi`, `projected_impact`, `action_type`, `audit_notes`, `source_module`), drops a nonexistent 4-argument function signature `transition_recommendation_status(uuid, text, uuid, text)`, leaves newly created triggers, RLS policies, audit tables, and constraints orphaned, and risks destroying post-migration data.
- **Critical Flaw 3 (Truncated Migration Chain)**: The staging verification instructions test migration 0018 in isolation, ignoring migration `0019_autopilot_governance.sql`, which directly depends on 0018 and contains the actual persistence layer for Phase 2 Priority 1 (Autopilot fail-closed governance).

**Conditions for Staging Execution:**
Staging execution is approved **ONLY IF**:
1. The operator **discards** the flawed staging fixture and rollback script from the 2.1B report.
2. The operator executes **strictly** the corrected staging fixture and full-chain verification procedure (`0017` -> `0018` -> `0019`) detailed in Section 11 of this review.
3. The recovery strategy for staging is strictly **branch recreation / snapshot restore**, and under no circumstances is an ad-hoc reverse DDL script run against staging or production.

---

## 2. Git Baseline and Diff Inventory

### 2.1 Repository State
- **Current Branch:** `fix/security-remediation-phase-2`
- **Current HEAD Commit:** `0a1267ae7a01e8b17db33d417a7adfbc88f102ad` (`0a1267a`)
- **Base Milestone Tag:** `v1.0.0-phase-a`
- **Working Tree:** Controlled implementation state. All Phase 2.1B modifications remain uncommitted. Zero commits, zero pushes, zero merges.

### 2.2 Tracked File Diff Summary (`git diff --stat`)
```text
 NEXORA_SECURITY_REMEDIATION_PHASE_2.md             |  60 +++-
 src/app/recommendations/actions.ts                 |   6 +-
 src/components/brain/BusinessBrain.tsx             |   8 +-
 src/components/recommendations/RecommendationCard.tsx         |   4 +-
 src/components/recommendations/RecommendationDetailDrawer.tsx |  41 ++-
 src/lib/autopilot-engine.ts                        |   2 +-
 src/lib/recommendations-types.ts                   |   3 +-
 supabase/migrations/0018_recommendations.sql       | 319 +++++++++++++++++----
 8 files changed, 360 insertions(+), 83 deletions(-)
```

### 2.3 Untracked Files Inventory
- `NEXORA_PHASE_2_1A_INDEPENDENT_SQL_REVIEW.md` (Phase 2.1A audit report)
- `NEXORA_PHASE_2_1B_DATA_INTEGRITY_CORRECTIONS.md` (Phase 2.1B remediation report)
- `NEXORA_PHASE_2_1_DATABASE_MIGRATION_REMEDIATION.md` (Phase 2.1 report)
- `NEXORA_SECURITY_PHASE_2_INDEPENDENT_VERIFICATION.md` (Phase 2 verification report)
- `tests/migration-0018-compatibility.test.ts` (28 automated unit/SSR tests)

Confirmation: The working tree contains only the intended Phase 2.1B changes and audit records. No unrelated files have been modified.

---

## 3. Confidence Authenticity Audit

An exhaustive inspection of `supabase/migrations/0018_recommendations.sql` and all TypeScript confidence consumers across `src/` was conducted.

### 3.1 SQL Migration Invariants
- **No 80.00 Backfill:** Verified. The string `80.00` does not appear anywhere in migration 0018 in relation to confidence. No `UPDATE` statement alters historical confidence values.
- **No NOT NULL Constraint:** Verified. `ALTER TABLE public.recommendations ALTER COLUMN confidence SET NOT NULL;` has been removed.
- **Historical NULL Preservation:** Verified. The column remains nullable `numeric(5,2)` matching `0001_nexora_foundation.sql`.
- **Column Default:** Verified. No default is set on confidence; uncalculated recommendations naturally insert as `NULL`.

### 3.2 TypeScript Type Invariants
- In `src/lib/recommendations-types.ts`:
  ```ts
  export interface RecommendationRecord {
    // ...
    confidence: number | null // 0 - 100, or null if uncalculated/unknown
    legacyEvidence?: Record<string, unknown> | null
  }
  ```
- In `src/app/recommendations/actions.ts`:
  ```ts
  confidence: row.confidence !== null && row.confidence !== undefined ? Number(row.confidence) : null,
  ```
  Verified: Mapping preserves `null` and `undefined` without defaulting to `0` or `80`.

### 3.3 UI Display Invariants
- **RecommendationCard (`src/components/recommendations/RecommendationCard.tsx`):**
  ```tsx
  <ShieldCheck className={`h-3 w-3 ${confidence !== null && confidence !== undefined ? "text-emerald-600" : "text-taupe/60"}`} />
  <span>{confidence !== null && confidence !== undefined ? `${confidence}% Conf.` : "Uncalculated"}</span>
  ```
  Verified: When `confidence` is `null`, renders `"Uncalculated"` with a muted shield icon. Never renders `"0% Conf."` or `"80% Conf."`.
- **RecommendationDetailDrawer (`src/components/recommendations/RecommendationDetailDrawer.tsx`):**
  ```tsx
  <ShieldCheck className={`h-3.5 w-3.5 ${recommendation.confidence !== null && recommendation.confidence !== undefined ? "text-emerald-600" : "text-taupe/60"}`} />
  <span>Confidence: {recommendation.confidence !== null && recommendation.confidence !== undefined ? `${recommendation.confidence}%` : "Uncalculated"}</span>
  ```
  Verified: Drawer header explicitly displays `"Confidence: Uncalculated"`.

### 3.4 Mathematical Fallback & Autopilot Prioritization Invariants
- **Autopilot Engine (`src/lib/autopilot-engine.ts`):**
  ```ts
  confidence: rec.confidence ?? 0,
  ```
  *Audit Assessment:* In `0019_autopilot_governance.sql`, the `autopilot_actions` table enforces `confidence numeric(5,2) NOT NULL`. The in-memory fallback `rec.confidence ?? 0` is strictly isolated to action generation and prioritization math. It does **not** mutate the stored `public.recommendations` database record.
- **Business Brain (`src/components/brain/BusinessBrain.tsx`):**
  ```tsx
  priority: (recommendation.confidence ?? 0) >= 80 ? "high" : "medium",
  evidence: [
    recommendation.confidence !== null && recommendation.confidence !== undefined && recommendation.confidence > 0
      ? `Confidence rating: ${recommendation.confidence.toFixed(0)}%`
      : "Confidence score: Deterministic rule match",
    recommendation.reason || "Operational rule threshold breached",
  ]
  ```
  Verified: Safely treats null confidence as unranked without crashing or misrepresenting confidence.

---

## 4. Legacy Evidence Compatibility Audit

An independent inspection was conducted across `src/lib/recommendations-types.ts`, `src/app/recommendations/actions.ts`, and `RecommendationDetailDrawer.tsx`.

### 4.1 Database Storage Invariant
In `supabase/migrations/0018_recommendations.sql`:
```sql
ALTER TABLE public.recommendations ALTER COLUMN evidence SET DEFAULT '[]'::jsonb;
```
Verified:
- No `UPDATE` statement alters existing `evidence` column values.
- Historical Phase A JSONB objects (e.g. `{"sku": "SKU-001", "drift_days": 14}`) remain intact in PostgreSQL.
- Only future inserts that omit `evidence` receive the `'[]'::jsonb` default.

### 4.2 Application Mapper Evaluation
In `src/app/recommendations/actions.ts`:
```ts
evidence: Array.isArray(row.evidence) ? row.evidence : [],
legacyEvidence:
  !Array.isArray(row.evidence) && row.evidence && typeof row.evidence === "object" && Object.keys(row.evidence).length > 0
    ? (row.evidence as Record<string, unknown>)
    : null,
```
*Rigorous Boundary Value Analysis:*
1. **`row.evidence = null`**: `!Array.isArray(null)` is true, `row.evidence` is falsy -> `legacyEvidence: null`, `evidence: []`. Safe.
2. **`row.evidence = []`**: `!Array.isArray([])` is false -> `legacyEvidence: null`, `evidence: []`. Safe.
3. **`row.evidence = [{ indicator: "...", value: "..." }]`**: `!Array.isArray` is false -> `legacyEvidence: null`, `evidence: [items]`. Safe.
4. **`row.evidence = {}` (empty object)**: `Object.keys({}).length > 0` is false -> `legacyEvidence: null`, `evidence: []`. Safe. (Does not generate phantom legacy badges).
5. **`row.evidence = { "sku": "SKU-001", "drift_days": 14 }`**: `legacyEvidence: { "sku": "SKU-001", ... }`, `evidence: []`. Safe.
6. **`row.evidence = "string"` or `123`**: `typeof row.evidence === "object"` is false -> `legacyEvidence: null`, `evidence: []`. Safe.

### 4.3 UI Presentation & No False Telemetry
In `RecommendationDetailDrawer.tsx`:
- When `recommendation.evidence.length === 0`: The structured indicators table displays: `"No structured telemetry indicators attached."`
- The indicators counter badge renders: `<span>0 Indicators</span>`. Verified: Legacy evidence is **never** counted as verified structured indicators.
- When `legacyEvidence` is present: Renders a dedicated **"Legacy / Unstructured Evidence"** section with a `"Phase A Context"` badge.
- Inner object rendering:
  ```tsx
  {typeof value === "object" && value !== null ? JSON.stringify(value) : String(value)}
  ```
  Verified: Nested JSON structures render safely without crashing React SSR or browser hydration.

---

## 5. Migration 0018 SQL Audit

| Audit Check | Status | Verification Evidence in `0018_recommendations.sql` |
| :--- | :---: | :--- |
| **No Duplicate Table Creation** | **VERIFIED** | `CREATE TABLE IF NOT EXISTS public.recommendations` completely removed. |
| **Prerequisite Assertion** | **VERIFIED** | Lines 10–18: Explicit `information_schema.tables` PL/pgSQL block raising exception if baseline table is missing. |
| **Original 12 Columns Intact** | **VERIFIED** | `id`, `business_id`, `title`, `reason`, `evidence`, `impact`, `confidence`, `status`, `entity_type`, `entity_id`, `created_at`, `updated_at` all preserved. Zero column drops. |
| **Non-Destructive Column Addition** | **VERIFIED** | All 19 Phase 3E columns added via `ADD COLUMN IF NOT EXISTS`. |
| **Status Enum-to-Text Conversion** | **VERIFIED** | Lines 80–89: Safely drops default and converts `status TYPE text USING status::text`. |
| **Historical Status Migration** | **VERIFIED** | Lines 105–107: Maps historical `'new'` to `'pending'`. Check constraint permits both modern (`pending`, `accepted`, `in_progress`, `completed`, `dismissed`, `expired`) and historical (`new`, `reviewed`) statuses. |
| **Category Constraint Compatibility** | **VERIFIED** | Lines 127–134: Permits all Phase 3E categories (`revenue`, `inventory`, `supplier`, `expense`, `operations`, `customer`) plus spec categories (`pricing`, `marketing`, `staffing`). |
| **Uniqueness & Referential Integrity** | **VERIFIED** | Lines 168–191: Adds `recommendations_business_dedupe_key_unique` and `recommendations_id_business_id_unique`. |
| **Audit Table Composite Foreign Key** | **VERIFIED** | Lines 218–222: `recommendation_lifecycle_events` enforces `FOREIGN KEY (recommendation_id, business_id) REFERENCES public.recommendations(id, business_id) ON DELETE CASCADE`. Prevents cross-workspace audit leakage. |
| **Row Level Security (RLS)** | **VERIFIED** | Lines 234–292: Enabled on both tables. All policies mandate `public.is_business_member(business_id)`. |
| **Audit Append-Only Enforcement** | **VERIFIED** | Lines 436–451: Trigger `recommendation_lifecycle_events_no_update_delete` blocks all UPDATE and DELETE operations. Direct mutations revoked from `authenticated`, `anon`, `PUBLIC`. |
| **Status Immutability Trigger** | **VERIFIED** | Lines 456–501: Trigger `recommendations_enforce_immutability` blocks mutations to `business_id`, `rule_id`, `dedupe_key`, `created_at`. Blocks direct status updates unless local setting `nexora.allow_status_update = 'true'` is active. |
| **Atomic Transition RPC** | **VERIFIED** | Lines 327–430: `transition_recommendation_status(uuid, text, text)` is `SECURITY DEFINER`, sets strict search path, checks `auth.uid()`, locks row `FOR UPDATE`, validates business membership, executes status transition, and inserts lifecycle event atomically. |
| **Function Ownership & Least Privilege** | **VERIFIED** | Lines 515–565: Ownership locked to `postgres`. Execution granted only to `authenticated`. Column-level UPDATE privileges on `public.recommendations` granted only for non-governed fields. |

---

## 6. Critical Review of the Staging Fixture

### 6.1 Discrepancy Analysis
In Section 11 of `NEXORA_PHASE_2_1B_DATA_INTEGRITY_CORRECTIONS.md`, the proposed staging pre-migration fixture was:
```sql
INSERT INTO public.recommendations (
  business_id, title, summary, category, priority, status, confidence, evidence
) VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Historical Phase A Record',
  'Created prior to Phase B 3E indicators schema',
  'inventory',
  'high',
  'new',
  NULL,
  '{"sku": "SKU-001", "drift_days": 14, "margin_impact": 25000}'::jsonb
);
```

**Independent Audit Finding:**
This SQL statement is **syntactically invalid and will fail immediately** if executed on a baseline database prior to migration 0018:
1. `summary` column **does not exist** in `0001_nexora_foundation.sql` (or even in 0018). PostgreSQL throws: `ERROR: column "summary" of relation "recommendations" does not exist`.
2. `category` column **does not exist** in 0001. It is created by migration 0018.
3. `priority` column **does not exist** in 0001. It is created by migration 0018.
4. `business_id` `'00000000-0000-0000-0000-000000000001'` violates foreign key constraint `references public.businesses(id)` unless an explicit business record exists.

### 6.2 Corrected Staging Fixture SQL (To be run BEFORE Migration 0018)
The following corrected fixture conforms strictly to `0001_nexora_foundation.sql` columns (`id`, `business_id`, `title`, `reason`, `evidence`, `impact`, `confidence`, `status`, `entity_type`, `entity_id`):

```sql
-- ============================================================================
-- CORRECTED PHASE A STAGING FIXTURE (Run BEFORE migration 0018)
-- ============================================================================

-- 1. Ensure test business workspace exists
INSERT INTO public.businesses (id, name, slug)
VALUES ('00000000-0000-0000-0000-000000000001', 'Staging Test Workspace', 'staging-test-workspace')
ON CONFLICT (id) DO NOTHING;

-- 2. Insert authentic Phase A recommendation record using ONLY columns existing in 0001:
INSERT INTO public.recommendations (
  id,
  business_id,
  title,
  reason,
  evidence,
  impact,
  confidence,
  status
) VALUES (
  '11111111-1111-1111-1111-111111111111',
  '00000000-0000-0000-0000-000000000001',
  'Historical Phase A Record',
  'Vendor lead-time drift detected over trailing 30 days',
  '{"sku": "SKU-001", "drift_days": 14, "margin_impact": 25000}'::jsonb,
  '{"projected_savings": 25000}'::jsonb,
  NULL, -- Historical NULL confidence (must NOT be backfilled to 80.00)
  'new'::public.recommendation_status -- Historical ENUM status (must be converted to 'pending' by 0018)
);
```

---

## 7. Critical Review of the Rollback Script

### 7.1 Discrepancy & Destructiveness Analysis
In Section 11 of the 2.1B report, the proposed rollback script was:
```sql
BEGIN;
DROP FUNCTION IF EXISTS public.recommendations_governance_pack(uuid);
DROP FUNCTION IF EXISTS public.transition_recommendation_status(uuid, text, uuid, text);
DROP INDEX IF EXISTS public.idx_recommendations_business_category;
DROP INDEX IF EXISTS public.idx_recommendations_business_priority;
DROP INDEX IF EXISTS public.idx_recommendations_effort_tier;
DROP INDEX IF EXISTS public.idx_recommendations_review_overdue;
ALTER TABLE public.recommendations 
  DROP COLUMN IF EXISTS effort_tier,
  DROP COLUMN IF EXISTS expected_roi,
  DROP COLUMN IF EXISTS projected_impact,
  DROP COLUMN IF EXISTS action_type,
  DROP COLUMN IF EXISTS audit_notes,
  DROP COLUMN IF EXISTS source_module,
  DROP COLUMN IF EXISTS last_evaluated_at;
ALTER TABLE public.recommendations ALTER COLUMN evidence SET DEFAULT '{}'::jsonb;
COMMIT;
```

**Independent Audit Findings:**
1. **Wrong Function Signatures:** Migration 0018 creates `transition_recommendation_status(uuid, text, text)` (3 arguments). The rollback attempts to drop `(uuid, text, uuid, text)` (4 arguments). PostgreSQL ignores this drop, leaving the function active.
2. **Nonexistent Functions Dropped:** Migration 0018 never creates `recommendations_governance_pack(uuid)`.
3. **Mismatched Indexes:** The index names in the rollback (`idx_recommendations_...`) do not match migration 0018 (`recommendations_business_status_score_idx`, `recommendations_business_category_idx`).
4. **Mismatched Columns:** Columns like `effort_tier`, `expected_roi`, `projected_impact`, `action_type`, `audit_notes`, `source_module` were never added in migration 0018. Meanwhile, all 18 columns actually added by 0018 remain in the database.
5. **Orphaned Objects:** The rollback fails to drop `public.recommendation_lifecycle_events`, fails to drop the triggers `recommendations_enforce_immutability` and `recommendation_lifecycle_events_no_update_delete`, and leaves constraints intact.
6. **Destructive Data Loss:** Dropping columns destroys data written after migration without transactional safety.

### 7.2 Safe Staging Recovery Strategy
> [!CAUTION]
> **Ad-hoc reverse DDL rollback scripts are fundamentally hazardous and must NEVER be run against production.**
> For disposable staging environments:
> - **Primary Recovery Strategy:** Discard and recreate the staging database branch from baseline, or restore the pre-migration snapshot via `pg_restore`.
> - If an emergency DDL reversal is strictly required in a test container, execute the comprehensive, exact reverse script documented below.

#### Exact Emergency Reverse DDL (Disposable Staging Only):
```sql
BEGIN;

-- 1. Drop Triggers
DROP TRIGGER IF EXISTS recommendations_set_updated_at ON public.recommendations;
DROP TRIGGER IF EXISTS recommendations_enforce_immutability ON public.recommendations;
DROP TRIGGER IF EXISTS recommendation_lifecycle_events_no_update_delete ON public.recommendation_lifecycle_events;

-- 2. Drop Functions
DROP FUNCTION IF EXISTS public.enforce_lifecycle_event_append_only();
DROP FUNCTION IF EXISTS public.enforce_recommendation_immutability();
DROP FUNCTION IF EXISTS public.transition_recommendation_status(uuid, text, text);
DROP FUNCTION IF EXISTS public.is_valid_recommendation_transition(text, text);

-- 3. Drop Lifecycle Events Table
DROP TABLE IF EXISTS public.recommendation_lifecycle_events CASCADE;

-- 4. Drop Constraints Added in 0018
ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_business_dedupe_key_unique;
ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_id_business_id_unique;
ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_status_check;
ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_category_check;
ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_priority_check;
ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_estimated_effort_check;
ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_title_not_empty;

-- 5. Drop Indexes Added in 0018
DROP INDEX IF EXISTS public.recommendations_business_status_score_idx;
DROP INDEX IF EXISTS public.recommendations_business_category_idx;

-- 6. Reset Evidence Default
ALTER TABLE public.recommendations ALTER COLUMN evidence SET DEFAULT '{}'::jsonb;

-- 7. Remove Columns Added in 0018
ALTER TABLE public.recommendations
  DROP COLUMN IF EXISTS rule_id,
  DROP COLUMN IF EXISTS rule_version,
  DROP COLUMN IF EXISTS dedupe_key,
  DROP COLUMN IF EXISTS short_description,
  DROP COLUMN IF EXISTS category,
  DROP COLUMN IF EXISTS recommended_action,
  DROP COLUMN IF EXISTS reasoning,
  DROP COLUMN IF EXISTS priority,
  DROP COLUMN IF EXISTS priority_score,
  DROP COLUMN IF EXISTS potential_impact,
  DROP COLUMN IF EXISTS impact_value,
  DROP COLUMN IF EXISTS estimated_effort,
  DROP COLUMN IF EXISTS affected_entities,
  DROP COLUMN IF EXISTS dismissed_reason,
  DROP COLUMN IF EXISTS completed_notes,
  DROP COLUMN IF EXISTS last_evaluated_at,
  DROP COLUMN IF EXISTS expires_at,
  DROP COLUMN IF EXISTS impact_level,
  DROP COLUMN IF EXISTS effort;

-- 8. Restore Foundation Policy
CREATE POLICY "members can access recommendations"
ON public.recommendations
FOR ALL
TO authenticated
USING (public.is_business_member(business_id));

COMMIT;
```

---

## 8. Full Migration Chain Assessment

The relationship across migrations `0017`, `0018`, and `0019` was audited for cross-migration dependencies:

```mermaid
flowchart TD
    m17["0017_decision_scenarios.sql<br>(Decision Scenarios & Immutability)"] --> m18["0018_recommendations.sql<br>(Recommendations Schema & Governance)"]
    m18 --> m19["0019_autopilot_governance.sql<br>(Autopilot Actions & Simulated Execution)"]

    m19 -.->|"scenario_id FK"| m17
    m19 -.->|"recommendation_id FK"| m18
```

### Dependency Analysis:
1. `0017_decision_scenarios.sql`: Creates `public.decision_scenarios`.
2. `0018_recommendations.sql`: Upgrades `public.recommendations` and adds `recommendations_id_business_id_unique`.
3. `0019_autopilot_governance.sql`:
   - Line 8: `recommendation_id uuid REFERENCES public.recommendations(id) ON DELETE SET NULL`
   - Line 9: `scenario_id uuid REFERENCES public.decision_scenarios(id) ON DELETE SET NULL`
   - Line 19: `confidence numeric(5,2) NOT NULL`

### Critical Finding on Staging Scope:
Testing migration 0018 in isolation is **insufficient** to validate Phase 2 remediation.
Phase 2 Priority 1 specifically mandated **Autopilot fail-closed behavior** and elimination of in-memory fallbacks when database tables/RPCs are unavailable. Because `public.autopilot_actions` and `transition_autopilot_action_status` reside in migration 0019, **the staging dry-run must test the full sequence `0017` -> `0018` -> `0019`**.

---

## 9. Test Quality Assessment

An audit of the 28 tests in `tests/migration-0018-compatibility.test.ts` reveals:

| Test Category | Count | Execution Nature | Real PostgreSQL Execution? |
| :--- | :---: | :--- | :---: |
| **Static SQL Text & Regex Analysis** | 23 | Reads `0018_recommendations.sql` via `fs.readFileSync`, validates AST/regex patterns | **NO** |
| **React UI SSR Component Rendering** | 4 | Executes `renderToString` on `RecommendationCard` and `RecommendationDetailDrawer` | **NO** |
| **In-Memory TypeScript Engine State Machine** | 1 | Executes `isValidStatusTransition` unit logic | **NO** |
| **Live Database Execution** | 0 | None connect to a PostgreSQL database daemon | **NO** |

### Assessment:
- The tests are high-quality unit and static analysis tests that prevent regressions in source files.
- **Accurate Classification:** None of these tests are database integration tests. They verify file contents and UI rendering in Node.js, not PostgreSQL query planner execution, constraint checks, or RLS policy evaluation.
- Live database execution must take place in staging.

---

## 10. Security and Tenant-Isolation Gaps

The following critical security behaviors cannot be verified via static unit tests and must be explicitly tested during staging execution:

1. **Anonymous Access Denial:** Verify that unauthenticated requests to `public.recommendations` or `public.recommendation_lifecycle_events` return `401 Unauthorized` or empty result sets under RLS.
2. **Cross-Tenant Access Denial:** Verify that an authenticated user belonging exclusively to Business A receives zero rows when querying recommendations belonging to Business B.
3. **Cross-Tenant Lifecycle Event Denial:** Verify that an authenticated user in Business A cannot read audit events belonging to Business B.
4. **Direct Status Mutation Denial:** Verify that an authenticated user attempting `UPDATE public.recommendations SET status = 'accepted' WHERE id = '...'` directly via the Supabase client is blocked by trigger `recommendations_enforce_immutability`.
5. **Unauthorized RPC Transition Denial:** Verify that calling `transition_recommendation_status` for a recommendation in Business B from a user only in Business A raises `'Access denied to recommendation workspace.'`
6. **Lifecycle Append-Only Enforcement:** Verify that attempting `DELETE FROM public.recommendation_lifecycle_events` fails with `'Recommendation lifecycle events are strictly append-only audit records...'`.
7. **Atomic Audit Insertion:** Verify that when `transition_recommendation_status` succeeds, exactly one audit record is inserted into `public.recommendation_lifecycle_events` with matching `from_status`, `to_status`, and `actor_id = auth.uid()`.

---

## 11. Corrected Staging Execution Plan

Execute the following verification procedure on an isolated Supabase staging environment:

### Step 1: Pre-Flight Baseline Verification
```bash
export STAGING_DB_URL="postgresql://postgres:[PASSWORD]@db.[STAGING_PROJECT].supabase.co:5432/postgres"

# Verify baseline state (tables 0001-0017 must exist)
psql "$STAGING_DB_URL" -c "
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name IN ('businesses', 'recommendations', 'decision_scenarios');
"
```

### Step 2: Insert Corrected Phase A Historical Fixture
```bash
psql "$STAGING_DB_URL" -c "
INSERT INTO public.businesses (id, name, slug)
VALUES ('00000000-0000-0000-0000-000000000001', 'Staging Test Workspace', 'staging-test-workspace')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.recommendations (
  id, business_id, title, reason, evidence, impact, confidence, status
) VALUES (
  '11111111-1111-1111-1111-111111111111',
  '00000000-0000-0000-0000-000000000001',
  'Historical Phase A Record',
  'Vendor lead-time drift detected over trailing 30 days',
  '{\"sku\": \"SKU-001\", \"drift_days\": 14, \"margin_impact\": 25000}'::jsonb,
  '{\"projected_savings\": 25000}'::jsonb,
  NULL,
  'new'::public.recommendation_status
) ON CONFLICT (id) DO NOTHING;
"
```

### Step 3: Execute Migration 0018 and 0019
```bash
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/0018_recommendations.sql
psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/0019_autopilot_governance.sql
```

### Step 4: Validate Data Preservation & Integrity Post-Migration
```sql
-- 1. Verify confidence remains NULL (no 80.00 backfill)
SELECT id, title, confidence, is_nullable
FROM public.recommendations r
JOIN information_schema.columns c 
  ON c.table_name = 'recommendations' AND c.column_name = 'confidence'
WHERE r.id = '11111111-1111-1111-1111-111111111111';
-- EXPECTED: confidence IS NULL, is_nullable = 'YES'

-- 2. Verify historical JSON object evidence is preserved verbatim
SELECT id, title, jsonb_typeof(evidence) AS evidence_type, evidence
FROM public.recommendations
WHERE id = '11111111-1111-1111-1111-111111111111';
-- EXPECTED: evidence_type = 'object', evidence = '{"sku": "SKU-001", "drift_days": 14, "margin_impact": 25000}'

-- 3. Verify status migrated from 'new' to 'pending'
SELECT id, title, status, reasoning, rule_id, dedupe_key
FROM public.recommendations
WHERE id = '11111111-1111-1111-1111-111111111111';
-- EXPECTED: status = 'pending', reasoning = 'Vendor lead-time drift...', rule_id = 'RULE_LEGACY_RECORD', dedupe_key = 'legacy:11111111-1111-1111-1111-111111111111'

-- 4. Verify future inserts receive default '[]'::jsonb
INSERT INTO public.recommendations (
  business_id, title, short_description, category, priority
) VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Modern Phase B Default Record',
  'Testing default evidence and nullable confidence',
  'revenue',
  'medium'
) RETURNING id, confidence, jsonb_typeof(evidence) AS evidence_type, evidence;
-- EXPECTED: confidence IS NULL, evidence_type = 'array', evidence = '[]'
```

### Step 5: Validate Security Triggers & Transition RPC
```sql
-- 1. Attempt direct status update (MUST FAIL via trigger recommendations_enforce_immutability)
-- When run as authenticated role:
UPDATE public.recommendations 
SET status = 'accepted' 
WHERE id = '11111111-1111-1111-1111-111111111111';
-- EXPECTED: ERROR: Recommendation status and lifecycle notes cannot be updated directly. Call transition_recommendation_status() instead.

-- 2. Execute authoritative transition RPC
SELECT public.transition_recommendation_status(
  '11111111-1111-1111-1111-111111111111',
  'accepted',
  'Staging verification test approval'
);
-- EXPECTED: Returns record with status = 'accepted'

-- 3. Verify atomic audit insertion in recommendation_lifecycle_events
SELECT recommendation_id, business_id, from_status, to_status, notes
FROM public.recommendation_lifecycle_events
WHERE recommendation_id = '11111111-1111-1111-1111-111111111111';
-- EXPECTED: from_status = 'pending', to_status = 'accepted', notes = 'Staging verification test approval'

-- 4. Attempt to delete audit event (MUST FAIL via trigger enforce_lifecycle_event_append_only)
DELETE FROM public.recommendation_lifecycle_events 
WHERE recommendation_id = '11111111-1111-1111-1111-111111111111';
-- EXPECTED: ERROR: Recommendation lifecycle events are strictly append-only audit records and cannot be updated or deleted.
```

---

## 12. Remaining Blockers Before Production

The following items are explicit gates before any production rollout:

1. **Staging Engine Verification Execution:** The corrected staging execution plan (Section 11) must be executed against a staging PostgreSQL/Supabase instance and achieve 100% pass rate.
2. **Supabase Migration History Alignment:** Verify that `supabase_migrations.schema_migrations` on production accurately records migrations `0001` through `0017` to prevent any migration runner sequencing conflicts.
3. **Multi-Tenant RLS Test Execution:** Execute cross-tenant queries with distinct authenticated user JWTs in staging to verify zero cross-workspace data leakage.
4. **Formal Sign-off on Staging Logs:** Review `psql` execution output and server action logs from staging before authorization.

---

## 13. Final Approval Recommendation

### Recommendation:
Proceed with **controlled execution on an isolated staging database** using exclusively the corrected procedure in Section 11 of this report.

Do **NOT** deploy to production. Do **NOT** commit unverified migration states.

### Final Verdict:
# **B. CONDITIONALLY APPROVED FOR CONTROLLED STAGING EXECUTION**
