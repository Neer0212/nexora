-- Migration 0018: Recommendations & Lifecycle Events Tables & RLS Policies (Phase 3E / Phase 2.1 Compatibility Hardened)
-- Evolves the baseline recommendations schema (from 0001) to the governed recommendation architecture.
-- Preserves all Phase A columns, historical records, and constraints while safely adding lifecycle fields.

-- ============================================================================
-- 1. PREREQUISITE ASSERTION & COMPATIBILITY EVOLUTION
-- ============================================================================

-- Verify that foundational table public.recommendations (from 0001_nexora_foundation.sql) exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'recommendations'
  ) THEN
    RAISE EXCEPTION 'Prerequisite table public.recommendations from 0001_nexora_foundation.sql does not exist.';
  END IF;
END $$;

-- Align evidence default for new records to array format ('[]'::jsonb) without altering historical rows
ALTER TABLE public.recommendations ALTER COLUMN evidence SET DEFAULT '[]'::jsonb;

-- Safely add all Phase 3E lifecycle columns if they do not yet exist
ALTER TABLE public.recommendations
  ADD COLUMN IF NOT EXISTS rule_id text,
  ADD COLUMN IF NOT EXISTS rule_version text NOT NULL DEFAULT '1.0.0',
  ADD COLUMN IF NOT EXISTS dedupe_key text,
  ADD COLUMN IF NOT EXISTS short_description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'operations',
  ADD COLUMN IF NOT EXISTS recommended_action text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS reasoning text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS priority_score numeric(5,2) NOT NULL DEFAULT 50.00,
  ADD COLUMN IF NOT EXISTS potential_impact text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS impact_value numeric(14,2),
  ADD COLUMN IF NOT EXISTS estimated_effort text NOT NULL DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS affected_entities jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS dismissed_reason text,
  ADD COLUMN IF NOT EXISTS completed_notes text,
  ADD COLUMN IF NOT EXISTS last_evaluated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS impact_level text,
  ADD COLUMN IF NOT EXISTS effort text;

-- ============================================================================
-- 2. DATA PRESERVATION & FIELD ALIGNMENT FOR HISTORICAL RECORDS
-- ============================================================================

-- Migrate historical reason text into reasoning if reasoning is empty
UPDATE public.recommendations
SET reasoning = reason
WHERE (reasoning IS NULL OR reasoning = '')
  AND reason IS NOT NULL;

-- Backfill rule_id for any pre-existing Phase A records that lack a rule identifier
UPDATE public.recommendations
SET rule_id = 'RULE_LEGACY_RECORD'
WHERE rule_id IS NULL OR rule_id = '';

ALTER TABLE public.recommendations ALTER COLUMN rule_id SET DEFAULT 'RULE_LEGACY_RECORD';
ALTER TABLE public.recommendations ALTER COLUMN rule_id SET NOT NULL;

-- Backfill dedupe_key deterministically for any pre-existing records to ensure uniqueness
UPDATE public.recommendations
SET dedupe_key = 'legacy:' || id::text
WHERE dedupe_key IS NULL OR dedupe_key = '';

ALTER TABLE public.recommendations ALTER COLUMN dedupe_key SET NOT NULL;

-- Note: Confidence column remains nullable numeric(5,2) from 0001_nexora_foundation.sql.
-- Historical NULL confidence is strictly preserved to avoid fabricating unmeasured business metrics.

-- ============================================================================
-- 3. STATUS COLUMN CONVERSION & LIFECYCLE STATE ALIGNMENT
-- ============================================================================

DO $$
BEGIN
  -- If status column exists and is typed as enum or other non-text, convert to text safely
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'recommendations'
      AND column_name = 'status'
      AND data_type <> 'text'
  ) THEN
    ALTER TABLE public.recommendations ALTER COLUMN status DROP DEFAULT;
    ALTER TABLE public.recommendations ALTER COLUMN status TYPE text USING status::text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'recommendations'
      AND column_name = 'status'
  ) THEN
    ALTER TABLE public.recommendations ADD COLUMN status text;
  END IF;
