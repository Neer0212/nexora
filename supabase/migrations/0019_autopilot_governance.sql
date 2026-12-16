-- Migration 0019: Autopilot Governance, Simulated Execution & Audit Trail (Phase 3G)
-- Enables workspace-scoped action governance, simulated operations, and immutable audit trails.

-- 1. Autopilot Actions Table
CREATE TABLE IF NOT EXISTS public.autopilot_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  recommendation_id uuid REFERENCES public.recommendations(id) ON DELETE SET NULL,
  scenario_id uuid REFERENCES public.decision_scenarios(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text NOT NULL,
  domain text NOT NULL CHECK (domain IN ('revenue', 'inventory', 'supplier', 'expense', 'operations', 'customer')),
  action_type text NOT NULL CHECK (action_type IN ('inventory_reorder', 'supplier_terms_adjustment', 'expense_budget_cap', 'pricing_adjustment', 'customer_outreach', 'general_investigation')),
  entity_type text NOT NULL CHECK (entity_type IN ('product', 'supplier', 'customer', 'expense_category', 'general')),
  entity_id text,
  entity_name text,
  priority text NOT NULL CHECK (priority IN ('critical', 'high', 'medium', 'low')),
  priority_score numeric(5,2) NOT NULL,
  confidence numeric(5,2) NOT NULL,
  expected_impact text NOT NULL,
  impact_value numeric(14,2),
  evidence_summary text NOT NULL,
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('pending_approval', 'approved', 'simulated', 'rejected', 'cancelled')),
  approval_status text NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected', 'cancelled')),
  execution_status text NOT NULL DEFAULT 'not_started' CHECK (execution_status IN ('not_started', 'simulated', 'failed')),
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  rejection_reason text,
  simulation_parameters jsonb,
  simulation_result jsonb,
  simulated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  -- Constraints
  CONSTRAINT autopilot_actions_id_business_id_unique UNIQUE (id, business_id),
  CONSTRAINT autopilot_actions_title_not_empty CHECK (char_length(trim(title)) > 0)
);

-- Indexes for listing and filtering actions within a business workspace
CREATE INDEX IF NOT EXISTS autopilot_actions_business_status_idx
  ON public.autopilot_actions(business_id, status, priority_score DESC);

CREATE INDEX IF NOT EXISTS autopilot_actions_business_domain_idx
  ON public.autopilot_actions(business_id, domain);

CREATE INDEX IF NOT EXISTS autopilot_actions_recommendation_idx
  ON public.autopilot_actions(recommendation_id);

-- 2. Autopilot Action Events Table (Append-Only Audit Trail)
CREATE TABLE IF NOT EXISTS public.autopilot_action_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action_id uuid NOT NULL,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('action_proposed', 'approval_granted', 'action_rejected', 'simulation_started', 'simulation_completed', 'action_cancelled', 'action_reopened')),
  from_status text CHECK (from_status IS NULL OR from_status IN ('pending_approval', 'approved', 'simulated', 'rejected', 'cancelled')),
  to_status text NOT NULL CHECK (to_status IN ('pending_approval', 'approved', 'simulated', 'rejected', 'cancelled')),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),

  -- Composite Foreign Key: Guarantees audit event cannot point to an action belonging to another business
  CONSTRAINT autopilot_action_events_action_biz_fkey
    FOREIGN KEY (action_id, business_id)
    REFERENCES public.autopilot_actions(id, business_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS autopilot_action_events_action_idx
  ON public.autopilot_action_events(action_id, created_at DESC);

CREATE INDEX IF NOT EXISTS autopilot_action_events_business_idx
  ON public.autopilot_action_events(business_id);

-- 3. Enable Row Level Security
ALTER TABLE public.autopilot_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autopilot_action_events ENABLE ROW LEVEL SECURITY;

-- 4. Autopilot Actions RLS Policies
CREATE POLICY "members can view autopilot actions"
ON public.autopilot_actions
FOR SELECT
TO authenticated
USING (
  public.is_business_member(business_id)
);

CREATE POLICY "members can insert autopilot actions"
ON public.autopilot_actions
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_business_member(business_id)
  AND status = 'pending_approval'
  AND approval_status = 'pending'
  AND execution_status = 'not_started'
  AND approved_by IS NULL
  AND approved_at IS NULL
  AND rejection_reason IS NULL
  AND simulation_result IS NULL
  AND simulated_at IS NULL
);

