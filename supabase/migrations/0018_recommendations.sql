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
CREATE POLICY "members can view recommendation lifecycle events"
ON public.recommendation_lifecycle_events
FOR SELECT
TO authenticated
USING (
  public.is_business_member(business_id)
);

CREATE POLICY "members can insert recommendation lifecycle events"
ON public.recommendation_lifecycle_events
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_business_member(business_id)
  AND (actor_id IS NULL OR actor_id = auth.uid())
);

-- 6. Lifecycle Event Authoritative Insert Enforcement Trigger
CREATE OR REPLACE FUNCTION public.enforce_lifecycle_event_insert_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rec_status text;
BEGIN
  -- Enforce database-authoritative actor_id (cannot spoof another user)
  IF auth.uid() IS NOT NULL THEN
    IF NEW.actor_id IS NOT NULL AND NEW.actor_id <> auth.uid() THEN
      RAISE EXCEPTION 'Cannot spoof actor_id: event actor must match authenticated user identity.';
    END IF;
    NEW.actor_id := auth.uid();
  END IF;

  -- Force server-authoritative timestamp
  NEW.created_at := now();

  -- Verify recommendation exists and matches the event transition
  SELECT status INTO v_rec_status
  FROM public.recommendations
  WHERE id = NEW.recommendation_id AND business_id = NEW.business_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced recommendation not found in business workspace.';
  END IF;

  -- Audit event to_status must match the recommendation status
  IF v_rec_status <> NEW.to_status THEN
    RAISE EXCEPTION 'Lifecycle event to_status (%) does not match current recommendation status (%).', NEW.to_status, v_rec_status;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER recommendation_lifecycle_events_before_insert
  BEFORE INSERT ON public.recommendation_lifecycle_events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_lifecycle_event_insert_integrity();

-- 7. Lifecycle Event Append-Only Immutability Trigger
CREATE OR REPLACE FUNCTION public.enforce_lifecycle_event_append_only()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Recommendation lifecycle events are strictly append-only audit records and cannot be updated or deleted.';
END;
$$;

CREATE TRIGGER recommendation_lifecycle_events_no_update_delete
  BEFORE UPDATE OR DELETE ON public.recommendation_lifecycle_events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_lifecycle_event_append_only();

-- 8. Immutability Enforcement Trigger for recommendations
CREATE OR REPLACE FUNCTION public.enforce_recommendation_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

  RETURN NEW;
END;
$$;

CREATE TRIGGER recommendations_enforce_immutability
  BEFORE UPDATE ON public.recommendations
  FOR EACH ROW EXECUTE FUNCTION public.enforce_recommendation_immutability();

-- 9. Column-Level Permissions (Least Privilege):
REVOKE UPDATE ON public.recommendations FROM authenticated, anon;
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
  status,
  dismissed_reason,
  completed_notes,
  updated_at,
  last_evaluated_at,
  expires_at
) ON public.recommendations TO authenticated;

-- Lifecycle events are strictly append-only
REVOKE UPDATE, DELETE ON public.recommendation_lifecycle_events FROM authenticated, anon;

-- 10. Updated at trigger
CREATE TRIGGER recommendations_set_updated_at
  BEFORE UPDATE ON public.recommendations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
