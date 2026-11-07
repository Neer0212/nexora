-- Migration 0017: Decision Scenarios Table & RLS Policies (Phase 3D.3)
-- Enables workspace-scoped deterministic decision simulation persistence.

CREATE TABLE IF NOT EXISTS public.decision_scenarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  baseline_period text NOT NULL DEFAULT 'trailing_30d',
  baseline_snapshot jsonb NOT NULL,
  assumptions jsonb NOT NULL DEFAULT '{}'::jsonb,
  model_version text NOT NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  -- Constraints
  CONSTRAINT decision_scenarios_name_not_empty CHECK (char_length(trim(name)) > 0),
  CONSTRAINT decision_scenarios_baseline_period_check CHECK (baseline_period IN ('trailing_30d'))
);

-- Index for listing and sorting scenarios within a business workspace
CREATE INDEX IF NOT EXISTS decision_scenarios_business_id_created_at_idx
  ON public.decision_scenarios(business_id, created_at DESC);

CREATE INDEX IF NOT EXISTS decision_scenarios_created_by_idx
  ON public.decision_scenarios(created_by);

-- Enable Row Level Security
ALTER TABLE public.decision_scenarios ENABLE ROW LEVEL SECURITY;

-- 1. SELECT Policy: Members can view scenarios for their business workspace
CREATE POLICY "members can view decision scenarios"
ON public.decision_scenarios
FOR SELECT
TO authenticated
USING (
  public.is_business_member(business_id)
);

-- 2. INSERT Policy: Members can insert scenarios for their business workspace
CREATE POLICY "members can insert decision scenarios"
ON public.decision_scenarios
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_business_member(business_id)
  AND (created_by IS NULL OR created_by = auth.uid())
);

-- 3. UPDATE Policy: Members can update scenarios in their business workspace
CREATE POLICY "members can update decision scenarios"
ON public.decision_scenarios
FOR UPDATE
TO authenticated
USING (
  public.is_business_member(business_id)
)
WITH CHECK (
  public.is_business_member(business_id)
);

-- 4. DELETE Policy: Members can delete scenarios in their business workspace
CREATE POLICY "members can delete decision scenarios"
ON public.decision_scenarios
FOR DELETE
TO authenticated
USING (
  public.is_business_member(business_id)
);

-- 5. Immutability Enforcement Trigger:
-- Guarantees that neither business_id, created_by, baseline_snapshot,
-- baseline_period, nor model_version can ever be mutated after creation.
-- Any direct update attempt to reassign or nullify created_by is strictly rejected.
CREATE OR REPLACE FUNCTION public.enforce_decision_scenario_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.business_id IS DISTINCT FROM OLD.business_id THEN
    RAISE EXCEPTION 'Immutable field business_id cannot be changed.';
  END IF;

  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Immutable field created_by cannot be changed.';
  END IF;

  IF NEW.baseline_snapshot IS DISTINCT FROM OLD.baseline_snapshot THEN
    RAISE EXCEPTION 'Immutable field baseline_snapshot cannot be changed.';
  END IF;

  IF NEW.baseline_period IS DISTINCT FROM OLD.baseline_period THEN
    RAISE EXCEPTION 'Immutable field baseline_period cannot be changed.';
  END IF;

  IF NEW.model_version IS DISTINCT FROM OLD.model_version THEN
    RAISE EXCEPTION 'Immutable field model_version cannot be changed.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER decision_scenarios_enforce_immutability
  BEFORE UPDATE ON public.decision_scenarios
  FOR EACH ROW EXECUTE FUNCTION public.enforce_decision_scenario_immutability();

-- 6. Column-Level Permissions (Least Privilege):
-- Revoke all table-level UPDATE privileges on decision_scenarios from authenticated and anon roles,
-- then explicitly grant UPDATE only on the mutable columns (name, description, assumptions).
-- Direct UPDATE on immutable columns (business_id, created_by, baseline_snapshot, baseline_period, model_version)
-- is rejected at the PostgreSQL SQL parser / privilege checking boundary before triggers execute.
-- Note: PostgreSQL executes foreign key referential actions (such as ON DELETE SET NULL)
-- with table-owner / superuser system privileges, allowing referential integrity to proceed cleanly.
REVOKE UPDATE ON public.decision_scenarios FROM authenticated, anon;
GRANT UPDATE (name, description, assumptions) ON public.decision_scenarios TO authenticated;

-- 7. Updated at trigger
CREATE TRIGGER decision_scenarios_set_updated_at
  BEFORE UPDATE ON public.decision_scenarios
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- 8. Explicit Function Ownership
ALTER FUNCTION public.enforce_decision_scenario_immutability() OWNER TO postgres;