CREATE POLICY "members can update autopilot actions"
ON public.autopilot_actions
FOR UPDATE
TO authenticated
USING (
  public.is_business_member(business_id)
)
WITH CHECK (
  public.is_business_member(business_id)
);

CREATE POLICY "members can delete autopilot actions"
ON public.autopilot_actions
FOR DELETE
TO authenticated
USING (
  public.is_business_member(business_id)
);

-- 5. Autopilot Action Events RLS Policies
-- Members can view audit events for their business workspace.
-- Direct INSERT, UPDATE, and DELETE are strictly REVOKED from application roles.
CREATE POLICY "members can view autopilot action events"
ON public.autopilot_action_events
FOR SELECT
TO authenticated
USING (
  public.is_business_member(business_id)
);

-- 6. Authoritative Status Transition State Machine Helper
CREATE OR REPLACE FUNCTION public.is_valid_autopilot_action_transition(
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
    WHEN p_from = 'pending_approval' AND p_to IN ('approved', 'rejected') THEN true
    WHEN p_from = 'approved' AND p_to IN ('simulated', 'cancelled') THEN true
    WHEN p_from = 'simulated' AND p_to IN ('cancelled', 'approved', 'pending_approval') THEN true
    WHEN p_from = 'rejected' AND p_to = 'pending_approval' THEN true
    WHEN p_from = 'cancelled' AND p_to = 'pending_approval' THEN true
    ELSE false
  END;
$$;

-- 7. Database-Authoritative Atomic Status Transition Function
CREATE OR REPLACE FUNCTION public.transition_autopilot_action_status(
  p_action_id uuid,
  p_new_status text,
  p_notes text DEFAULT NULL,
  p_simulation_params jsonb DEFAULT NULL,
  p_simulation_result jsonb DEFAULT NULL
)
RETURNS public.autopilot_actions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_action public.autopilot_actions;
  v_actor_id uuid;
  v_old_status text;
  v_event_type text;
  v_approval_status text;
  v_execution_status text;
  v_approved_by uuid;
  v_approved_at timestamptz;
  v_rejection_reason text;
  v_simulated_at timestamptz;
BEGIN
  -- 1. Validate authenticated caller
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  -- 2. Validate input status domain
  IF p_new_status NOT IN ('pending_approval', 'approved', 'simulated', 'rejected', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid status domain: %', p_new_status;
  END IF;

  -- 3. Lock action row to prevent concurrent race conditions
  SELECT * INTO v_action
  FROM public.autopilot_actions
  WHERE id = p_action_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Autopilot action not found.';
  END IF;

  -- 4. Validate workspace business membership
  IF NOT public.is_business_member(v_action.business_id) THEN
    RAISE EXCEPTION 'Access denied to action workspace.';
  END IF;

  -- 5. Capture authoritative current status and validate transition
  v_old_status := v_action.status;
  IF v_old_status = p_new_status THEN
    RAISE EXCEPTION 'Action is already in status "%". No state transition occurred.', v_old_status;
  END IF;

  IF NOT public.is_valid_autopilot_action_transition(v_old_status, p_new_status) THEN
    RAISE EXCEPTION 'Invalid status transition from "%" to "%".', v_old_status, p_new_status;
  END IF;

  -- 6. Derive secondary statuses and event types
  v_approval_status := v_action.approval_status;
  v_execution_status := v_action.execution_status;
  v_approved_by := v_action.approved_by;
  v_approved_at := v_action.approved_at;
  v_rejection_reason := v_action.rejection_reason;
  v_simulated_at := v_action.simulated_at;

  IF p_new_status = 'approved' THEN
    v_approval_status := 'approved';
    v_approved_by := v_actor_id;
    v_approved_at := pg_catalog.now();
    v_event_type := 'approval_granted';
    v_rejection_reason := NULL;
  ELSIF p_new_status = 'rejected' THEN
    v_approval_status := 'rejected';
    v_rejection_reason := pg_catalog.coalesce(p_notes, 'Rejected by authorized member');
    v_event_type := 'action_rejected';
  ELSIF p_new_status = 'simulated' THEN
    v_execution_status := 'simulated';
    v_simulated_at := pg_catalog.now();
    v_event_type := 'simulation_completed';
  ELSIF p_new_status = 'cancelled' THEN
    v_approval_status := 'cancelled';
    v_event_type := 'action_cancelled';
  ELSIF p_new_status = 'pending_approval' THEN
    v_approval_status := 'pending';
    v_execution_status := 'not_started';
    v_approved_by := NULL;
    v_approved_at := NULL;
    v_rejection_reason := NULL;
    v_event_type := 'action_reopened';
  END IF;

  -- 7. Execute update with local transaction bypass for immutability trigger
  PERFORM pg_catalog.set_config('nexora.allow_autopilot_status_update', 'true', true);

  UPDATE public.autopilot_actions
  SET
    status = p_new_status,
    approval_status = v_approval_status,
    execution_status = v_execution_status,
    approved_by = v_approved_by,
    approved_at = v_approved_at,
    rejection_reason = v_rejection_reason,
    simulation_parameters = coalesce(p_simulation_params, v_action.simulation_parameters),
    simulation_result = coalesce(p_simulation_result, v_action.simulation_result),
    simulated_at = v_simulated_at,
    updated_at = pg_catalog.now()
  WHERE id = v_action.id
  RETURNING * INTO v_action;

  -- Close bypass guard immediately following authoritative update
  PERFORM pg_catalog.set_config('nexora.allow_autopilot_status_update', 'false', true);

  -- 8. Insert authoritative lifecycle audit event in the same atomic transaction
  INSERT INTO public.autopilot_action_events (
    action_id,
    business_id,
    event_type,
    from_status,
    to_status,
    actor_id,
    notes,
    metadata,
    created_at
  ) VALUES (
    v_action.id,
    v_action.business_id,
    v_event_type,
    v_old_status,
    p_new_status,
    v_actor_id,
    p_notes,
    jsonb_build_object(
      'simulation_disclaimer', 'Simulated Projection — No Actual Business Data Modified',
      'simulation_params', p_simulation_params
    ),
    pg_catalog.now()
  );

  RETURN v_action;
END;
$$;

-- 8. Lifecycle Event Append-Only Immutability Trigger
CREATE OR REPLACE FUNCTION public.enforce_autopilot_action_event_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Autopilot action events are strictly append-only audit records and cannot be updated or deleted.';
END;
$$;

CREATE TRIGGER autopilot_action_events_no_update_delete
  BEFORE UPDATE OR DELETE ON public.autopilot_action_events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_autopilot_action_event_append_only();

-- 9. Immutability Enforcement Trigger for autopilot_actions
-- Executed as SECURITY INVOKER so current_user reflects the actual caller
CREATE OR REPLACE FUNCTION public.enforce_autopilot_action_immutability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.business_id IS DISTINCT FROM OLD.business_id THEN
    RAISE EXCEPTION 'Immutable field business_id cannot be changed.';
  END IF;

  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Immutable field created_at cannot be changed.';
  END IF;

  -- Enforce that status, approval_status, execution_status, simulation_result, and audit fields
  -- can only be modified via transition_autopilot_action_status()
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.approval_status IS DISTINCT FROM OLD.approval_status
     OR NEW.execution_status IS DISTINCT FROM OLD.execution_status
     OR NEW.approved_by IS DISTINCT FROM OLD.approved_by
     OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
     OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
     OR NEW.simulated_at IS DISTINCT FROM OLD.simulated_at THEN
    -- Direct application callers (authenticated/anon) must never update these columns directly
    IF current_user IN ('authenticated', 'anon')
       OR coalesce(auth.role(), current_user) IN ('authenticated', 'anon')
       OR auth.uid() IS NOT NULL THEN
      IF pg_catalog.current_setting('nexora.allow_autopilot_status_update', true) IS DISTINCT FROM 'true' THEN
        RAISE EXCEPTION 'Action governance status and execution audit columns cannot be updated directly. Call transition_autopilot_action_status() instead.';
      END IF;
    END IF;

    -- In addition, verify that the caller is executing within transition_autopilot_action_status() via transaction guard
    IF pg_catalog.current_setting('nexora.allow_autopilot_status_update', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Action governance status and execution audit columns cannot be updated directly. Call transition_autopilot_action_status() instead.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER autopilot_actions_enforce_immutability
  BEFORE UPDATE ON public.autopilot_actions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_autopilot_action_immutability();

-- 10. Role Grants & Permissions (Least Privilege):
-- Revoke direct mutation on audit events entirely (append-only via transition function)
REVOKE ALL ON public.autopilot_action_events FROM PUBLIC;
REVOKE ALL ON public.autopilot_action_events FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.autopilot_action_events FROM authenticated;

-- Revoke all function execution privileges from PUBLIC and anon
REVOKE ALL ON FUNCTION public.transition_autopilot_action_status(uuid, text, text, jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.transition_autopilot_action_status(uuid, text, text, jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.transition_autopilot_action_status(uuid, text, text, jsonb, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.is_valid_autopilot_action_transition(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_valid_autopilot_action_transition(text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_valid_autopilot_action_transition(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.enforce_autopilot_action_immutability() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_autopilot_action_event_append_only() FROM PUBLIC, anon, authenticated;

-- Column-Level Permissions on autopilot_actions
-- Strictly revoke UPDATE on autopilot_actions table from all roles, then grant only non-governance fields to authenticated
REVOKE UPDATE ON public.autopilot_actions FROM PUBLIC;
REVOKE UPDATE ON public.autopilot_actions FROM anon;
REVOKE UPDATE ON public.autopilot_actions FROM authenticated;

GRANT UPDATE (
  title,
  description,
  simulation_parameters,
  updated_at
) ON public.autopilot_actions TO authenticated;

-- 11. Initial State Enforcement Trigger for autopilot_actions
-- Executed as SECURITY INVOKER so caller identity (authenticated/anon) is preserved accurately
CREATE OR REPLACE FUNCTION public.enforce_autopilot_action_initial_state()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  -- Direct application callers (authenticated/anon) must always propose actions in pending_approval status
  IF current_user IN ('authenticated', 'anon')
     OR coalesce(auth.role(), current_user) IN ('authenticated', 'anon')
     OR auth.uid() IS NOT NULL THEN
    IF NEW.status IS DISTINCT FROM 'pending_approval'
       OR NEW.approval_status IS DISTINCT FROM 'pending'
       OR NEW.execution_status IS DISTINCT FROM 'not_started'
       OR NEW.approved_by IS NOT NULL
       OR NEW.approved_at IS NOT NULL
       OR NEW.rejection_reason IS NOT NULL
       OR NEW.simulation_result IS NOT NULL
       OR NEW.simulated_at IS NOT NULL THEN
      RAISE EXCEPTION 'New autopilot actions must be proposed in "pending_approval" status and cannot be created with pre-approved or simulated state.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER autopilot_actions_enforce_initial_state
  BEFORE INSERT ON public.autopilot_actions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_autopilot_action_initial_state();

-- 12. Initial Proposal Event Trigger (Atomic Lifecycle Audit Event)
-- Atomically inserts the authoritative 'action_proposed' audit event upon creation
-- Executes as SECURITY DEFINER to bypass direct INSERT revocation on audit events
CREATE OR REPLACE FUNCTION public.record_autopilot_action_proposed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  INSERT INTO public.autopilot_action_events (
    action_id,
    business_id,
    event_type,
    from_status,
    to_status,
    actor_id,
    notes,
    metadata,
    created_at
  ) VALUES (
    NEW.id,
    NEW.business_id,
    'action_proposed',
    NULL,
    NEW.status,
    auth.uid(),
    'Proposed action derived from verified operational evidence.',
    jsonb_build_object(
      'domain', NEW.domain,
      'action_type', NEW.action_type,
      'priority', NEW.priority,
      'priority_score', NEW.priority_score,
      'confidence', NEW.confidence,
      'recommendation_id', NEW.recommendation_id,
      'scenario_id', NEW.scenario_id
    ),
    NEW.created_at
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER autopilot_actions_record_proposed_event
  AFTER INSERT ON public.autopilot_actions
  FOR EACH ROW EXECUTE FUNCTION public.record_autopilot_action_proposed();

REVOKE ALL ON FUNCTION public.enforce_autopilot_action_initial_state() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_autopilot_action_proposed() FROM PUBLIC, anon, authenticated;

-- 13. Updated at trigger
CREATE TRIGGER autopilot_actions_set_updated_at
  BEFORE UPDATE ON public.autopilot_actions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 14. Explicit Function Ownership (Locked to trusted administrative role)
ALTER FUNCTION public.transition_autopilot_action_status(uuid, text, text, jsonb, jsonb) OWNER TO postgres;
ALTER FUNCTION public.record_autopilot_action_proposed() OWNER TO postgres;
ALTER FUNCTION public.enforce_autopilot_action_initial_state() OWNER TO postgres;
ALTER FUNCTION public.enforce_autopilot_action_immutability() OWNER TO postgres;
ALTER FUNCTION public.enforce_autopilot_action_event_append_only() OWNER TO postgres;
ALTER FUNCTION public.is_valid_autopilot_action_transition(text, text) OWNER TO postgres;
