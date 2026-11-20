-- Phase 2.5: source refresh and proposal persistence without direct lifecycle writes.
-- Requires 0022/0023; preserves all historical decisions and evidence.
ALTER TABLE public.autopilot_actions ALTER COLUMN confidence DROP NOT NULL;
-- Abort rather than delete or merge duplicate historical proposals.
DO $$ DECLARE duplicate_ids text; BEGIN
  SELECT string_agg(id::text,', ') INTO duplicate_ids FROM public.autopilot_actions
  WHERE (business_id,recommendation_id,action_type) IN (
    SELECT business_id,recommendation_id,action_type FROM public.autopilot_actions
    WHERE recommendation_id IS NOT NULL GROUP BY business_id,recommendation_id,action_type HAVING count(*)>1);
  IF duplicate_ids IS NOT NULL THEN RAISE EXCEPTION 'Duplicate proposals require explicit historical review' USING DETAIL=duplicate_ids; END IF;
END $$;
CREATE UNIQUE INDEX autopilot_proposal_identity ON public.autopilot_actions(business_id,recommendation_id,action_type) WHERE recommendation_id IS NOT NULL;

CREATE FUNCTION public.enforce_recommendation_initial_state() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM 'pending' OR NEW.dismissed_reason IS NOT NULL OR NEW.completed_notes IS NOT NULL THEN
    RAISE EXCEPTION 'New recommendations must start pending without lifecycle notes';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_recommendation_initial_state() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER recommendations_initial_state BEFORE INSERT ON public.recommendations
  FOR EACH ROW EXECUTE FUNCTION public.enforce_recommendation_initial_state();

CREATE FUNCTION public.refresh_recommendations(p_business_id uuid,p_recommendations jsonb)
RETURNS SETOF public.recommendations LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE r jsonb; k text; old public.recommendations; score numeric; confidence numeric; impact numeric;
BEGIN
  PERFORM public.nexora_require_permission(p_business_id,'governance.manage');
  IF jsonb_typeof(p_recommendations) IS DISTINCT FROM 'array' OR jsonb_array_length(p_recommendations)>500 THEN RAISE EXCEPTION 'Invalid recommendation batch'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_business_id::text || ':recommendation_refresh',0));
  IF (SELECT count(*) FROM jsonb_array_elements(p_recommendations))<>(SELECT count(DISTINCT value->>'dedupe_key') FROM jsonb_array_elements(p_recommendations)) THEN RAISE EXCEPTION 'Duplicate recommendation key'; END IF;
  FOR r IN SELECT value FROM jsonb_array_elements(p_recommendations) LOOP
    IF jsonb_typeof(r) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid recommendation'; END IF;
    FOR k IN SELECT jsonb_object_keys(r) LOOP
      IF k NOT IN ('rule_id','rule_version','dedupe_key','title','short_description','category','recommended_action',
        'reasoning','priority','priority_score','confidence','potential_impact','impact_value','estimated_effort','affected_entities','evidence') THEN
        RAISE EXCEPTION 'Lifecycle or unsupported field in refresh: %',k;
      END IF;
    END LOOP;
    IF btrim(coalesce(r->>'rule_id',''))='' OR btrim(coalesce(r->>'dedupe_key',''))='' OR btrim(coalesce(r->>'title',''))='' THEN RAISE EXCEPTION 'Recommendation identity and title are required'; END IF;
    IF jsonb_typeof(r->'affected_entities') IS DISTINCT FROM 'array' OR jsonb_typeof(r->'evidence') NOT IN ('object','array') OR r->'evidence' IS NULL THEN RAISE EXCEPTION 'Invalid recommendation evidence'; END IF;
    score:=public.nexora_json_number(r,'priority_score',0,100,2);
    confidence:=NULL; impact:=NULL;
    IF r->'confidence' IS NOT NULL AND r->'confidence'<>'null'::jsonb THEN confidence:=public.nexora_json_number(r,'confidence',0,100,2); END IF;
    IF r->'impact_value' IS NOT NULL AND r->'impact_value'<>'null'::jsonb THEN impact:=public.nexora_json_number(r,'impact_value',-999999999999.99,999999999999.99,2); END IF;
    SELECT * INTO old FROM public.recommendations WHERE business_id=p_business_id AND dedupe_key=r->>'dedupe_key' FOR UPDATE;
    IF FOUND AND old.rule_id IS DISTINCT FROM r->>'rule_id' THEN RAISE EXCEPTION 'Recommendation rule identity cannot change'; END IF;
    INSERT INTO public.recommendations(business_id,rule_id,rule_version,dedupe_key,title,short_description,category,recommended_action,
      reasoning,priority,priority_score,confidence,potential_impact,impact_value,estimated_effort,affected_entities,evidence,status)
    VALUES(p_business_id,r->>'rule_id',coalesce(r->>'rule_version','1.0.0'),r->>'dedupe_key',r->>'title',coalesce(r->>'short_description',''),
      r->>'category',coalesce(r->>'recommended_action',''),coalesce(r->>'reasoning',''),r->>'priority',score,confidence,
      coalesce(r->>'potential_impact',''),impact,r->>'estimated_effort',r->'affected_entities',r->'evidence','pending')
    ON CONFLICT (business_id,dedupe_key) DO UPDATE SET
      rule_version=excluded.rule_version,title=excluded.title,short_description=excluded.short_description,category=excluded.category,recommended_action=excluded.recommended_action,
      reasoning=excluded.reasoning,priority=excluded.priority,priority_score=excluded.priority_score,
      confidence=CASE WHEN recommendations.confidence IS NULL THEN NULL ELSE excluded.confidence END,
      potential_impact=excluded.potential_impact,impact_value=excluded.impact_value,estimated_effort=excluded.estimated_effort,
      affected_entities=excluded.affected_entities,
      evidence=CASE WHEN jsonb_typeof(recommendations.evidence)='object' THEN recommendations.evidence ELSE excluded.evidence END,
      last_evaluated_at=now(),updated_at=now();
  END LOOP;
  RETURN QUERY SELECT * FROM public.recommendations WHERE business_id=p_business_id ORDER BY priority_score DESC,id;
