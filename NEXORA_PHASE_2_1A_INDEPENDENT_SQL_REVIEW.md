# NEXORA — PHASE 2.1A: INDEPENDENT MIGRATION SQL REVIEW

**Role:** Independent Senior PostgreSQL and Supabase Security Reviewer  
**Project:** Nexora  
**Branch:** `fix/security-remediation-phase-2`  
**Audited Commit (HEAD):** `0a1267ae7a01e8b17db33d417a7adfbc88f102ad` (`0a1267a`)  
**Base Commit:** `a92261d13d0b101c0bebb5b7af214157cc154394` (`a92261d`)  
**Phase A Milestone Tag:** `v1.0.0-phase-a` (`b900be6`)  
**Mode:** STRICT READ-ONLY AUDIT  
**Priority:** CRITICAL — EXISTING BUSINESS DATA PROTECTION  
**Date:** November 8, 2026  

---

## 1. Executive Summary

An independent, read-only PostgreSQL and Supabase security review was conducted on branch `fix/security-remediation-phase-2` to inspect the actual implementation of Phase 2.1 (`supabase/migrations/0018_recommendations.sql`, `NEXORA_SECURITY_REMEDIATION_PHASE_2.md`, and `tests/migration-0018-compatibility.test.ts`).

While Phase 2.1 successfully addressed the primary fatal syntax error—the silent skip of table creation when `public.recommendations` already exists—this independent review identified **critical data-integrity and semantic defects** that prevent unconditional approval:

1. **Fabrication of Business Metrics (Confidence Backfill):**  
   Migration 0018 executes `UPDATE public.recommendations SET confidence = 80.00 WHERE confidence IS NULL;`. In the baseline Phase A schema (`0001_nexora_foundation.sql`), `confidence` was nullable (`numeric(5,2)`), representing unmeasured or uncalculated certainty. Arbitrarily assigning `80.00` (80% confidence) fabricates business evidence and directly inflates the prioritization score by 20 points in the transparent 4D ranking algorithm (`Confidence × 0.25`).
2. **Evidence Object Masking (JSONB Schema Drift):**  
   The baseline schema defines `evidence jsonb not null default '{}'::jsonb`. The Phase 3E engine expects an array of indicators `[]`. In `src/app/recommendations/actions.ts`, the mapping logic uses `Array.isArray(row.evidence) ? row.evidence : []`. Any historical record containing an evidence object `{}` will have its supporting data silently masked and replaced with an empty array `[]` in the UI drawer.
3. **Redundant & Ambiguous DDL (`CREATE TABLE IF NOT EXISTS`):**  
   Migration 0018 retains a `CREATE TABLE IF NOT EXISTS public.recommendations` block at the beginning. In a sequential migration chain, `0001_nexora_foundation.sql` has already executed. This block is dead code for valid databases and can conceal schema drift if executed out of sequence.
4. **Zero PostgreSQL Execution in Tests:**  
   All 19 tests in `tests/migration-0018-compatibility.test.ts` are **static string and regular expression checks**. Not a single SQL statement was executed against an actual PostgreSQL engine or Supabase database. Real-world DDL execution remains **NOT VERIFIED**.

---

## 2. Final Verdict

# **C. NOT APPROVED**

### Justification
The migration cannot be approved in its current form because it fabricates business data (`confidence = 80.00`), masks historical evidence objects as empty arrays, retains confusing redundant DDL, and has never been executed against a real PostgreSQL instance. Bounded corrections must be applied before this migration can be scheduled for staging deployment.

---

## 3. Git Baseline and Change Tracking

| Property | Value | Verification Status |
|---|---|---|
| **Branch** | `fix/security-remediation-phase-2` | **CONFIRMED** |
| **Audited HEAD Commit** | `0a1267ae7a01e8b17db33d417a7adfbc88f102ad` (`0a1267a`) | **CONFIRMED** |
| **Base Commit** | `a92261d13d0b101c0bebb5b7af214157cc154394` (`a92261d`) | **CONFIRMED** |
| **Milestone Tag** | `v1.0.0-phase-a` (`b900be6`) | **INTACT** |
| **Modified Files Under Review** | `supabase/migrations/0018_recommendations.sql`, `NEXORA_SECURITY_REMEDIATION_PHASE_2.md` | **AUDITED** |
| **New Test File** | `tests/migration-0018-compatibility.test.ts` | **AUDITED** |