END $$;

-- Align historical 'new' status to 'pending'.
-- Justification: In Phase A (0001), 'new' was the initial state for freshly generated recommendations awaiting user action.
-- In Phase 3E, 'pending' is the active initial state awaiting user review/decision.
-- 'accepted', 'completed', and 'dismissed' historical states are preserved verbatim.
UPDATE public.recommendations
SET status = 'pending'
WHERE status = 'new';

ALTER TABLE public.recommendations ALTER COLUMN status SET DEFAULT 'pending';
ALTER TABLE public.recommendations ALTER COLUMN status SET NOT NULL;

-- Comprehensive status check constraint supporting active lifecycle and historical statuses
DO $$
BEGIN
  ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_status_check;
  ALTER TABLE public.recommendations
    ADD CONSTRAINT recommendations_status_check
    CHECK (status IN (
      'pending', 'accepted', 'in_progress', 'completed', 'dismissed', 'expired',
      'new', 'reviewed'
    ));
END $$;

-- Category check constraint: supports all Phase 3E categories + historical/spec categories
DO $$
BEGIN
  ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_category_check;
  ALTER TABLE public.recommendations
    ADD CONSTRAINT recommendations_category_check
    CHECK (category IN (
      'revenue', 'inventory', 'supplier', 'expense', 'operations', 'customer',
      'pricing', 'marketing', 'staffing'
    ));
END $$;

-- Priority check constraint
DO $$
BEGIN
  ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_priority_check;
  ALTER TABLE public.recommendations
    ADD CONSTRAINT recommendations_priority_check
    CHECK (priority IN ('critical', 'high', 'medium', 'low'));
END $$;

-- Estimated effort check constraint
DO $$
BEGIN
  ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_estimated_effort_check;
  ALTER TABLE public.recommendations
    ADD CONSTRAINT recommendations_estimated_effort_check
    CHECK (estimated_effort IN ('low', 'medium', 'high'));
END $$;

-- Title non-empty constraint
DO $$
BEGIN
  ALTER TABLE public.recommendations DROP CONSTRAINT IF EXISTS recommendations_title_not_empty;
  ALTER TABLE public.recommendations
    ADD CONSTRAINT recommendations_title_not_empty
    CHECK (char_length(trim(title)) > 0);
END $$;

-- ============================================================================
-- 4. UNIQUE CONSTRAINTS
-- ============================================================================

-- Deduplication uniqueness per business workspace
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'recommendations_business_dedupe_key_unique'
      AND conrelid = 'public.recommendations'::regclass
  ) THEN
    ALTER TABLE public.recommendations
      ADD CONSTRAINT recommendations_business_dedupe_key_unique UNIQUE (business_id, dedupe_key);
  END IF;
END $$;

-- Composite uniqueness for referential integrity with lifecycle events
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'recommendations_id_business_id_unique'
      AND conrelid = 'public.recommendations'::regclass
  ) THEN
    ALTER TABLE public.recommendations
      ADD CONSTRAINT recommendations_id_business_id_unique UNIQUE (id, business_id);
  END IF;
END $$;

-- ============================================================================
-- 5. INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS recommendations_business_status_score_idx
  ON public.recommendations(business_id, status, priority_score DESC);

CREATE INDEX IF NOT EXISTS recommendations_business_category_idx
  ON public.recommendations(business_id, category);

