-- Phase 2.6A A-08. Existing numeric(14,2) value/app bounds are retained.
-- Amount and tax are independent nonnegative fields; no unsupported tax<=amount rule.
-- Requires 0025; execute as a single transaction. No invalid history is rewritten.
DO $$ BEGIN
  IF to_regprocedure('public.transfer_business_ownership(uuid,uuid)') IS NULL THEN
    RAISE EXCEPTION 'Expense integrity requires migration 0025';
  END IF;
END $$;
LOCK TABLE public.expenses IN SHARE ROW EXCLUSIVE MODE;
DO $$ DECLARE bad text; BEGIN
  SELECT string_agg(id::text,', ' ORDER BY id) INTO bad FROM public.expenses
    WHERE amount IS NULL OR tax_amount IS NULL OR amount<0 OR tax_amount<0
      OR amount::text IN ('NaN','Infinity','-Infinity') OR tax_amount::text IN ('NaN','Infinity','-Infinity');
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'Invalid historical expense values require explicit review'
    USING ERRCODE='23514',DETAIL=bad; END IF;
END $$;
-- Remove implicit typmod rounding: a CHECK must see the caller's full decimal
-- value rather than an already-rounded numeric(14,2). Existing values are exact.
ALTER TABLE public.expenses ALTER COLUMN amount TYPE numeric, ALTER COLUMN tax_amount TYPE numeric;
ALTER TABLE public.expenses ADD CONSTRAINT expenses_amount_finite_nonnegative
  CHECK(amount>=0 AND amount<=999999999999.99 AND amount=round(amount,2)
    AND amount::text NOT IN ('NaN','Infinity','-Infinity'));
ALTER TABLE public.expenses ADD CONSTRAINT expenses_tax_finite_nonnegative
  CHECK(tax_amount>=0 AND tax_amount<=999999999999.99 AND tax_amount=round(tax_amount,2)
    AND tax_amount::text NOT IN ('NaN','Infinity','-Infinity'));

CREATE TABLE public.expense_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  expense_id uuid NOT NULL,
  event_type text NOT NULL CHECK(event_type IN ('historical_baseline','created','updated','deleted')),
  actor_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  database_actor text NOT NULL,
  before_record jsonb,
  after_record jsonb,
  transaction_id xid8 NOT NULL DEFAULT pg_current_xact_id(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK((event_type IN ('historical_baseline','created') AND before_record IS NULL AND after_record IS NOT NULL)
     OR (event_type='updated' AND before_record IS NOT NULL AND after_record IS NOT NULL)
     OR (event_type='deleted' AND before_record IS NOT NULL AND after_record IS NULL))
);
CREATE INDEX expense_events_business_expense ON public.expense_events(business_id,expense_id,created_at);
-- This is an observed cutover snapshot, never an invented historical actor/event time.
INSERT INTO public.expense_events(business_id,expense_id,event_type,database_actor,after_record)
  SELECT business_id,id,'historical_baseline',current_user,to_jsonb(e) FROM public.expenses e;
ALTER TABLE public.expense_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY expense_events_read ON public.expense_events FOR SELECT TO authenticated
  USING(public.has_business_permission(business_id,'read'));
REVOKE ALL ON public.expense_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.expense_events TO authenticated;
CREATE TRIGGER expense_events_immutable BEFORE UPDATE OR DELETE ON public.expense_events
  FOR EACH ROW EXECUTE FUNCTION public.nexora_immutable_record();

CREATE FUNCTION public.nexora_record_expense_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE actor uuid:=auth.uid(); b uuid;
BEGIN
  b:=CASE WHEN TG_OP='DELETE' THEN OLD.business_id ELSE NEW.business_id END;
  IF actor IS NOT NULL THEN PERFORM public.nexora_require_permission(b,'expenses.write'); END IF;
  IF TG_OP='UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.business_id IS DISTINCT FROM OLD.business_id
      OR NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
    RAISE EXCEPTION 'Expense identity, tenant and creation time are immutable' USING ERRCODE='23514';
  END IF;
  IF TG_OP='UPDATE' AND to_jsonb(NEW) IS NOT DISTINCT FROM to_jsonb(OLD) THEN RETURN NEW; END IF;
  INSERT INTO public.expense_events(business_id,expense_id,event_type,actor_id,database_actor,before_record,after_record)
    VALUES(b,CASE WHEN TG_OP='DELETE' THEN OLD.id ELSE NEW.id END,
      CASE TG_OP WHEN 'INSERT' THEN 'created' WHEN 'UPDATE' THEN 'updated' ELSE 'deleted' END,
      actor,current_setting('role'),CASE WHEN TG_OP='INSERT' THEN NULL ELSE to_jsonb(OLD) END,
      CASE WHEN TG_OP='DELETE' THEN NULL ELSE to_jsonb(NEW) END);
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
ALTER FUNCTION public.nexora_record_expense_event() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.nexora_record_expense_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER expenses_audit AFTER INSERT OR UPDATE OR DELETE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.nexora_record_expense_event();
DO $$ BEGIN
  IF (SELECT count(*) FROM public.expense_events WHERE event_type='historical_baseline')<>(SELECT count(*) FROM public.expenses) THEN
    RAISE EXCEPTION 'Expense audit baseline postcondition failed';
  END IF;
END $$;
