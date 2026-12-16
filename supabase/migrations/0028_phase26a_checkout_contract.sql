-- Phase 2.6A: versioned application contract. Never exposes legacy aggregate inputs.
-- Requires 0022-0027; old databases lack this RPC and must fail before a sale is written.
DO $$ BEGIN
  IF to_regclass('public.expense_events') IS NULL
     OR to_regprocedure('public.process_pos_checkout(uuid,uuid,text,numeric,numeric,numeric,numeric,text,jsonb,uuid)') IS NULL
     OR to_regprocedure('public.process_pos_checkout(uuid,uuid,text,numeric,numeric,numeric,numeric,text,jsonb)') IS NOT NULL
     OR NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.process_pos_checkout(uuid,uuid,text,numeric,numeric,numeric,numeric,text,jsonb,uuid)'::regprocedure) THEN
    RAISE EXCEPTION 'Versioned checkout requires the canonical Phase 2.5 installation and Phase 2.6A corrections';
  END IF;
END $$;
CREATE FUNCTION public.process_pos_checkout_v26a(p_business_id uuid,p_customer_id uuid,p_discount numeric,
    p_payment_method text,p_items jsonb,p_idempotency_key uuid)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
  SELECT public.process_pos_checkout(p_business_id,p_customer_id,NULL,0,p_discount,0,0,p_payment_method,p_items,p_idempotency_key);
$$;
ALTER FUNCTION public.process_pos_checkout_v26a(uuid,uuid,numeric,text,jsonb,uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.process_pos_checkout_v26a(uuid,uuid,numeric,text,jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.process_pos_checkout_v26a(uuid,uuid,numeric,text,jsonb,uuid) TO authenticated;