-- ============================================================================
-- 6. RECOMMENDATION LIFECYCLE EVENTS TABLE (AUDIT TRAIL)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.recommendation_lifecycle_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recommendation_id uuid NOT NULL,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  from_status text NOT NULL CHECK (from_status IN ('pending', 'accepted', 'in_progress', 'completed', 'dismissed', 'expired', 'new', 'reviewed')),
  to_status text NOT NULL CHECK (to_status IN ('pending', 'accepted', 'in_progress', 'completed', 'dismissed', 'expired', 'new', 'reviewed')),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),

  -- Composite Foreign Key: Guarantees lifecycle event cannot point to a recommendation belonging to another business
  CONSTRAINT recommendation_lifecycle_events_rec_biz_fkey
    FOREIGN KEY (recommendation_id, business_id)
    REFERENCES public.recommendations(id, business_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS recommendation_lifecycle_events_rec_idx
  ON public.recommendation_lifecycle_events(recommendation_id, created_at DESC);

CREATE INDEX IF NOT EXISTS recommendation_lifecycle_events_biz_idx
  ON public.recommendation_lifecycle_events(business_id);

-- ============================================================================
-- 7. ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendation_lifecycle_events ENABLE ROW LEVEL SECURITY;

-- Clean up any pre-existing or overlapping policies safely
DROP POLICY IF EXISTS "members can access recommendations" ON public.recommendations;
DROP POLICY IF EXISTS "members can view recommendations" ON public.recommendations;
DROP POLICY IF EXISTS "members can insert recommendations" ON public.recommendations;
DROP POLICY IF EXISTS "members can update recommendations" ON public.recommendations;
DROP POLICY IF EXISTS "members can delete recommendations" ON public.recommendations;

CREATE POLICY "members can view recommendations"
ON public.recommendations
FOR SELECT
TO authenticated
USING (
  public.is_business_member(business_id)
);

CREATE POLICY "members can insert recommendations"
ON public.recommendations
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_business_member(business_id)
);

CREATE POLICY "members can update recommendations"
ON public.recommendations
FOR UPDATE
TO authenticated
USING (
  public.is_business_member(business_id)
)
WITH CHECK (
  public.is_business_member(business_id)
);

CREATE POLICY "members can delete recommendations"
ON public.recommendations
FOR DELETE
TO authenticated
USING (
  public.is_business_member(business_id)
);

-- Lifecycle Events RLS:
-- Members can view lifecycle events for their business workspace.
-- Direct INSERT, UPDATE, and DELETE are strictly REVOKED from application roles.
-- Audit events are generated exclusively through the atomic transition_recommendation_status() function.
DROP POLICY IF EXISTS "members can view recommendation lifecycle events" ON public.recommendation_lifecycle_events;

CREATE POLICY "members can view recommendation lifecycle events"
ON public.recommendation_lifecycle_events
FOR SELECT
TO authenticated
USING (
  public.is_business_member(business_id)
);