---

## 4. Exact Original Schema vs. Discrepancy Resolution

### 4.1 The Discrepancy
Previous audit and task briefs contained conflicting descriptions of the baseline recommendations schema:
- **Informal Brief Description:** Assumed columns `category TEXT`, `confidence INTEGER`, `impact_level TEXT`, `effort TEXT`, and statuses `'new', 'applied', 'dismissed'`.
- **Actual Migration SQL (`0001_nexora_foundation.sql`):** Contains NO `category`, NO `impact_level`, NO `effort`, defines `confidence` as `numeric(5,2)` (nullable), and defines `status` as an ENUM `public.recommendation_status` with values `('new', 'reviewed', 'accepted', 'dismissed', 'completed')`.

### 4.2 Empirical & Git Proof
Inspection of `supabase/migrations/0001_nexora_foundation.sql` at commit `a92261d` (and verified via direct PostgREST OpenAPI schema probing on `ymoavopubdtkvfrcsjal.supabase.co`) proves the true original schema:

```sql
-- 1. Original ENUM Type (0001_nexora_foundation.sql:75-81)
create type public.recommendation_status as enum (
  'new',
  'reviewed',
  'accepted',
  'dismissed',
  'completed'
);

-- 2. Original Recommendations Table (0001_nexora_foundation.sql:743-769)
create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null,
  reason text,
  evidence jsonb not null default '{}'::jsonb,
  impact jsonb not null default '{}'::jsonb,
  confidence numeric(5,2),
  status public.recommendation_status not null default 'new',
  entity_type text,
  entity_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Original Indexes (0001_nexora_foundation.sql:772-776)
create index recommendations_business_id_idx on public.recommendations(business_id);
create index recommendations_status_idx on public.recommendations(business_id, status);

-- 4. Original Trigger & RLS (0001_nexora_foundation.sql:844, 870, 1128-1136)
create trigger recommendations_set_updated_at
  before update on public.recommendations
  for each row execute function public.set_updated_at();

alter table public.recommendations enable row level security;

create policy "members can access recommendations"
  on public.recommendations for all
  using (public.is_business_member(business_id))
  with check (public.is_business_member(business_id));
```

**Resolution:** The informal brief was an idealized approximation. The true source of truth is `0001_nexora_foundation.sql`. Migration 0018 must evolve *this exact 12-column table* and nothing else.

---

## 5. Full Statement-by-Statement Review of Migration 0018

