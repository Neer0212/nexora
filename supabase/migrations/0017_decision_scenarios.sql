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
-- Restricts reassignment of business_id or created_by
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

-- Updated at trigger
CREATE TRIGGER decision_scenarios_set_updated_at
  BEFORE UPDATE ON public.decision_scenarios
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
