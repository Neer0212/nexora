-- Phase 2.6A A-06. Requires 0026. Whole-file transaction, no role membership changes.
DO $$ BEGIN
  IF to_regclass('public.expense_events') IS NULL OR NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='supabase_admin') THEN
    RAISE EXCEPTION 'Privilege hardening requires 0026 and the reviewed Supabase object-owner roles';
  END IF;
END $$;
REVOKE TRUNCATE,TRIGGER,REFERENCES,MAINTAIN ON ALL TABLES IN SCHEMA public FROM PUBLIC,anon,authenticated;
DO $$ DECLARE t record; cols text; BEGIN
  FOR t IN SELECT oid,relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p') LOOP
    SELECT string_agg(quote_ident(attname),',') INTO cols FROM pg_attribute
      WHERE attrelid=t.oid AND attnum>0 AND NOT attisdropped;
    EXECUTE format('REVOKE REFERENCES (%s) ON public.%I FROM PUBLIC,anon,authenticated',cols,t.relname);
  END LOOP;
END $$;
-- Generated trails are written by trusted functions, never direct application clients.
DO $$ DECLARE tab text; cols text; BEGIN
  FOREACH tab IN ARRAY ARRAY['recommendation_lifecycle_events','autopilot_action_events','operation_receipts',
      'inventory_stock_baselines','inventory_transactions','business_ownership_events','expense_events'] LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',tab);
    SELECT string_agg(quote_ident(attname),',') INTO cols FROM pg_attribute
      WHERE attrelid=format('public.%I',tab)::regclass AND attnum>0 AND NOT attisdropped;
    EXECUTE format('REVOKE INSERT (%s), UPDATE (%s), REFERENCES (%s) ON public.%I FROM PUBLIC,anon,authenticated',cols,cols,cols,tab);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated',tab);
  END LOOP;
END $$;
-- Business events have a legitimate owner/admin INSERT workflow; keep it and reads.
REVOKE ALL ON public.business_events FROM PUBLIC,anon,authenticated;
DO $$ DECLARE cols text; BEGIN
  SELECT string_agg(quote_ident(attname),',') INTO cols FROM pg_attribute
    WHERE attrelid='public.business_events'::regclass AND attnum>0 AND NOT attisdropped;
  EXECUTE format('REVOKE INSERT (%s), UPDATE (%s), REFERENCES (%s) ON public.business_events FROM PUBLIC,anon,authenticated',cols,cols,cols);
END $$;
GRANT SELECT,INSERT ON public.business_events TO authenticated;
DROP POLICY phase25_update ON public.business_events;
DROP POLICY phase25_delete ON public.business_events;
CREATE TRIGGER business_events_immutable BEFORE UPDATE OR DELETE ON public.business_events
  FOR EACH ROW EXECUTE FUNCTION public.nexora_immutable_record();

-- Per-schema defaults are additive to global defaults. A per-schema REVOKE alone
-- cannot remove PostgreSQL's global PUBLIC EXECUTE default on newly made functions.
DO $$ DECLARE owner_name text; object_kind text; BEGIN
  FOREACH owner_name IN ARRAY ARRAY['postgres','supabase_admin'] LOOP
    FOREACH object_kind IN ARRAY ARRAY['TABLES','SEQUENCES','FUNCTIONS'] LOOP
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE ALL ON %s FROM PUBLIC,anon,authenticated',owner_name,object_kind);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public REVOKE ALL ON %s FROM PUBLIC,anon,authenticated',owner_name,object_kind);
    END LOOP;
  END LOOP;
END $$;
-- Explicit application grants on existing RPCs remain intact. Routine customer,
-- supplier and expense writes remain protected by their capability RLS policies.
DO $$ DECLARE tab text; privilege_name text; role_name text; BEGIN
  FOREACH tab IN ARRAY ARRAY['recommendation_lifecycle_events','autopilot_action_events','operation_receipts',
      'inventory_stock_baselines','inventory_transactions','business_ownership_events','expense_events'] LOOP
    FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
      FOREACH privilege_name IN ARRAY ARRAY['INSERT','UPDATE','DELETE','TRUNCATE','TRIGGER','REFERENCES','MAINTAIN'] LOOP
        IF has_table_privilege(role_name,format('public.%I',tab),privilege_name) THEN
          RAISE EXCEPTION 'Unexpected inherited privilege: role %, table %, privilege %',role_name,tab,privilege_name;
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;
END $$;
