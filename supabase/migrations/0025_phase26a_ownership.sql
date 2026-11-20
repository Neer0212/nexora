-- Phase 2.6A A-03. Requires 0022-0024. Execute the whole file transactionally.
-- Never selects a winner among historical owners or deletes memberships.
DO $$ BEGIN
  IF to_regprocedure('public.has_business_permission(uuid,text)') IS NULL
     OR to_regprocedure('public.nexora_immutable_record()') IS NULL THEN
    RAISE EXCEPTION 'Ownership protection requires the Phase 2.5 boundaries';
  END IF;
END $$;
LOCK TABLE public.businesses, public.business_users IN SHARE ROW EXCLUSIVE MODE;
DO $$ DECLARE bad text; BEGIN
  SELECT string_agg(id::text, ', ' ORDER BY id) INTO bad FROM (
    SELECT b.id FROM public.businesses b LEFT JOIN public.business_users m ON m.business_id=b.id
    GROUP BY b.id HAVING count(*) FILTER (WHERE m.role::text='owner')<>1
  ) invalid;
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'Every existing workspace must have exactly one owner; explicit historical decision required'
      USING ERRCODE='23514', DETAIL=bad;
  END IF;
END $$;
CREATE UNIQUE INDEX business_users_one_owner ON public.business_users(business_id) WHERE role='owner';

CREATE TABLE public.business_ownership_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  previous_owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  new_owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(previous_owner_id<>new_owner_id), CHECK(actor_id=previous_owner_id)
);
ALTER TABLE public.business_ownership_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY ownership_events_read ON public.business_ownership_events FOR SELECT TO authenticated
  USING(public.has_business_permission(business_id,'read'));
REVOKE ALL ON public.business_ownership_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.business_ownership_events TO authenticated;
CREATE TRIGGER ownership_events_immutable BEFORE UPDATE OR DELETE ON public.business_ownership_events
  FOR EACH ROW EXECUTE FUNCTION public.nexora_immutable_record();

-- No permissive ALL policy may permit a direct authenticated owner mutation.
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='business_users' LOOP
    EXECUTE format('DROP POLICY %I ON public.business_users',p.policyname);
  END LOOP;
END $$;
CREATE POLICY memberships_read ON public.business_users FOR SELECT TO authenticated
  USING(public.has_business_permission(business_id,'read'));
CREATE POLICY memberships_insert ON public.business_users FOR INSERT TO authenticated
  WITH CHECK(public.has_business_permission(business_id,'workspace.manage') AND role::text IN ('admin','member','viewer'));
CREATE POLICY memberships_update ON public.business_users FOR UPDATE TO authenticated
  USING(public.has_business_permission(business_id,'workspace.manage') AND role<>'owner')
  WITH CHECK(public.has_business_permission(business_id,'workspace.manage') AND role::text IN ('admin','member','viewer'));
CREATE POLICY memberships_delete ON public.business_users FOR DELETE TO authenticated
  USING(public.has_business_permission(business_id,'workspace.manage') AND role<>'owner');
REVOKE ALL ON public.business_users FROM PUBLIC,anon,authenticated;
DO $$ DECLARE cols text; BEGIN
  SELECT string_agg(quote_ident(attname),',') INTO cols FROM pg_attribute
    WHERE attrelid='public.business_users'::regclass AND attnum>0 AND NOT attisdropped;
  EXECUTE format('REVOKE INSERT (%s), UPDATE (%s), REFERENCES (%s) ON public.business_users FROM PUBLIC,anon,authenticated',cols,cols,cols);
END $$;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.business_users TO authenticated;
-- Business onboarding already uses create_business(). Prevent ownerless direct insertion.
REVOKE INSERT ON public.businesses FROM PUBLIC,anon,authenticated;
DO $$ DECLARE cols text; BEGIN
  SELECT string_agg(quote_ident(attname),',') INTO cols FROM pg_attribute
    WHERE attrelid='public.businesses'::regclass AND attnum>0 AND NOT attisdropped;
  EXECUTE format('REVOKE INSERT (%s) ON public.businesses FROM PUBLIC,anon,authenticated',cols);
END $$;

