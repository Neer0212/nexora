-- Phase 2.5: authorization, tenant references, immutable operation receipts and stock cutover.
-- Forward migration. Requires the reviewed 0001-0021 schema; never repairs historical data.
-- Run only after read-only preflight and explicit staging approval. Entire file is transactional.
DO $$ BEGIN
  IF to_regclass('public.autopilot_actions') IS NULL
     OR to_regclass('public.recommendation_lifecycle_events') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid
                    JOIN pg_namespace n ON n.oid=t.typnamespace
                    WHERE n.nspname='public' AND t.typname='order_status' AND e.enumlabel='returned') THEN
    RAISE EXCEPTION 'Phase 2.5 requires migrations 0001-0021, including committed returned enum value';
  END IF;
END $$;

-- RLS does not constrain TRUNCATE, TRIGGER or REFERENCES privileges. Remove inherited
-- Supabase defaults across application tables, including routine-write tables.
REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM PUBLIC,anon,authenticated;

-- Product Owner approved 2026-11-15: member routine operations, owner/admin governance,
-- products and stock corrections, viewer read-only. Unknown roles/capabilities fail closed.
CREATE OR REPLACE FUNCTION public.has_business_permission(p_business_id uuid, p_capability text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.business_users b WHERE b.business_id=p_business_id AND b.user_id=auth.uid()
    AND b.role::text IN ('owner','admin','member','viewer')
    AND p_capability IN ('read','customers.write','suppliers.write','sales.create','returns.create',
      'products.write','stock.adjust','purchases.write','purchases.receive','expenses.write',
      'governance.manage','recommendations.refresh','recommendations.transition','autopilot.propose',
      'autopilot.approve','autopilot.simulate','workspace.manage')
    AND (p_capability='read' OR b.role::text IN ('owner','admin')
      OR (b.role::text='member' AND p_capability IN ('customers.write','suppliers.write',
        'sales.create','returns.create','purchases.write','purchases.receive','expenses.write')))
  );
