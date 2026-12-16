-- DRAFT ONLY: NOT EXECUTED. Requires separately approved dedicated read-only access.
-- Independently verify zhkvjxttphydtzpbraak before opening a connection.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '2s';
SELECT clock_timestamp() AS observed_at, version(), current_database(), current_user,
       session_user, current_setting('transaction_read_only') AS read_only;
SELECT version, name, md5(array_to_string(statements, E'\n')) AS history_statement_md5
FROM supabase_migrations.schema_migrations ORDER BY version;
SELECT c.oid::regclass::text AS relation, c.relkind, pg_get_userbyid(c.relowner) AS owner,
       c.relrowsecurity, c.relforcerowsecurity, c.relacl, c.reloptions,
       pg_total_relation_size(c.oid) AS bytes, c.reltuples AS estimated_rows
FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p','v','m','S') ORDER BY 1;
SELECT a.attrelid::regclass::text AS relation, a.attname, format_type(a.atttypid,a.atttypmod) AS type,
       a.attnotnull, a.attidentity, a.attgenerated, a.attacl, pg_get_expr(d.adbin,d.adrelid) AS default_expression
FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
WHERE a.attrelid IN (SELECT oid FROM pg_class WHERE relnamespace='public'::regnamespace)
  AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,a.attnum;
SELECT conrelid::regclass::text AS relation, conname, contype, convalidated,
       condeferrable, condeferred, pg_get_constraintdef(oid) AS definition
FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY 1,2;
SELECT t.typname, e.enumlabel, e.enumsortorder FROM pg_type t JOIN pg_enum e ON e.enumtypid=t.oid
WHERE t.typnamespace='public'::regnamespace ORDER BY t.typname,e.enumsortorder;
SELECT * FROM pg_policies WHERE schemaname='public' ORDER BY tablename,policyname;
SELECT p.oid::regprocedure::text AS signature, pg_get_userbyid(p.proowner) AS owner,
       p.prosecdef, p.provolatile, p.proconfig, p.proacl, pg_get_functiondef(p.oid) AS definition
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname IN ('public','auth') AND p.prokind='f'
  AND (n.nspname='public' OR p.proname IN ('uid','role')) ORDER BY 1;
SELECT t.tgrelid::regclass::text AS relation, t.tgname, t.tgenabled,
       t.tgfoid::regprocedure::text AS function, pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t WHERE t.tgrelid IN (SELECT oid FROM pg_class WHERE relnamespace='public'::regnamespace)
  AND NOT t.tgisinternal ORDER BY 1,2;
SELECT i.indrelid::regclass::text AS relation, i.indexrelid::regclass::text AS index,
       i.indisvalid,i.indisready,i.indisunique,pg_get_indexdef(i.indexrelid) AS definition
FROM pg_index i WHERE i.indrelid IN (SELECT oid FROM pg_class WHERE relnamespace='public'::regnamespace) ORDER BY 1,2;
SELECT pg_get_userbyid(d.defaclrole) AS owner,n.nspname,d.defaclobjtype,d.defaclacl
FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace ORDER BY 1,2,3;
SELECT rolname,rolsuper,rolinherit,rolcanlogin,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls
FROM pg_roles ORDER BY rolname;
SELECT pg_get_userbyid(roleid) AS granted_role,pg_get_userbyid(member) AS member,
       admin_option,inherit_option,set_option FROM pg_auth_members ORDER BY 1,2;
SELECT r.rolname,c.oid::regclass::text AS relation,p.privilege,
       has_table_privilege(r.oid,c.oid,p.privilege) AS effective
FROM pg_roles r CROSS JOIN pg_class c CROSS JOIN
  (VALUES('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('TRIGGER'),('REFERENCES'),('MAINTAIN')) p(privilege)
WHERE r.rolname IN ('anon','authenticated') AND c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p','v') ORDER BY 1,2,3;
SELECT r.rolname,c.oid::regclass::text AS relation,a.attname,p.privilege,
       has_column_privilege(r.oid,c.oid,a.attnum,p.privilege) AS effective
FROM pg_roles r CROSS JOIN pg_class c JOIN pg_attribute a ON a.attrelid=c.oid CROSS JOIN
  (VALUES('SELECT'),('INSERT'),('UPDATE'),('REFERENCES')) p(privilege)
WHERE r.rolname IN ('anon','authenticated') AND c.relnamespace='public'::regnamespace
  AND c.relkind IN ('r','p','v') AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,2,3,4;
SELECT r.rolname,c.oid::regclass::text AS sequence,p.privilege,
       has_sequence_privilege(r.oid,c.oid,p.privilege) AS effective
FROM pg_roles r CROSS JOIN pg_class c CROSS JOIN (VALUES('USAGE'),('SELECT'),('UPDATE')) p(privilege)
WHERE r.rolname IN ('anon','authenticated') AND c.relnamespace='public'::regnamespace AND c.relkind='S';
SELECT r.rolname,p.oid::regprocedure::text AS function,has_function_privilege(r.oid,p.oid,'EXECUTE') AS effective
FROM pg_roles r CROSS JOIN pg_proc p WHERE r.rolname IN ('anon','authenticated')
  AND p.pronamespace='public'::regnamespace AND p.prokind='f' ORDER BY 1,2;
ROLLBACK;