-- INVOKER is intentional: a client cannot imitate the trusted transfer RPC by
-- setting a custom GUC. Both trusted database execution AND its actor guard are required.
CREATE FUNCTION public.nexora_guard_membership() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE b uuid; actor uuid:=auth.uid(); owner_change boolean; trusted boolean;
BEGIN
  b:=CASE WHEN TG_OP='DELETE' THEN OLD.business_id ELSE NEW.business_id END;
  IF TG_OP='UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.business_id IS DISTINCT FROM OLD.business_id
      OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
    RAISE EXCEPTION 'Membership identity and tenant are immutable' USING ERRCODE='23514';
  END IF;
  PERFORM id FROM public.businesses WHERE id=b FOR UPDATE;
  owner_change:=CASE TG_OP WHEN 'INSERT' THEN NEW.role='owner' WHEN 'DELETE' THEN OLD.role='owner'
    ELSE OLD.role='owner' OR NEW.role='owner' END;
  trusted:=current_user='postgres' AND actor IS NOT NULL
    AND current_setting('nexora.owner_transfer_actor',true)=actor::text;
  IF actor IS NULL THEN
    IF current_user NOT IN ('postgres','supabase_admin') THEN
      RAISE EXCEPTION 'Authenticated membership actor required' USING ERRCODE='42501';
    END IF;
  ELSIF owner_change AND NOT trusted THEN
    -- Existing create_business() runs as postgres, inserts a brand-new workspace
    -- and its caller's first owner in one transaction. Direct client INSERT is denied.
    IF NOT (TG_OP='INSERT' AND current_user='postgres' AND NEW.user_id=actor
        AND NOT EXISTS(SELECT 1 FROM public.business_users WHERE business_id=b)) THEN
      RAISE EXCEPTION 'Owner changes require the ownership transfer RPC' USING ERRCODE='42501';
    END IF;
  ELSIF NOT trusted AND NOT public.has_business_permission(b,'workspace.manage') THEN
    RAISE EXCEPTION 'Membership workspace access denied' USING ERRCODE='42501';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
ALTER FUNCTION public.nexora_guard_membership() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.nexora_guard_membership() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER memberships_guard BEFORE INSERT OR UPDATE OR DELETE ON public.business_users
  FOR EACH ROW EXECUTE FUNCTION public.nexora_guard_membership();

CREATE FUNCTION public.nexora_check_single_owner() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE b uuid;
BEGIN
  IF TG_TABLE_NAME='businesses' THEN b:=NEW.id;
  ELSE b:=CASE WHEN TG_OP='DELETE' THEN OLD.business_id ELSE NEW.business_id END; END IF;
  PERFORM id FROM public.businesses WHERE id=b FOR UPDATE;
  IF FOUND AND (SELECT count(*) FROM public.business_users WHERE business_id=b AND role='owner')<>1 THEN
    RAISE EXCEPTION 'Workspace must retain exactly one owner: %',b USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
ALTER FUNCTION public.nexora_check_single_owner() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.nexora_check_single_owner() FROM PUBLIC,anon,authenticated;
CREATE CONSTRAINT TRIGGER memberships_single_owner AFTER INSERT OR UPDATE OR DELETE ON public.business_users
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.nexora_check_single_owner();
CREATE CONSTRAINT TRIGGER businesses_single_owner AFTER INSERT ON public.businesses
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.nexora_check_single_owner();

CREATE FUNCTION public.transfer_business_ownership(p_business_id uuid,p_new_owner_user_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE actor uuid:=auth.uid(); previous uuid;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  -- All transfers serialize on the workspace, before reading the current owner.
  PERFORM id FROM public.businesses WHERE id=p_business_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Workspace not found' USING ERRCODE='42501'; END IF;
  SELECT user_id INTO previous FROM public.business_users WHERE business_id=p_business_id AND role='owner';
  IF previous IS DISTINCT FROM actor THEN
    RAISE EXCEPTION 'Only the current owner can transfer ownership' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.business_users m JOIN auth.users u ON u.id=m.user_id
      WHERE m.business_id=p_business_id AND m.user_id=p_new_owner_user_id) THEN
    RAISE EXCEPTION 'New owner must be an existing valid workspace member' USING ERRCODE='23514';
  END IF;
  IF previous=p_new_owner_user_id THEN RETURN p_business_id; END IF;
  PERFORM set_config('nexora.owner_transfer_actor',actor::text,true);
  -- Retain the previous owner's legitimate membership and administrative access.
  UPDATE public.business_users SET role='admin' WHERE business_id=p_business_id AND user_id=previous;
  UPDATE public.business_users SET role='owner' WHERE business_id=p_business_id AND user_id=p_new_owner_user_id;
  PERFORM set_config('nexora.owner_transfer_actor','',true);
  INSERT INTO public.business_ownership_events(business_id,previous_owner_id,new_owner_id,actor_id)
    VALUES(p_business_id,previous,p_new_owner_user_id,actor);
  RETURN p_business_id;
END $$;
ALTER FUNCTION public.transfer_business_ownership(uuid,uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.transfer_business_ownership(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.transfer_business_ownership(uuid,uuid) TO authenticated;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM public.businesses b WHERE
      (SELECT count(*) FROM public.business_users m WHERE m.business_id=b.id AND m.role='owner')<>1) THEN
    RAISE EXCEPTION 'Ownership postcondition failed' USING ERRCODE='23514';
  END IF;
END $$;