$$;
ALTER FUNCTION public.has_business_permission(uuid,text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.has_business_permission(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_business_permission(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.nexora_require_permission(p_business_id uuid,p_capability text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_business_permission(p_business_id,p_capability) THEN
    RAISE EXCEPTION 'Permission denied for workspace operation' USING ERRCODE='42501';
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.nexora_require_permission(uuid,text) FROM PUBLIC,anon,authenticated;

CREATE TABLE public.operation_receipts (
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  operation text NOT NULL,
  idempotency_key uuid NOT NULL,
  request jsonb NOT NULL,
  result jsonb NOT NULL,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id,operation,idempotency_key)
);
ALTER TABLE public.operation_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY operation_receipts_read ON public.operation_receipts FOR SELECT TO authenticated
  USING (public.has_business_permission(business_id,'read'));
REVOKE ALL ON public.operation_receipts FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.operation_receipts TO authenticated;

-- Serialize retries BEFORE reading mutable inventory/state. Same key + different request fails.
CREATE FUNCTION public.nexora_replay(p_business_id uuid,p_operation text,p_key uuid,p_request jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE r public.operation_receipts;
BEGIN
  IF p_key IS NULL THEN RAISE EXCEPTION 'An idempotency key is required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_business_id::text || ':' || p_operation || ':' || p_key::text,0));
  SELECT * INTO r FROM public.operation_receipts
    WHERE business_id=p_business_id AND operation=p_operation AND idempotency_key=p_key;
  IF FOUND THEN
    IF r.request IS DISTINCT FROM p_request THEN RAISE EXCEPTION 'Idempotency key was already used with a different request'; END IF;
    RETURN r.result;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.nexora_replay(uuid,text,uuid,jsonb) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.nexora_record_receipt(p_business_id uuid,p_operation text,p_key uuid,p_request jsonb,p_result jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
  INSERT INTO public.operation_receipts(business_id,operation,idempotency_key,request,result,actor_id)
    VALUES(p_business_id,p_operation,p_key,p_request,p_result,auth.uid());
$$;
REVOKE ALL ON FUNCTION public.nexora_record_receipt(uuid,text,uuid,jsonb,jsonb) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.nexora_json_number(p_object jsonb,p_key text,p_min numeric,p_max numeric,p_scale integer)
RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE n numeric;
BEGIN
  IF jsonb_typeof(p_object->p_key) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Invalid numeric field: %',p_key; END IF;
  n := (p_object->>p_key)::numeric;
  IF n<p_min OR n>p_max OR n<>round(n,p_scale) THEN RAISE EXCEPTION 'Numeric field out of range: %',p_key; END IF;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.nexora_json_number(jsonb,text,numeric,numeric,integer) FROM PUBLIC,anon,authenticated;

-- All sensitive financial/stock tables become RPC-write-only. Column-level grants are
-- explicitly revoked too: a table-level REVOKE alone does not revoke column privileges.
DO $$ DECLARE tab text; cols text; pol record; BEGIN
  FOREACH tab IN ARRAY ARRAY['orders','order_items','payments','purchases','purchase_items',
    'products','inventory','inventory_transactions','recommendations','autopilot_actions'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',tab);
    SELECT string_agg(quote_ident(attname),',') INTO cols FROM pg_attribute
      WHERE attrelid=format('public.%I',tab)::regclass AND attnum>0 AND NOT attisdropped;
    EXECUTE format('REVOKE INSERT (%s), UPDATE (%s), REFERENCES (%s) ON public.%I FROM PUBLIC,anon,authenticated',cols,cols,cols,tab);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated',tab);
    FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=tab LOOP
      EXECUTE format('DROP POLICY %I ON public.%I',pol.policyname,tab);
    END LOOP;
    IF tab IN ('order_items','purchase_items') THEN
      EXECUTE format('CREATE POLICY phase25_read ON public.%I FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.%I p WHERE p.id=%I AND public.has_business_permission(p.business_id,''read'')))',
        tab,CASE WHEN tab='order_items' THEN 'orders' ELSE 'purchases' END,
        CASE WHEN tab='order_items' THEN 'order_id' ELSE 'purchase_id' END);
    ELSE
      EXECUTE format('CREATE POLICY phase25_read ON public.%I FOR SELECT TO authenticated USING (public.has_business_permission(business_id,''read''))',tab);
    END IF;
  END LOOP;
END $$;

-- Routine operational writes retain explicit role policies; viewer membership is insufficient.
DO $$ DECLARE tab text; cap text; pol record; BEGIN
  FOREACH tab IN ARRAY ARRAY['customers','suppliers','expenses','datasets','dataset_rows','data_imports',
    'entities','projects','invoices','business_events','goals','decision_scenarios'] LOOP
    cap := CASE tab WHEN 'customers' THEN 'customers.write' WHEN 'suppliers' THEN 'suppliers.write'
      WHEN 'expenses' THEN 'expenses.write' ELSE 'workspace.manage' END;
    FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=tab LOOP
      EXECUTE format('DROP POLICY %I ON public.%I',pol.policyname,tab);
    END LOOP;
    EXECUTE format('CREATE POLICY phase25_read ON public.%I FOR SELECT TO authenticated USING (public.has_business_permission(business_id,''read''))',tab);
    EXECUTE format('CREATE POLICY phase25_insert ON public.%I FOR INSERT TO authenticated WITH CHECK (public.has_business_permission(business_id,%L))',tab,cap);
    EXECUTE format('CREATE POLICY phase25_update ON public.%I FOR UPDATE TO authenticated USING (public.has_business_permission(business_id,%L)) WITH CHECK (public.has_business_permission(business_id,%L))',tab,cap,cap);
    IF tab <> 'customers' THEN
      EXECUTE format('CREATE POLICY phase25_delete ON public.%I FOR DELETE TO authenticated USING (public.has_business_permission(business_id,%L))',tab,cap);
    END IF;
    EXECUTE format('GRANT SELECT,INSERT ON public.%I TO authenticated',tab);
    IF tab <> 'decision_scenarios' THEN EXECUTE format('GRANT UPDATE ON public.%I TO authenticated',tab); END IF;
    IF tab <> 'customers' THEN EXECUTE format('GRANT DELETE ON public.%I TO authenticated',tab); END IF;
  END LOOP;
END $$;
-- Preserve the scenario creator provenance rule after replacing old permissive policies.
DROP POLICY phase25_insert ON public.decision_scenarios;
CREATE POLICY phase25_insert ON public.decision_scenarios FOR INSERT TO authenticated
  WITH CHECK(public.has_business_permission(business_id,'workspace.manage') AND (created_by IS NULL OR created_by=auth.uid()));
-- Notifications are tenant scoped even when targeted at a user who later leaves the workspace.
DROP POLICY "users can access own notifications" ON public.notifications;
CREATE POLICY phase25_notifications_read ON public.notifications FOR SELECT TO authenticated
  USING (public.has_business_permission(business_id,'read') AND (user_id IS NULL OR user_id=auth.uid()));
CREATE POLICY phase25_notifications_write ON public.notifications FOR ALL TO authenticated
  USING (public.has_business_permission(business_id,'workspace.manage') AND (user_id IS NULL OR user_id=auth.uid()))
  WITH CHECK (public.has_business_permission(business_id,'workspace.manage') AND (user_id IS NULL OR user_id=auth.uid()));

-- Tenant consistency is enforced for every reference below. NOT VALID constraints would
-- leave historical inconsistencies hidden, so inspect all old rows and abort on any mismatch.
CREATE FUNCTION public.nexora_tenant_reference_map(p_table text) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,public,pg_temp AS $$
  SELECT CASE p_table
    WHEN 'orders' THEN '{"customer_id":"customers","project_id":"projects","original_order_id":"orders"}'::jsonb
    WHEN 'order_items' THEN '{"product_id":"products","original_order_item_id":"order_items"}'::jsonb
    WHEN 'purchases' THEN '{"supplier_id":"suppliers"}'::jsonb
    WHEN 'purchase_items' THEN '{"product_id":"products"}'::jsonb
    WHEN 'inventory' THEN '{"product_id":"products"}'::jsonb
    WHEN 'inventory_transactions' THEN '{"product_id":"products","supplier_id":"suppliers"}'::jsonb
    WHEN 'expenses' THEN '{"supplier_id":"suppliers","project_id":"projects"}'::jsonb
    WHEN 'projects' THEN '{"customer_id":"customers"}'::jsonb
    WHEN 'invoices' THEN '{"customer_id":"customers","project_id":"projects"}'::jsonb
    WHEN 'payments' THEN '{"customer_id":"customers","invoice_id":"invoices","order_id":"orders"}'::jsonb
    WHEN 'autopilot_actions' THEN '{"recommendation_id":"recommendations","scenario_id":"decision_scenarios"}'::jsonb
    WHEN 'dataset_rows' THEN '{"dataset_id":"datasets"}'::jsonb
    WHEN 'data_imports' THEN '{"dataset_id":"datasets"}'::jsonb
    ELSE '{}'::jsonb END;
$$;
REVOKE ALL ON FUNCTION public.nexora_tenant_reference_map(text) FROM PUBLIC,anon,authenticated;

ALTER TABLE public.orders ADD COLUMN original_order_id uuid REFERENCES public.orders(id) ON DELETE RESTRICT;
ALTER TABLE public.order_items ADD COLUMN original_order_item_id uuid REFERENCES public.order_items(id) ON DELETE RESTRICT;
-- These counters describe Phase 2.5 returns only; legacy status='returned' remains ineligible.
ALTER TABLE public.order_items ADD COLUMN returned_quantity numeric(14,3) NOT NULL DEFAULT 0 CHECK(returned_quantity>=0);
CREATE INDEX orders_original_order_idx ON public.orders(original_order_id) WHERE original_order_id IS NOT NULL;
CREATE INDEX order_items_original_item_idx ON public.order_items(original_order_item_id) WHERE original_order_item_id IS NOT NULL;
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_idempotency_key_key;
CREATE UNIQUE INDEX orders_business_idempotency_unique ON public.orders(business_id,idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE FUNCTION public.nexora_row_business(p_table text,p_id uuid) RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE b uuid; BEGIN
  IF p_table='order_items' THEN SELECT o.business_id INTO b FROM public.order_items i JOIN public.orders o ON o.id=i.order_id WHERE i.id=p_id;
  ELSIF p_table='purchase_items' THEN SELECT o.business_id INTO b FROM public.purchase_items i JOIN public.purchases o ON o.id=i.purchase_id WHERE i.id=p_id;
  ELSIF p_table IN ('customers','suppliers','products','orders','purchases','recommendations','decision_scenarios','projects','invoices','datasets') THEN
    EXECUTE format('SELECT business_id FROM public.%I WHERE id=$1',p_table) INTO b USING p_id;
  ELSE RAISE EXCEPTION 'Unsupported reference relation'; END IF;
  RETURN b;
END $$;
REVOKE ALL ON FUNCTION public.nexora_row_business(text,uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.nexora_check_tenant_row(p_table text,p_row jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE b uuid; ref record; rb uuid; BEGIN
  b := CASE p_table WHEN 'order_items' THEN public.nexora_row_business('orders',(p_row->>'order_id')::uuid)
       WHEN 'purchase_items' THEN public.nexora_row_business('purchases',(p_row->>'purchase_id')::uuid)
       ELSE (p_row->>'business_id')::uuid END;
  IF b IS NULL THEN RAISE EXCEPTION 'Missing tenant parent: %, row %',p_table,p_row->>'id'; END IF;
  FOR ref IN SELECT * FROM jsonb_each_text(public.nexora_tenant_reference_map(p_table)) LOOP
    IF p_row->>ref.key IS NOT NULL THEN
      rb:=public.nexora_row_business(ref.value,(p_row->>ref.key)::uuid);
      IF rb IS DISTINCT FROM b THEN RAISE EXCEPTION 'Tenant reference violation: table %, row %, field %',p_table,p_row->>'id',ref.key USING ERRCODE='23514'; END IF;
    END IF;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.nexora_check_tenant_row(text,jsonb) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.nexora_enforce_tenant_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
  IF TG_OP='UPDATE' AND (to_jsonb(NEW)->>'business_id') IS DISTINCT FROM (to_jsonb(OLD)->>'business_id') THEN
    RAISE EXCEPTION 'Workspace identity is immutable';
  END IF;
  IF TG_OP='UPDATE' AND TG_TABLE_NAME IN ('order_items','purchase_items') AND
    ((to_jsonb(NEW)->>'order_id') IS DISTINCT FROM (to_jsonb(OLD)->>'order_id') OR
     (to_jsonb(NEW)->>'purchase_id') IS DISTINCT FROM (to_jsonb(OLD)->>'purchase_id')) THEN
    RAISE EXCEPTION 'Transaction parent is immutable';
  END IF;
  PERFORM public.nexora_check_tenant_row(TG_TABLE_NAME,to_jsonb(NEW)); RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.nexora_enforce_tenant_row() FROM PUBLIC,anon,authenticated;
DO $$ DECLARE tab text; r record; BEGIN
  FOREACH tab IN ARRAY ARRAY['orders','order_items','purchases','purchase_items','inventory','inventory_transactions',
    'expenses','projects','invoices','payments','autopilot_actions','dataset_rows','data_imports','products','customers',
    'suppliers','datasets','entities','business_events','goals','decision_scenarios'] LOOP
    FOR r IN EXECUTE format('SELECT to_jsonb(t) AS row FROM public.%I t',tab) LOOP
      PERFORM public.nexora_check_tenant_row(tab,r.row);
    END LOOP;
    EXECUTE format('CREATE TRIGGER phase25_tenant_guard BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.nexora_enforce_tenant_row()',tab);
  END LOOP;
END $$;

ALTER TABLE public.inventory_transactions ADD COLUMN ledger_version smallint CHECK(ledger_version=25);
CREATE TABLE public.inventory_stock_baselines (
  product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE RESTRICT,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  observed_balance numeric(14,3),
  observed_legacy_movement_total numeric NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
-- Capture observations, not fabricated opening movements. Historical gaps stay visible.
INSERT INTO public.inventory_stock_baselines(product_id,business_id,observed_balance,observed_legacy_movement_total)
  SELECT p.id,p.business_id,p.stock_quantity,coalesce(sum(t.quantity),0)
  FROM public.products p LEFT JOIN public.inventory_transactions t ON t.product_id=p.id AND t.business_id=p.business_id
  GROUP BY p.id,p.business_id,p.stock_quantity;
ALTER TABLE public.inventory_stock_baselines ENABLE ROW LEVEL SECURITY;
CREATE POLICY phase25_baseline_read ON public.inventory_stock_baselines FOR SELECT TO authenticated
  USING(public.has_business_permission(business_id,'read'));
REVOKE ALL ON public.inventory_stock_baselines FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.inventory_stock_baselines TO authenticated;
CREATE VIEW public.inventory_stock_reconciliation WITH (security_invoker=true) AS
  SELECT p.id AS product_id,p.business_id,p.stock_quantity,b.observed_balance,b.observed_legacy_movement_total,
    coalesce(sum(t.quantity),0) AS phase25_movement_total,
    b.observed_balance+coalesce(sum(t.quantity),0) AS expected_stock,
    p.stock_quantity-(b.observed_balance+coalesce(sum(t.quantity),0)) AS discrepancy
  FROM public.products p JOIN public.inventory_stock_baselines b ON b.product_id=p.id
  LEFT JOIN public.inventory_transactions t ON t.product_id=p.id AND t.business_id=p.business_id AND t.ledger_version=25
  GROUP BY p.id,p.business_id,p.stock_quantity,b.observed_balance,b.observed_legacy_movement_total;
GRANT SELECT ON public.inventory_stock_reconciliation TO authenticated;

CREATE FUNCTION public.nexora_immutable_record() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN RAISE EXCEPTION 'Audit and movement records are append-only'; END $$;
REVOKE ALL ON FUNCTION public.nexora_immutable_record() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER phase25_receipt_immutable BEFORE UPDATE OR DELETE ON public.operation_receipts FOR EACH ROW EXECUTE FUNCTION public.nexora_immutable_record();
CREATE TRIGGER phase25_baseline_immutable BEFORE UPDATE OR DELETE ON public.inventory_stock_baselines FOR EACH ROW EXECUTE FUNCTION public.nexora_immutable_record();
CREATE TRIGGER phase25_movement_immutable BEFORE UPDATE OR DELETE ON public.inventory_transactions FOR EACH ROW EXECUTE FUNCTION public.nexora_immutable_record();
-- Explicit SELECT, never inherited TRUNCATE privileges, for all governance audit trails.
REVOKE ALL ON public.recommendation_lifecycle_events,public.autopilot_action_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.recommendation_lifecycle_events,public.autopilot_action_events TO authenticated;

ALTER FUNCTION public.is_business_member(uuid) SET search_path=pg_catalog,public,pg_temp;
ALTER FUNCTION public.is_business_admin(uuid) SET search_path=pg_catalog,public,pg_temp;
ALTER FUNCTION public.create_business(text,text,text) SET search_path=pg_catalog,public,pg_temp;
ALTER FUNCTION public.is_business_member(uuid) OWNER TO postgres;
ALTER FUNCTION public.is_business_admin(uuid) OWNER TO postgres;
ALTER FUNCTION public.create_business(text,text,text) OWNER TO postgres;

DO $$ DECLARE f record; BEGIN
  FOR f IN SELECT oid::regprocedure AS signature FROM pg_proc WHERE pronamespace='public'::regnamespace
    AND proname IN ('nexora_require_permission','nexora_replay','nexora_record_receipt','nexora_json_number',
      'nexora_tenant_reference_map','nexora_row_business','nexora_check_tenant_row','nexora_enforce_tenant_row','nexora_immutable_record') LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO postgres',f.signature);
  END LOOP;
END $$;