END $$;
REVOKE ALL ON FUNCTION public.refresh_recommendations(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.refresh_recommendations(uuid,jsonb) TO authenticated;

CREATE FUNCTION public.propose_autopilot_actions(p_business_id uuid,p_proposals jsonb)
RETURNS SETOF public.autopilot_actions LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE p jsonb; r public.recommendations; k text; scenario uuid; domain text; kind text;
BEGIN
  PERFORM public.nexora_require_permission(p_business_id,'governance.manage');
  IF jsonb_typeof(p_proposals) IS DISTINCT FROM 'array' OR jsonb_array_length(p_proposals)>500 THEN RAISE EXCEPTION 'Invalid proposal batch'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_business_id::text || ':autopilot_propose',0));
  FOR p IN SELECT value FROM jsonb_array_elements(p_proposals) LOOP
    IF jsonb_typeof(p) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid proposal'; END IF;
    FOR k IN SELECT jsonb_object_keys(p) LOOP
      IF k NOT IN ('recommendation_id','scenario_id','action_type','simulation_parameters') THEN RAISE EXCEPTION 'Unsupported proposal field: %',k; END IF;
    END LOOP;
    SELECT * INTO r FROM public.recommendations WHERE id=(p->>'recommendation_id')::uuid AND business_id=p_business_id FOR SHARE;
    IF NOT FOUND OR r.status NOT IN ('pending','accepted','in_progress','new','reviewed') THEN RAISE EXCEPTION 'Active recommendation not found in workspace'; END IF;
    scenario:=NULLIF(p->>'scenario_id','')::uuid;
    IF scenario IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.decision_scenarios WHERE id=scenario AND business_id=p_business_id) THEN RAISE EXCEPTION 'Scenario not found in workspace'; END IF;
    domain:=CASE r.category WHEN 'pricing' THEN 'revenue' WHEN 'marketing' THEN 'customer' WHEN 'staffing' THEN 'operations' ELSE r.category END;
    kind:=p->>'action_type';
    IF kind IS NULL OR kind NOT IN ('inventory_reorder','supplier_terms_adjustment','expense_budget_cap','pricing_adjustment','customer_outreach','general_investigation') THEN RAISE EXCEPTION 'Invalid proposal action type'; END IF;
    IF kind IS DISTINCT FROM (CASE r.category
      WHEN 'inventory' THEN 'inventory_reorder' WHEN 'supplier' THEN 'supplier_terms_adjustment'
      WHEN 'expense' THEN 'expense_budget_cap' WHEN 'revenue' THEN 'pricing_adjustment'
      WHEN 'pricing' THEN 'pricing_adjustment' WHEN 'customer' THEN 'customer_outreach'
      ELSE 'general_investigation' END) THEN RAISE EXCEPTION 'Proposal action type does not match recommendation'; END IF;
    IF p->'simulation_parameters' IS NOT NULL AND p->'simulation_parameters'<>'null'::jsonb
      AND (jsonb_typeof(p->'simulation_parameters') IS DISTINCT FROM 'object' OR p->'simulation_parameters'->>'type' IS DISTINCT FROM kind) THEN RAISE EXCEPTION 'Simulation parameters do not match action type'; END IF;
    INSERT INTO public.autopilot_actions(business_id,recommendation_id,scenario_id,title,description,domain,action_type,entity_type,entity_id,entity_name,
      priority,priority_score,confidence,expected_impact,impact_value,evidence_summary,evidence,simulation_parameters)
    VALUES(p_business_id,r.id,scenario,r.title,r.recommended_action,domain,kind,
      coalesce(r.affected_entities->0->>'type','general'),r.affected_entities->0->>'id',r.affected_entities->0->>'name',r.priority,r.priority_score,
      r.confidence,r.potential_impact,r.impact_value,r.reasoning,r.evidence,NULLIF(p->'simulation_parameters','null'::jsonb))
    ON CONFLICT (business_id,recommendation_id,action_type) WHERE recommendation_id IS NOT NULL DO NOTHING;
  END LOOP;
  RETURN QUERY SELECT * FROM public.autopilot_actions WHERE business_id=p_business_id ORDER BY priority_score DESC,id;