-- ============================================================================
-- 8. AUTHORITATIVE STATUS TRANSITION STATE MACHINE HELPER
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_valid_recommendation_transition(
  p_from text,
  p_to text
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT CASE
    WHEN p_from = p_to THEN false
    -- Standard transitions
    WHEN p_from = 'pending' AND p_to IN ('accepted', 'in_progress', 'dismissed', 'expired') THEN true
    WHEN p_from = 'accepted' AND p_to IN ('in_progress', 'completed', 'dismissed', 'pending') THEN true
    WHEN p_from = 'in_progress' AND p_to IN ('completed', 'dismissed', 'accepted', 'pending') THEN true
    WHEN p_from = 'completed' AND p_to IN ('pending', 'in_progress') THEN true
    WHEN p_from = 'dismissed' AND p_to = 'pending' THEN true
    WHEN p_from = 'expired' AND p_to = 'pending' THEN true
    -- Historical transitions (0001 compatibility for unmigrated or legacy rows)
    WHEN p_from = 'new' AND p_to IN ('accepted', 'in_progress', 'dismissed', 'expired', 'pending') THEN true
    WHEN p_from = 'reviewed' AND p_to IN ('accepted', 'in_progress', 'dismissed', 'pending') THEN true
    ELSE false
  END;
$$;

-- ============================================================================
-- 9. DATABASE-AUTHORITATIVE ATOMIC STATUS TRANSITION FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.transition_recommendation_status(
  p_recommendation_id uuid,
  p_new_status text,
  p_notes text DEFAULT NULL
)
RETURNS public.recommendations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_rec public.recommendations;
  v_actor_id uuid;
  v_old_status text;
  v_dismissed_reason text;
  v_completed_notes text;
BEGIN
  -- 1. Validate authenticated caller
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  -- 2. Validate input status domain
  IF p_new_status NOT IN ('pending', 'accepted', 'in_progress', 'completed', 'dismissed', 'expired') THEN
    RAISE EXCEPTION 'Invalid status domain: %', p_new_status;
  END IF;

  -- 3. Lock recommendation row to prevent concurrent race conditions
  SELECT * INTO v_rec
  FROM public.recommendations
  WHERE id = p_recommendation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Recommendation not found.';
  END IF;

  -- 4. Validate workspace business membership
  IF NOT public.is_business_member(v_rec.business_id) THEN
    RAISE EXCEPTION 'Access denied to recommendation workspace.';
  END IF;

  -- 5. Capture authoritative current status and validate transition
  v_old_status := v_rec.status;
  IF v_old_status = p_new_status THEN
    RAISE EXCEPTION 'Recommendation is already in status "%". No state transition occurred.', v_old_status;
  END IF;

  IF NOT public.is_valid_recommendation_transition(v_old_status, p_new_status) THEN
    RAISE EXCEPTION 'Invalid status transition from "%" to "%".', v_old_status, p_new_status;
  END IF;

  -- 6. Prepare user decision notes
  v_dismissed_reason := v_rec.dismissed_reason;
  v_completed_notes := v_rec.completed_notes;

  IF p_new_status = 'dismissed' THEN
    v_dismissed_reason := pg_catalog.coalesce(p_notes, 'Dismissed by user');
  ELSIF p_new_status = 'completed' THEN
    v_completed_notes := pg_catalog.coalesce(p_notes, 'Completed by user');
  ELSIF p_new_status = 'pending' THEN
    -- Clear decision notes when restored to pending
    v_dismissed_reason := NULL;
    v_completed_notes := NULL;
  END IF;

  -- 7. Execute update with local transaction bypass for immutability trigger
  PERFORM pg_catalog.set_config('nexora.allow_status_update', 'true', true);

  UPDATE public.recommendations
  SET
    status = p_new_status,
    dismissed_reason = v_dismissed_reason,
    completed_notes = v_completed_notes,
    updated_at = pg_catalog.now()
  WHERE id = v_rec.id
  RETURNING * INTO v_rec;

  -- Close bypass guard immediately following authoritative update
  PERFORM pg_catalog.set_config('nexora.allow_status_update', 'false', true);

  -- 8. Insert authoritative lifecycle audit event in the same atomic transaction
  INSERT INTO public.recommendation_lifecycle_events (
    recommendation_id,
    business_id,
    from_status,
    to_status,
    actor_id,
    notes,
    created_at
  ) VALUES (
    v_rec.id,
    v_rec.business_id,
    v_old_status,
    p_new_status,
    v_actor_id,
    p_notes,
    pg_catalog.now()
  );

  RETURN v_rec;
END;
$$;

-- ============================================================================
-- 10. LIFECYCLE EVENT APPEND-ONLY IMMUTABILITY TRIGGER
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enforce_lifecycle_event_append_only()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Recommendation lifecycle events are strictly append-only audit records and cannot be updated or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS recommendation_lifecycle_events_no_update_delete ON public.recommendation_lifecycle_events;
CREATE TRIGGER recommendation_lifecycle_events_no_update_delete
  BEFORE UPDATE OR DELETE ON public.recommendation_lifecycle_events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_lifecycle_event_append_only();

-- ============================================================================
-- 11. IMMUTABILITY ENFORCEMENT TRIGGER FOR RECOMMENDATIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enforce_recommendation_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.business_id IS DISTINCT FROM OLD.business_id THEN
    RAISE EXCEPTION 'Immutable field business_id cannot be changed.';
  END IF;

  IF NEW.rule_id IS DISTINCT FROM OLD.rule_id THEN
    RAISE EXCEPTION 'Immutable field rule_id cannot be changed.';
  END IF;

  IF NEW.dedupe_key IS DISTINCT FROM OLD.dedupe_key THEN
    RAISE EXCEPTION 'Immutable field dedupe_key cannot be changed.';
  END IF;

  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Immutable field created_at cannot be changed.';
  END IF;

  -- Enforce that status, dismissed_reason, and completed_notes can only be modified via transition_recommendation_status()
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.dismissed_reason IS DISTINCT FROM OLD.dismissed_reason
     OR NEW.completed_notes IS DISTINCT FROM OLD.completed_notes THEN
    -- Direct application callers (authenticated/anon) must never update these columns directly
    IF current_user IN ('authenticated', 'anon')
       OR coalesce(auth.role(), current_user) IN ('authenticated', 'anon')
       OR auth.uid() IS NOT NULL THEN
      IF pg_catalog.current_setting('nexora.allow_status_update', true) IS DISTINCT FROM 'true' THEN
        RAISE EXCEPTION 'Recommendation status and lifecycle notes cannot be updated directly. Call transition_recommendation_status() instead.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS recommendations_enforce_immutability ON public.recommendations;
CREATE TRIGGER recommendations_enforce_immutability
  BEFORE UPDATE ON public.recommendations
  FOR EACH ROW EXECUTE FUNCTION public.enforce_recommendation_immutability();

-- ============================================================================
-- 12. UPDATED_AT TRIGGER
-- ============================================================================

DROP TRIGGER IF EXISTS recommendations_set_updated_at ON public.recommendations;
CREATE TRIGGER recommendations_set_updated_at
  BEFORE UPDATE ON public.recommendations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 13. ROLE GRANTS & PERMISSIONS (LEAST PRIVILEGE)
-- ============================================================================

-- Revoke direct mutation on lifecycle events entirely (append-only via transition function)
REVOKE ALL ON public.recommendation_lifecycle_events FROM PUBLIC;
REVOKE ALL ON public.recommendation_lifecycle_events FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.recommendation_lifecycle_events FROM authenticated;

-- Revoke all function execution privileges from PUBLIC and anon
REVOKE ALL ON FUNCTION public.transition_recommendation_status(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.transition_recommendation_status(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.transition_recommendation_status(uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.is_valid_recommendation_transition(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_valid_recommendation_transition(text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_valid_recommendation_transition(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.enforce_recommendation_immutability() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_lifecycle_event_append_only() FROM PUBLIC, anon, authenticated;

-- Column-Level Permissions on recommendations
REVOKE UPDATE ON public.recommendations FROM PUBLIC;
REVOKE UPDATE ON public.recommendations FROM anon;
REVOKE UPDATE ON public.recommendations FROM authenticated;

GRANT UPDATE (
  title,
  short_description,
  category,
  recommended_action,
  reasoning,
  priority,
  priority_score,
  confidence,
  potential_impact,
  impact_value,
  estimated_effort,
  affected_entities,
  evidence,
  updated_at,
  last_evaluated_at,
  expires_at,
  impact_level,
  effort
) ON public.recommendations TO authenticated;

-- ============================================================================
-- 14. EXPLICIT FUNCTION OWNERSHIP
-- ============================================================================

ALTER FUNCTION public.transition_recommendation_status(uuid, text, text) OWNER TO postgres;
ALTER FUNCTION public.is_valid_recommendation_transition(text, text) OWNER TO postgres;
ALTER FUNCTION public.enforce_recommendation_immutability() OWNER TO postgres;
ALTER FUNCTION public.enforce_lifecycle_event_append_only() OWNER TO postgres;
