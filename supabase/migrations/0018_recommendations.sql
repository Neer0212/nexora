-- Migration 0018: Recommendations & Lifecycle Events Tables & RLS Policies (Phase 3E)
-- Enables evidence-driven deterministic business recommendations and audit trails.

-- 1. Recommendations Table
CREATE TABLE IF NOT EXISTS public.recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  rule_id text NOT NULL,
  rule_version text NOT NULL DEFAULT '1.0.0',
  dedupe_key text NOT NULL,
  title text NOT NULL,
  short_description text NOT NULL,
  category text NOT NULL CHECK (category IN ('revenue', 'inventory', 'supplier', 'expense', 'operations', 'customer')),
  recommended_action text NOT NULL,
  reasoning text NOT NULL,
  priority text NOT NULL CHECK (priority IN ('critical', 'high', 'medium', 'low')),
  priority_score numeric(5,2) NOT NULL,
  confidence numeric(5,2) NOT NULL,
  potential_impact text NOT NULL,
  impact_value numeric(14,2),
  estimated_effort text NOT NULL CHECK (estimated_effort IN ('low', 'medium', 'high')),
  affected_entities jsonb NOT NULL DEFAULT '[]'::jsonb,
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'in_progress', 'completed', 'dismissed', 'expired')),
  dismissed_reason text,
  completed_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_evaluated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,

  -- Constraints
  CONSTRAINT recommendations_business_dedupe_key_unique UNIQUE (business_id, dedupe_key),
  CONSTRAINT recommendations_id_business_id_unique UNIQUE (id, business_id),
  CONSTRAINT recommendations_title_not_empty CHECK (char_length(trim(title)) > 0)
);

-- Indexes for listing, filtering, and scoring recommendations within a business workspace
CREATE INDEX IF NOT EXISTS recommendations_business_status_score_idx
  ON public.recommendations(business_id, status, priority_score DESC);

CREATE INDEX IF NOT EXISTS recommendations_business_category_idx
  ON public.recommendations(business_id, category);

-- 2. Recommendation Lifecycle Events Table (Audit Trail)
CREATE TABLE IF NOT EXISTS public.recommendation_lifecycle_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recommendation_id uuid NOT NULL,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  from_status text NOT NULL CHECK (from_status IN ('pending', 'accepted', 'in_progress', 'completed', 'dismissed', 'expired')),
  to_status text NOT NULL CHECK (to_status IN ('pending', 'accepted', 'in_progress', 'completed', 'dismissed', 'expired')),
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

-- 3. Enable Row Level Security
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendation_lifecycle_events ENABLE ROW LEVEL SECURITY;

-- 4. Recommendations RLS Policies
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

-- 5. Lifecycle Events RLS Policies
-- Members can view lifecycle events for their business workspace.
-- Direct INSERT, UPDATE, and DELETE are strictly REVOKED from application roles.
-- Audit events are generated exclusively through the atomic transition_recommendation_status() function.
CREATE POLICY "members can view recommendation lifecycle events"
ON public.recommendation_lifecycle_events
FOR SELECT
TO authenticated
USING (
  public.is_business_member(business_id)
);

-- 6. Authoritative Status Transition State Machine Helper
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
    WHEN p_from = 'pending' AND p_to IN ('accepted', 'in_progress', 'dismissed', 'expired') THEN true
    WHEN p_from = 'accepted' AND p_to IN ('in_progress', 'completed', 'dismissed', 'pending') THEN true
    WHEN p_from = 'in_progress' AND p_to IN ('completed', 'dismissed', 'accepted', 'pending') THEN true
    WHEN p_from = 'completed' AND p_to IN ('pending', 'in_progress') THEN true
    WHEN p_from = 'dismissed' AND p_to = 'pending' THEN true
    WHEN p_from = 'expired' AND p_to = 'pending' THEN true
    ELSE false
  END;
$$;

-- 7. Database-Authoritative Atomic Status Transition Function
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

-- 8. Lifecycle Event Append-Only Immutability Trigger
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

CREATE TRIGGER recommendation_lifecycle_events_no_update_delete
  BEFORE UPDATE OR DELETE ON public.recommendation_lifecycle_events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_lifecycle_event_append_only();

-- 9. Immutability Enforcement Trigger for recommendations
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
      RAISE EXCEPTION 'Recommendation status and lifecycle notes cannot be updated directly. Call transition_recommendation_status() instead.';
    END IF;

    -- In addition, verify that the caller is executing within transition_recommendation_status() via transaction guard
    IF pg_catalog.current_setting('nexora.allow_status_update', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Recommendation status and lifecycle notes cannot be updated directly. Call transition_recommendation_status() instead.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER recommendations_enforce_immutability
  BEFORE UPDATE ON public.recommendations
  FOR EACH ROW EXECUTE FUNCTION public.enforce_recommendation_immutability();

-- 10. Role Grants & Permissions (Least Privilege):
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
-- Strictly revoke UPDATE on recommendations table from all roles, then grant only non-lifecycle fields to authenticated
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
  expires_at
) ON public.recommendations TO authenticated;

-- 11. Updated at trigger
CREATE TRIGGER recommendations_set_updated_at
  BEFORE UPDATE ON public.recommendations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- 12. Explicit Function Ownership
ALTER FUNCTION public.transition_recommendation_status(uuid, text, text) OWNER TO postgres;
ALTER FUNCTION public.is_valid_recommendation_transition(text, text) OWNER TO postgres;
ALTER FUNCTION public.enforce_recommendation_immutability() OWNER TO postgres;
ALTER FUNCTION public.enforce_lifecycle_event_append_only() OWNER TO postgres;