END $$;
REVOKE ALL ON FUNCTION public.propose_autopilot_actions(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.propose_autopilot_actions(uuid,jsonb) TO authenticated;

-- Preserve historical event text verbatim; new events describe provenance without
-- claiming legacy evidence or operator assumptions were independently verified.
CREATE OR REPLACE FUNCTION public.record_autopilot_action_proposed()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  INSERT INTO public.autopilot_action_events(action_id,business_id,event_type,from_status,to_status,actor_id,notes,metadata,created_at)
  VALUES(NEW.id,NEW.business_id,'action_proposed',NULL,NEW.status,auth.uid(),
    'Proposal persisted from a workspace recommendation; evidence and assumptions require review.',
    jsonb_build_object('domain',NEW.domain,'action_type',NEW.action_type,'priority',NEW.priority,
      'priority_score',NEW.priority_score,'confidence',NEW.confidence,'recommendation_id',NEW.recommendation_id,'scenario_id',NEW.scenario_id),NEW.created_at);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.record_autopilot_action_proposed() FROM PUBLIC,anon,authenticated;
ALTER FUNCTION public.record_autopilot_action_proposed() OWNER TO postgres;

-- The complete transition replacements below retain the existing audit/state-machine logic.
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

  PERFORM public.nexora_require_permission(v_rec.business_id, 'governance.manage');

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
    v_dismissed_reason := coalesce(p_notes, 'Dismissed by user');
  ELSIF p_new_status = 'completed' THEN
    v_completed_notes := coalesce(p_notes, 'Completed by user');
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

  PERFORM public.nexora_require_permission(v_action.business_id, 'governance.manage');

  -- 5. Capture authoritative current status and validate transition
  v_old_status := v_action.status;
  IF v_old_status = p_new_status THEN
    RAISE EXCEPTION 'Action is already in status "%". No state transition occurred.', v_old_status;
  END IF;

  IF NOT public.is_valid_autopilot_action_transition(v_old_status, p_new_status) THEN
    RAISE EXCEPTION 'Invalid status transition from "%" to "%".', v_old_status, p_new_status;
  END IF;

  IF p_new_status = 'simulated' THEN
    IF p_simulation_params IS NULL OR p_simulation_result IS NULL
       OR p_simulation_params->>'type' IS DISTINCT FROM v_action.action_type
       OR p_simulation_result->'isSimulated' IS DISTINCT FROM 'true'::jsonb
       OR p_simulation_result->>'disclaimer' IS DISTINCT FROM 'Simulated Projection — No Actual Business Data Modified'
       OR jsonb_typeof(p_simulation_result->'projectedMetrics') IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'Explicit simulation assumptions and a labelled projection are required';
    END IF;
  ELSIF p_simulation_params IS NOT NULL OR p_simulation_result IS NOT NULL THEN
    RAISE EXCEPTION 'Simulation payload is allowed only on a simulated transition';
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
    v_execution_status := 'not_started';
    v_simulated_at := NULL;
    v_approved_by := v_actor_id;
    v_approved_at := pg_catalog.now();
    v_event_type := 'approval_granted';
    v_rejection_reason := NULL;
  ELSIF p_new_status = 'rejected' THEN
    v_approval_status := 'rejected';
    v_rejection_reason := coalesce(p_notes, 'Rejected by authorized member');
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
    v_simulated_at := NULL;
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
    simulation_result = CASE WHEN p_new_status IN ('approved','pending_approval') THEN NULL ELSE coalesce(p_simulation_result, v_action.simulation_result) END,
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

ALTER FUNCTION public.refresh_recommendations(uuid,jsonb) OWNER TO postgres;
ALTER FUNCTION public.propose_autopilot_actions(uuid,jsonb) OWNER TO postgres;
ALTER FUNCTION public.transition_recommendation_status(uuid,text,text) OWNER TO postgres;
ALTER FUNCTION public.transition_autopilot_action_status(uuid,text,text,jsonb,jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.transition_recommendation_status(uuid,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.transition_autopilot_action_status(uuid,text,text,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.transition_recommendation_status(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transition_autopilot_action_status(uuid,text,text,jsonb,jsonb) TO authenticated;
