-- identity: Database/server/session identity and required dedicated role attributes
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT jsonb_build_object(
 'observed_at',clock_timestamp(), 'database',current_database(), 'current_user',current_user,
 'session_user',session_user, 'version',version(), 'server_version_num',current_setting('server_version_num'),
 'read_only',current_setting('transaction_read_only'), 'superuser',r.rolsuper, 'bypassrls',r.rolbypassrls,
 'create_role',r.rolcreaterole, 'create_db',r.rolcreatedb, 'replication',r.rolreplication, 'login',r.rolcanlogin, 'inherit',r.rolinherit)
 FROM pg_catalog.pg_roles r WHERE r.rolname=current_user;

-- roles: Safe role attributes; never pg_authid/passwords
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT rolname,rolsuper,rolinherit,rolcanlogin,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,rolconnlimit
 FROM pg_catalog.pg_roles ORDER BY rolname) q;

-- role_memberships: All PostgreSQL 17 memberships including SET/INHERIT/ADMIN options
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT pg_get_userbyid(roleid) AS granted_role, pg_get_userbyid(member) AS member,
 pg_get_userbyid(grantor) AS grantor, admin_option,inherit_option,set_option FROM pg_catalog.pg_auth_members ORDER BY 1,2) q;

-- schema_privileges: Effective USAGE/CREATE on application, Auth, history and reporting schemas
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT r.rolname,n.nspname,pg_get_userbyid(n.nspowner) AS owner,n.nspacl,
 has_schema_privilege(r.oid,n.oid,'USAGE') AS usage,has_schema_privilege(r.oid,n.oid,'CREATE') AS create
 FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_namespace n
 WHERE r.rolname IN ('anon','authenticated','nexora_cert_ro') AND n.nspname IN ('public','auth','storage','supabase_migrations','nexora_certification') ORDER BY 1,2) q;

-- database_privileges: CONNECT, CREATE and TEMP effective access for audit/API roles
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT r.rolname,d.datname,d.datacl,
 has_database_privilege(r.oid,d.oid,'CONNECT') AS connect,has_database_privilege(r.oid,d.oid,'CREATE') AS create,
 has_database_privilege(r.oid,d.oid,'TEMP') AS temp FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_database d
 WHERE d.datname=current_database() AND r.rolname IN ('anon','authenticated','nexora_cert_ro') ORDER BY 1) q;

-- migration_history: Migration names/versions and full recorded statements, not version equality alone
-- Explicit SELECT(version,name,statements) on history table; verify these columns first. Catalog result credential screening is mandatory
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version) q;

-- tables: Relation types, owners, RLS/FORCE RLS, ACLs/options and approximate size
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT n.nspname,c.relname,c.relkind,pg_get_userbyid(c.relowner) AS owner,c.relrowsecurity,c.relforcerowsecurity,c.relacl,c.reloptions,
 c.reltuples AS estimated_rows,pg_total_relation_size(c.oid) AS bytes FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('public','nexora_certification') AND c.relkind IN ('r','p','v','m','S') ORDER BY 1,2) q;

-- columns: Type/scale, nullability, identity/generation, defaults and column ACLs
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT n.nspname,c.relname,a.attname,a.attnum,format_type(a.atttypid,a.atttypmod) AS type,
 a.attnotnull,a.attidentity,a.attgenerated,a.attacl,pg_get_expr(d.adbin,d.adrelid) AS default_expression
 FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class c ON c.oid=a.attrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
 WHERE n.nspname IN ('public','nexora_certification') AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,2,4) q;

-- constraints: CHECK, primary/unique/FK constraints including validation and deferral
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT n.nspname,c.conrelid::regclass::text AS relation,c.confrelid::regclass::text AS referenced_relation,
 c.conname,c.contype,c.convalidated,c.condeferrable,c.condeferred,pg_get_constraintdef(c.oid) AS definition
 FROM pg_catalog.pg_constraint c JOIN pg_catalog.pg_namespace n ON n.oid=c.connamespace WHERE n.nspname IN ('public','nexora_certification') ORDER BY 1,2,4) q;

-- enum_types: All application enum labels/order; returned must be committed
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT n.nspname,t.typname,e.enumlabel,e.enumsortorder FROM pg_catalog.pg_type t
 JOIN pg_catalog.pg_namespace n ON n.oid=t.typnamespace JOIN pg_catalog.pg_enum e ON e.enumtypid=t.oid
 WHERE n.nspname='public' ORDER BY 1,2,4) q;

-- policies: Every policy expression, permissiveness, command and role target
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT * FROM pg_catalog.pg_policies WHERE schemaname IN ('public','nexora_certification') ORDER BY schemaname,tablename,policyname) q;

-- functions: Complete function/procedure definitions, input names/types/defaults, owners, definer/search_path/EXECUTE ACL
-- Metadata only: never invoke discovered application/trigger/operational functions; inspect definition text only
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT n.nspname,p.proname,p.oid::regprocedure::text AS signature,p.prokind,pg_get_userbyid(p.proowner) AS owner,
 p.prosecdef,p.provolatile,p.proconfig,p.proacl,p.proargnames,pg_get_function_identity_arguments(p.oid) AS identity_args,
 pg_get_function_arguments(p.oid) AS arguments,pg_get_function_result(p.oid) AS result,pg_get_functiondef(p.oid) AS definition
 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
 WHERE p.prokind IN ('f','p') AND (n.nspname IN ('public','nexora_certification') OR (n.nspname='auth' AND p.proname IN ('uid','role','jwt')))
 ORDER BY 1,2,3) q;