File audited: [`supabase/migrations/0018_recommendations.sql`](file:///c:/Users/Neer/Desktop/Projects/nexora/supabase/migrations/0018_recommendations.sql)

| Line Range | SQL Statement / Block | Execution Behavior on Baseline DB | Safety Assessment & Notes |
|---|---|---|---|
| **9–22** | `CREATE TABLE IF NOT EXISTS public.recommendations (...)` | **Silently skipped** because table exists from 0001. | **REDUNDANT.** Creates architectural confusion. If 0001 ran, this does nothing. |
| **25–44** | `ALTER TABLE public.recommendations ADD COLUMN IF NOT EXISTS ...` (19 columns) | Adds missing columns (`rule_id`, `dedupe_key`, `category`, `priority_score`, etc.) | **SAFE & IDEMPOTENT.** Does not alter or drop existing columns. |
| **49–53** | `UPDATE public.recommendations SET reasoning = reason WHERE ...` | Backfills legacy Phase A `reason` text into `reasoning`. | **SAFE & DATA-PRESERVING.** Preserves historical explanation. |
| **56–60** | `UPDATE public.recommendations SET rule_id = 'RULE_LEGACY_RECORD' ...` | Sets fallback rule identifier for unmigrated rows. | **SAFE.** Distinguishes legacy records from deterministic v1 rules. |
| **63–66** | `UPDATE public.recommendations SET dedupe_key = 'legacy:' \|\| id::text ...` | Deterministically generates unique dedupe key per row. | **SAFE.** Guarantees uniqueness for subsequent constraint. |
| **69–73** | `UPDATE public.recommendations SET confidence = 80.00 WHERE confidence IS NULL;` | Overwrites NULL confidence values with `80.00`. | **UNSAFE / DEFECTIVE.** Fabricates business evidence (see Section 6). |
| **78–99** | `DO $$ BEGIN ... ALTER COLUMN status TYPE text USING status::text; END $$;` | Safely converts ENUM column to `text`. | **SAFE.** Drops enum default first, converts without data loss. |
| **106–108** | `UPDATE public.recommendations SET status = 'pending' WHERE status = 'new';` | Aligns unreviewed legacy records with active lifecycle. | **SAFE & JUSTIFIED.** `new` and `pending` are semantically identical. |
| **114–122** | `ALTER TABLE ... ADD CONSTRAINT recommendations_status_check CHECK (...)` | Enforces valid status domain (`pending`, `accepted`, `in_progress`, `completed`, `dismissed`, `expired`, `new`, `reviewed`). | **SAFE.** Accommodates both active lifecycle states and historical values. |
| **125–134** | `ALTER TABLE ... ADD CONSTRAINT recommendations_category_check CHECK (...)` | Enforces valid category domain (9 categories). | **SAFE.** Accommodates all Phase 3E categories + historical spec categories. |
| **159–181** | `DO $$ ... ADD CONSTRAINT recommendations_business_dedupe_key_unique ...` | Dynamically checks `pg_constraint` and adds unique constraints. | **SAFE & IDEMPOTENT.** Prevents duplicate constraint crashes. |
| **186–190** | `CREATE INDEX IF NOT EXISTS recommendations_business_status_score_idx ...` | Creates performance index on `(business_id, status, priority_score DESC)`. | **SAFE.** Executed only after columns exist. |
| **195–216** | `CREATE TABLE IF NOT EXISTS public.recommendation_lifecycle_events (...)` | Creates audit table with composite foreign key `(recommendation_id, business_id)`. | **SAFE.** Referenced composite unique key was created in step above. |
| **227–275** | `DROP POLICY IF EXISTS ... CREATE POLICY ...` | Replaces broad 0001 policy with granular SELECT/INSERT/UPDATE/DELETE. | **SAFE.** Avoids duplicate policy conflicts while maintaining tenant isolation. |
| **280–304** | `CREATE OR REPLACE FUNCTION public.is_valid_recommendation_transition ...` | Pure deterministic state machine helper. | **SAFE.** Handles legacy `new` and `reviewed` transitions cleanly. |
| **309–412** | `CREATE OR REPLACE FUNCTION public.transition_recommendation_status ...` | Atomic `SECURITY DEFINER` transition RPC with row-locking (`FOR UPDATE`). | **SAFE & ROBUST.** Enforces `auth.uid()`, workspace membership, and atomic audit logging. |
| **417–468** | Append-only & Immutability Triggers | Restricts direct mutation of lifecycle columns and prevents audit log tampering. | **SAFE.** Uses `DROP TRIGGER IF EXISTS` to avoid duplicate trigger errors. |
| **473–530** | Role Grants, Column Privileges & Function Ownership | Grants least privilege (`UPDATE` on non-lifecycle columns only; locks owner to `postgres`). | **SAFE & HARDENED.** Complies with Supabase role segregation. |

---

## 6. Critical Review: Confidence Backfill (`80.00`)

### 6.1 The Code Under Review
```sql
UPDATE public.recommendations
SET confidence = 80.00
WHERE confidence IS NULL;

ALTER TABLE public.recommendations ALTER COLUMN confidence SET DEFAULT 80.00;
ALTER TABLE public.recommendations ALTER COLUMN confidence SET NOT NULL;
```

### 6.2 Engineering & Mathematical Impact
1. **Prioritization Distortion:** Nexora's recommendation engine prioritizes actions using the transparent 4D formula:
   $$\text{Score} = (\text{Impact} \times 0.35) + (\text{Urgency} \times 0.30) + (\text{Confidence} \times 0.25) + (\text{Effort} \times 0.10)$$
   Assigning `80.00` artificially injects **20.0 points** ($80 \times 0.25$) into every historical recommendation that had NULL confidence.
2. **Fabrication of Provenance:** In Nexora, confidence is defined as *grounded in verified operational telemetry* (e.g. 95% for confirmed warehouse stockouts, 70% for supplier drift). An arbitrary `80.00` represents high certainty without underlying evidence.
3. **Application Compatibility Check:** In `src/app/recommendations/actions.ts`:
   ```typescript
   confidence: Number(row.confidence || 0),
   ```
   The application mapping logic already safely falls back to `0` if `row.confidence` is `null` or missing.
4. **Required Correction:**  
   - Remove `SET NOT NULL` and do not backfill `80.00`.
   - If a default is desired, use `DEFAULT 0.00` or leave the column nullable:
     ```sql
     -- Safe, non-fabricating approach:
     UPDATE public.recommendations SET confidence = 0.00 WHERE confidence IS NULL;
     ALTER TABLE public.recommendations ALTER COLUMN confidence SET DEFAULT 0.00;
     ```

---

## 7. JSONB Compatibility Assessment (`{}` vs. `[]`)

### 7.1 The Schema Mismatch
- `0001_nexora_foundation.sql`: `evidence jsonb not null default '{}'::jsonb` (JSON Object)
- Phase 3E Engine / `actions.ts`: Inserts an array of `RecommendationEvidenceItem[]` (JSON Array)

### 7.2 Application Consumer Analysis
In `src/app/recommendations/actions.ts` (line 69):
```typescript
evidence: Array.isArray(row.evidence) ? row.evidence : [],
```
In `src/components/recommendations/RecommendationDetailDrawer.tsx` (lines 218–232):
```tsx
{recommendation.evidence.length} verified indicators
...
{recommendation.evidence.map((ev, index) => (...))}
```

### 7.3 Data-Loss Impact
Because `Array.isArray({})` evaluates to `false`, any historical recommendation that stored evidence as a key-value object (e.g. `{"stock_level": 5, "threshold": 10}`) will have its evidence completely wiped in the presentation layer and rendered as `[]` (0 verified indicators).

### 7.4 Required Correction
Migration 0018 should convert historical object evidence into an array representation, or update the application mapper to normalize `{}`:
```sql
-- Convert legacy evidence objects to an array item containing the legacy evidence payload
UPDATE public.recommendations
SET evidence = jsonb_build_array(
  jsonb_build_object(
    'id', 'ev-legacy-' || id::text,
    'source', 'legacy_system',
    'type', 'operational_record',
    'label', 'Phase A Legacy Evidence',
    'value', 'Archived Context',
    'availability', 'available',
    'detail', evidence::text
  )
)
WHERE jsonb_typeof(evidence) = 'object' AND evidence <> '{}'::jsonb;

-- Convert empty legacy objects to empty arrays
UPDATE public.recommendations
SET evidence = '[]'::jsonb
WHERE evidence = '{}'::jsonb OR evidence IS NULL;

ALTER TABLE public.recommendations ALTER COLUMN evidence SET DEFAULT '[]'::jsonb;
```

---

## 8. Status Conversion Assessment

### 8.1 Complete State Mapping Table

| Original 0001 State | Intended 3E Lifecycle State | Semantic Justification | Reversibility & Backward Compatibility |
|---|---|---|---|
| **`new`** | **`pending`** | In 0001, `new` denoted a freshly generated recommendation waiting for user action. In 3E, `pending` denotes active recommendations waiting for review. | Fully compatible. Allowed in CHECK constraint. |
| **`reviewed`** | **`reviewed`** (Preserved) | In 0001, `reviewed` denoted an inspected but un-acted item. Preserved in CHECK constraint and transition RPC. | Preserved. User can transition to `accepted`, `in_progress`, or `dismissed`. |
| **`accepted`** | **`accepted`** | Identical semantic meaning across both architectures. | **Identical / 100% Reversible.** |
| **`dismissed`** | **`dismissed`** | Identical semantic meaning across both architectures. | **Identical / 100% Reversible.** |
| **`completed`** | **`completed`** | Identical semantic meaning across both architectures. | **Identical / 100% Reversible.** |

### 8.2 Database Mechanics Assessment
- Converting `status` from enum to `text` is valid in PostgreSQL:
  `ALTER TABLE public.recommendations ALTER COLUMN status TYPE text USING status::text;`
- The existing index `recommendations_status_idx (business_id, status)` continues to work identically on text columns.
- The new composite index `recommendations_business_status_score_idx (business_id, status, priority_score DESC)` optimizes filtering on active recommendations.

---

## 9. Legacy Backfills and Deduplication Safety

1. **`rule_id = 'RULE_LEGACY_RECORD'`:**  
   Safe. Prevents `rule_id` from colliding with newly generated deterministic rules (which use `RULE_INVENTORY_STOCKOUT_RISK_V1`, `RULE_PRICING_MARGIN_EROSION_V1`, etc.).
2. **`dedupe_key = 'legacy:' || id::text`:**  
   Safe and deterministic. Because `id` is a UUID primary key, `'legacy:' || id::text` is globally unique within each business workspace, guaranteeing zero unique constraint violations on `(business_id, dedupe_key)`.
3. **`category = 'operations'`:**  
   Safe default for unclassified operational recommendations.

---

## 10. Compatibility Test Quality Assessment

We audited the 19 test cases in [`tests/migration-0018-compatibility.test.ts`](file:///c:/Users/Neer/Desktop/Projects/nexora/tests/migration-0018-compatibility.test.ts):

| Test Description | Execution Mechanism | Genuine Verification Capability |
|---|---|---|
| Never drops `public.recommendations` | `expect(migrationSql).not.toMatch(...)` | **Static Regex Check Only.** Does not execute DDL. |
| Uses `ADD COLUMN IF NOT EXISTS` | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** Does not verify column types. |
| Preserves Phase A columns | `expect(migrationSql).not.toMatch(...)` | **Static Regex Check Only.** |
| Migrates `reason` into `reasoning` | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** Does not test row updates. |
| Backfills `dedupe_key` | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** |
| Backfills `rule_id` | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** |
| Converts status to text | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** |
| Maps `new` to `pending` | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** |
| Checks status domain in CHECK constraint | `expect(migrationSql).toContain(...)` | **Static Substring Check Only.** |
| Checks category domain | `expect(migrationSql).toContain(...)` | **Static Substring Check Only.** |
| Establishes unique constraint before FK | `migrationSql.indexOf(...) < indexOf(...)` | **Lexical Ordering Check Only.** |
| Lifecycle events composite FK | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** |
| Unique dedupe_key constraint | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** |
| Drops old 0001 policy | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** |
| Drops old triggers | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** |
| Sets `search_path` | `expect(searchPathCount).toBeGreaterThanOrEqual(4)` | **Static Count Check Only.** |
| Locks ownership to postgres | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** |
| Validates standard transitions | `expect(isValidStatusTransition(...))` | **TypeScript In-Memory Logic Only.** |
| SQL transition helper handles legacy | `expect(migrationSql).toMatch(...)` | **Static Regex Check Only.** |

**Conclusion:** **Zero of the 19 tests execute PostgreSQL DDL.** They verify that the SQL script contains expected keywords and syntax, but they cannot prove that PostgreSQL will successfully apply the migration without runtime exceptions.

---

## 11. PostgreSQL Execution Availability

An inspection of the local environment was conducted to identify any available PostgreSQL execution targets:
- `docker`: Not installed / unavailable in PATH.
- `psql`: Not installed / unavailable in PATH.
- `supabase CLI`: Not installed locally.
- Local PostgreSQL service on port 5432: None running.
- Production Supabase instance (`ymoavopubdtkvfrcsjal`): Must NOT be touched per strict read-only safety rules.

**Result:** Direct PostgreSQL execution is **UNAVAILABLE** in the local environment and is marked as **NOT VERIFIED**. Actual migration execution must take place in a controlled Supabase staging branch.

---

## 12. Findings Table

| ID | Severity | Finding | Root Cause | Impact | Required Remediation |
|---|---|---|---|---|---|
| **REV-01** | **HIGH** | Arbitrary confidence backfill (`80.00`) fabricates business data | `UPDATE public.recommendations SET confidence = 80.00 WHERE confidence IS NULL` | Artificially inflates priority score by 20 points for unmeasured historical records. | Change default to `0.00` or leave nullable; remove arbitrary `80.00` backfill. |
| **REV-02** | **MEDIUM** | Evidence JSONB `{}` masked as empty array `[]` in UI | Application mapper expects array; 0001 defaults to `{}` | Historical evidence stored as objects is hidden from operators in the detail drawer. | Add SQL normalization to convert legacy evidence objects to array items; update application mapper. |
| **REV-03** | **LOW** | Redundant `CREATE TABLE IF NOT EXISTS` in migration 0018 | Retained as clean-slate fallback | Redundant in sequential migrations; creates confusion about migration intent. | Replace with explicit prerequisite verification or document clean-slate role. |
| **REV-04** | **HIGH** | Compatibility tests do not execute real PostgreSQL DDL | Tests use string regex inspection rather than database execution | Database-level syntax errors or constraint locks cannot be detected prior to deployment. | Execute migration in a dedicated Supabase staging branch before production rollout. |

---

## 13. Required Corrections Before Staging Deployment

### Correction 1: Eliminate Confidence Fabrication
In `supabase/migrations/0018_recommendations.sql`:
```sql
-- Replace lines 69-73:
-- DO NOT fabricate 80% confidence. Default unmeasured historical records to 0.00.
UPDATE public.recommendations
SET confidence = 0.00
WHERE confidence IS NULL;

ALTER TABLE public.recommendations ALTER COLUMN confidence SET DEFAULT 0.00;
ALTER TABLE public.recommendations ALTER COLUMN confidence SET NOT NULL;
```

### Correction 2: Normalize Legacy Evidence Objects
In `supabase/migrations/0018_recommendations.sql`:
```sql
-- Normalize legacy JSONB evidence objects to array format:
UPDATE public.recommendations
SET evidence = jsonb_build_array(
  jsonb_build_object(
    'id', 'ev-legacy-' || id::text,
    'source', 'legacy_system',
    'type', 'operational_record',
    'label', 'Archived Evidence Indicator',
    'value', 'Legacy Context',
    'availability', 'available',
    'detail', evidence::text
  )
)
WHERE jsonb_typeof(evidence) = 'object' AND evidence <> '{}'::jsonb;

UPDATE public.recommendations
SET evidence = '[]'::jsonb
WHERE evidence = '{}'::jsonb OR evidence IS NULL;

ALTER TABLE public.recommendations ALTER COLUMN evidence SET DEFAULT '[]'::jsonb;
```

### Correction 3: Remove Redundant Base Table Creation
Remove the top `CREATE TABLE IF NOT EXISTS public.recommendations` block from 0018, as `0001_nexora_foundation.sql` is guaranteed to have created it. Replace with an assertion guard:
```sql
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'recommendations'
  ) THEN
    RAISE EXCEPTION 'Prerequisite table public.recommendations from 0001_nexora_foundation.sql does not exist.';
  END IF;
END $$;
```

---

## 14. Staging Deployment Test Plan

Once Corrections 1–3 are implemented:
1. **Provision Staging Branch:** Create a temporary Supabase branch or preview database.
2. **Seed Baseline Schema & Records:**
   - Run migrations 0001 through 0016.
   - Insert controlled test fixtures representing:
     - Record A: `confidence = NULL`, `status = 'new'`, `evidence = '{"stock": 0}'::jsonb`.
     - Record B: `confidence = 90.00`, `status = 'accepted'`, `evidence = '[]'::jsonb`.
     - Record C: `confidence = 45.00`, `status = 'reviewed'`, `evidence = '{}'::jsonb`.
3. **Apply Migrations Sequentially:**
   - Execute `0017_decision_scenarios.sql`.
   - Execute corrected `0018_recommendations.sql`.
   - Execute `0019_autopilot_governance.sql`.
4. **Assert Data Integrity:**
   - Record A: `confidence` must be `0.00` (NOT `80.00`), `status` must be `pending`, `evidence` must contain 1 legacy array item.
   - Record B: `confidence` must remain `90.00`, `status` must remain `accepted`.
   - Record C: `status` must remain `reviewed`, `evidence` must be `[]`.
   - Record count must be exactly 3.
5. **Verify Lifecycle RPC:**
   - Transition Record A from `pending` to `accepted`. Verify atomic insert in `recommendation_lifecycle_events`.
   - Attempt direct `UPDATE recommendations SET status = 'completed'`. Verify immutability trigger blocks direct update.