-- triggers: Enabled state, definitions, constraint-trigger deferral and trigger-function identity
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT n.nspname,c.relname,t.tgname,t.tgenabled,t.tgisinternal,t.tgdeferrable,t.tginitdeferred,
 t.tgfoid::regprocedure::text AS function,pg_get_triggerdef(t.oid) AS definition
 FROM pg_catalog.pg_trigger t JOIN pg_catalog.pg_class c ON c.oid=t.tgrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('public','nexora_certification') ORDER BY 1,2,3) q;

-- indexes: Index definitions, unique predicates, validity/readiness and index size
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT n.nspname,c.relname,i.indexrelid::regclass::text AS index,i.indisunique,i.indisprimary,i.indisvalid,i.indisready,
 pg_get_indexdef(i.indexrelid) AS definition,pg_relation_size(i.indexrelid) AS bytes
 FROM pg_catalog.pg_index i JOIN pg_catalog.pg_class c ON c.oid=i.indrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('public','nexora_certification') ORDER BY 1,2,3) q;

-- views: All reporting/reconciliation view definitions and security options
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT n.nspname,c.relname,c.reloptions,pg_get_userbyid(c.relowner) AS owner,c.relacl,pg_get_viewdef(c.oid,true) AS definition
 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('public','nexora_certification') AND c.relkind IN ('v','m') ORDER BY 1,2) q;

-- default_privileges: Global and schema defaults for all object-creator roles
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT pg_get_userbyid(d.defaclrole) AS owner,n.nspname,d.defaclobjtype,d.defaclacl
 FROM pg_catalog.pg_default_acl d LEFT JOIN pg_catalog.pg_namespace n ON n.oid=d.defaclnamespace ORDER BY 1,2,3) q;

-- role_settings: Credential-safe timeout/read-only settings only; no arbitrary connection GUCs
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT pg_get_userbyid(s.setrole) AS role,d.datname AS database,setting
 FROM pg_catalog.pg_db_role_setting s LEFT JOIN pg_catalog.pg_database d ON d.oid=s.setdatabase CROSS JOIN LATERAL unnest(s.setconfig) setting
 WHERE split_part(setting,'=',1) IN ('default_transaction_read_only','statement_timeout','lock_timeout','idle_in_transaction_session_timeout','search_path') ORDER BY 1,2,3) q;

-- effective_table_grants: Effective privileges including PUBLIC/inheritance and MAINTAIN, plus ownership
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT r.rolname,n.nspname,c.relname,p.privilege,has_table_privilege(r.oid,c.oid,p.privilege) AS effective
 FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('TRIGGER'),('REFERENCES'),('MAINTAIN')) p(privilege)
 WHERE r.rolname IN ('anon','authenticated','nexora_cert_ro') AND n.nspname IN ('public','nexora_certification') AND c.relkind IN ('r','p','v','m') ORDER BY 1,2,3,4) q;

-- effective_column_grants: Effective column SELECT/INSERT/UPDATE/REFERENCES; table revocation alone is insufficient
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT r.rolname,n.nspname,c.relname,a.attname,p.privilege,has_column_privilege(r.oid,c.oid,a.attnum,p.privilege) AS effective
 FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('REFERENCES')) p(privilege)
 WHERE r.rolname IN ('anon','authenticated','nexora_cert_ro') AND n.nspname IN ('public','nexora_certification')
 AND c.relkind IN ('r','p','v','m') AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,2,3,4,5) q;

-- effective_sequence_grants: USAGE/SELECT/UPDATE, never advance any sequence
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT r.rolname,n.nspname,c.relname,p.privilege,has_sequence_privilege(r.oid,c.oid,p.privilege) AS effective
 FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 CROSS JOIN (VALUES ('USAGE'),('SELECT'),('UPDATE')) p(privilege)
 WHERE r.rolname IN ('anon','authenticated','nexora_cert_ro') AND n.nspname IN ('public','nexora_certification') AND c.relkind='S' ORDER BY 1,2,3,4) q;

-- effective_function_grants: Effective EXECUTE on every user function including inherited PUBLIC grants
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT r.rolname,n.nspname,p.oid::regprocedure::text AS signature,p.prosecdef,
 has_function_privilege(r.oid,p.oid,'EXECUTE') AS effective FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_proc p
 JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE r.rolname IN ('anon','authenticated','nexora_cert_ro')
 AND p.prokind IN ('f','p') AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2,3) q;

-- dependency_graph: Dependants of obsolete routines; DROP without CASCADE compatibility
-- Dedicated login, independent staging identity and reviewed effective privileges
SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (SELECT pg_describe_object(d.classid,d.objid,d.objsubid) AS dependent,
 pg_describe_object(d.refclassid,d.refobjid,d.refobjsubid) AS referenced,d.deptype FROM pg_catalog.pg_depend d
 WHERE (d.refclassid='pg_proc'::regclass AND d.refobjid IN (SELECT oid FROM pg_catalog.pg_proc WHERE pronamespace='public'::regnamespace))
 OR (d.refclassid='pg_class'::regclass AND d.refobjid IN (SELECT oid FROM pg_catalog.pg_class WHERE relnamespace='public'::regnamespace)) ORDER BY 2,1) q;
