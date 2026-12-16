import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {applicationRpcCalls} from '../phase26a/contracts.mjs';

const directory='scripts/phase26c-a';
const artifactDirectory='artifacts/phase26c-a';
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const baseline=JSON.parse(fs.readFileSync(artifactDirectory+'/baseline.json'));
const canonical=JSON.parse(fs.readFileSync('artifacts/phase26a/20261116205027-878f46/postchecks.json')).catalog;
const calls=applicationRpcCalls(process.cwd());
const catalog=[];
function query(id,purpose,body,prerequisites='Dedicated login, independent staging identity and reviewed effective privileges'){
  catalog.push({id,purpose,prerequisites,sql:body.trim()});
}
const aggregate=select=>`SELECT coalesce(jsonb_agg(to_jsonb(q)), '[]'::jsonb) FROM (${select}) q`;
query('identity','Database/server/session identity and required dedicated role attributes',`SELECT jsonb_build_object(
 'observed_at',clock_timestamp(), 'database',current_database(), 'current_user',current_user,
 'session_user',session_user, 'version',version(), 'server_version_num',current_setting('server_version_num'),
 'read_only',current_setting('transaction_read_only'), 'superuser',r.rolsuper, 'bypassrls',r.rolbypassrls,
 'create_role',r.rolcreaterole, 'create_db',r.rolcreatedb, 'replication',r.rolreplication, 'login',r.rolcanlogin, 'inherit',r.rolinherit)
 FROM pg_catalog.pg_roles r WHERE r.rolname=current_user`);
query('roles','Safe role attributes; never pg_authid/passwords',aggregate(`SELECT rolname,rolsuper,rolinherit,rolcanlogin,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,rolconnlimit
 FROM pg_catalog.pg_roles ORDER BY rolname`));
query('role_memberships','All PostgreSQL 17 memberships including SET/INHERIT/ADMIN options',aggregate(`SELECT pg_get_userbyid(roleid) AS granted_role, pg_get_userbyid(member) AS member,
 pg_get_userbyid(grantor) AS grantor, admin_option,inherit_option,set_option FROM pg_catalog.pg_auth_members ORDER BY 1,2`));
query('schema_privileges','Effective USAGE/CREATE on application, Auth, history and reporting schemas',aggregate(`SELECT r.rolname,n.nspname,pg_get_userbyid(n.nspowner) AS owner,n.nspacl,
 has_schema_privilege(r.oid,n.oid,'USAGE') AS usage,has_schema_privilege(r.oid,n.oid,'CREATE') AS create
 FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_namespace n
 WHERE r.rolname IN ('anon','authenticated','nexora_cert_ro') AND n.nspname IN ('public','auth','storage','supabase_migrations','nexora_certification') ORDER BY 1,2`));
query('database_privileges','CONNECT, CREATE and TEMP effective access for audit/API roles',aggregate(`SELECT r.rolname,d.datname,d.datacl,
 has_database_privilege(r.oid,d.oid,'CONNECT') AS connect,has_database_privilege(r.oid,d.oid,'CREATE') AS create,
 has_database_privilege(r.oid,d.oid,'TEMP') AS temp FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_database d
 WHERE d.datname=current_database() AND r.rolname IN ('anon','authenticated','nexora_cert_ro') ORDER BY 1`));
query('migration_history','Migration names/versions and full recorded statements, not version equality alone',aggregate(`SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version`),'Explicit SELECT(version,name,statements) on history table; verify these columns first. Catalog result credential screening is mandatory');
query('tables','Relation types, owners, RLS/FORCE RLS, ACLs/options and approximate size',aggregate(`SELECT n.nspname,c.relname,c.relkind,pg_get_userbyid(c.relowner) AS owner,c.relrowsecurity,c.relforcerowsecurity,c.relacl,c.reloptions,
 c.reltuples AS estimated_rows,pg_total_relation_size(c.oid) AS bytes FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('public','nexora_certification') AND c.relkind IN ('r','p','v','m','S') ORDER BY 1,2`));
query('columns','Type/scale, nullability, identity/generation, defaults and column ACLs',aggregate(`SELECT n.nspname,c.relname,a.attname,a.attnum,format_type(a.atttypid,a.atttypmod) AS type,
 a.attnotnull,a.attidentity,a.attgenerated,a.attacl,pg_get_expr(d.adbin,d.adrelid) AS default_expression
 FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class c ON c.oid=a.attrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
 WHERE n.nspname IN ('public','nexora_certification') AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,2,4`));
query('constraints','CHECK, primary/unique/FK constraints including validation and deferral',aggregate(`SELECT n.nspname,c.conrelid::regclass::text AS relation,c.confrelid::regclass::text AS referenced_relation,
 c.conname,c.contype,c.convalidated,c.condeferrable,c.condeferred,pg_get_constraintdef(c.oid) AS definition
 FROM pg_catalog.pg_constraint c JOIN pg_catalog.pg_namespace n ON n.oid=c.connamespace WHERE n.nspname IN ('public','nexora_certification') ORDER BY 1,2,4`));
query('enum_types','All application enum labels/order; returned must be committed',aggregate(`SELECT n.nspname,t.typname,e.enumlabel,e.enumsortorder FROM pg_catalog.pg_type t
 JOIN pg_catalog.pg_namespace n ON n.oid=t.typnamespace JOIN pg_catalog.pg_enum e ON e.enumtypid=t.oid
 WHERE n.nspname='public' ORDER BY 1,2,4`));
query('policies','Every policy expression, permissiveness, command and role target',aggregate(`SELECT * FROM pg_catalog.pg_policies WHERE schemaname IN ('public','nexora_certification') ORDER BY schemaname,tablename,policyname`));
query('functions','Complete function/procedure definitions, input names/types/defaults, owners, definer/search_path/EXECUTE ACL',aggregate(`SELECT n.nspname,p.proname,p.oid::regprocedure::text AS signature,p.prokind,pg_get_userbyid(p.proowner) AS owner,
 p.prosecdef,p.provolatile,p.proconfig,p.proacl,p.proargnames,pg_get_function_identity_arguments(p.oid) AS identity_args,
 pg_get_function_arguments(p.oid) AS arguments,pg_get_function_result(p.oid) AS result,pg_get_functiondef(p.oid) AS definition
 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
 WHERE p.prokind IN ('f','p') AND (n.nspname IN ('public','nexora_certification') OR (n.nspname='auth' AND p.proname IN ('uid','role','jwt')))
 ORDER BY 1,2,3`),'Metadata only: never invoke discovered application/trigger/operational functions; inspect definition text only');
query('triggers','Enabled state, definitions, constraint-trigger deferral and trigger-function identity',aggregate(`SELECT n.nspname,c.relname,t.tgname,t.tgenabled,t.tgisinternal,t.tgdeferrable,t.tginitdeferred,
 t.tgfoid::regprocedure::text AS function,pg_get_triggerdef(t.oid) AS definition
 FROM pg_catalog.pg_trigger t JOIN pg_catalog.pg_class c ON c.oid=t.tgrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('public','nexora_certification') ORDER BY 1,2,3`));
query('indexes','Index definitions, unique predicates, validity/readiness and index size',aggregate(`SELECT n.nspname,c.relname,i.indexrelid::regclass::text AS index,i.indisunique,i.indisprimary,i.indisvalid,i.indisready,
 pg_get_indexdef(i.indexrelid) AS definition,pg_relation_size(i.indexrelid) AS bytes
 FROM pg_catalog.pg_index i JOIN pg_catalog.pg_class c ON c.oid=i.indrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('public','nexora_certification') ORDER BY 1,2,3`));
query('views','All reporting/reconciliation view definitions and security options',aggregate(`SELECT n.nspname,c.relname,c.reloptions,pg_get_userbyid(c.relowner) AS owner,c.relacl,pg_get_viewdef(c.oid,true) AS definition
 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('public','nexora_certification') AND c.relkind IN ('v','m') ORDER BY 1,2`));
query('default_privileges','Global and schema defaults for all object-creator roles',aggregate(`SELECT pg_get_userbyid(d.defaclrole) AS owner,n.nspname,d.defaclobjtype,d.defaclacl
 FROM pg_catalog.pg_default_acl d LEFT JOIN pg_catalog.pg_namespace n ON n.oid=d.defaclnamespace ORDER BY 1,2,3`));
query('role_settings','Credential-safe timeout/read-only settings only; no arbitrary connection GUCs',aggregate(`SELECT pg_get_userbyid(s.setrole) AS role,d.datname AS database,setting
 FROM pg_catalog.pg_db_role_setting s LEFT JOIN pg_catalog.pg_database d ON d.oid=s.setdatabase CROSS JOIN LATERAL unnest(s.setconfig) setting
 WHERE split_part(setting,'=',1) IN ('default_transaction_read_only','statement_timeout','lock_timeout','idle_in_transaction_session_timeout','search_path') ORDER BY 1,2,3`));
query('effective_table_grants','Effective privileges including PUBLIC/inheritance and MAINTAIN, plus ownership',aggregate(`SELECT r.rolname,n.nspname,c.relname,p.privilege,has_table_privilege(r.oid,c.oid,p.privilege) AS effective
 FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('TRIGGER'),('REFERENCES'),('MAINTAIN')) p(privilege)
 WHERE r.rolname IN ('anon','authenticated','nexora_cert_ro') AND n.nspname IN ('public','nexora_certification') AND c.relkind IN ('r','p','v','m') ORDER BY 1,2,3,4`));
query('effective_column_grants','Effective column SELECT/INSERT/UPDATE/REFERENCES; table revocation alone is insufficient',aggregate(`SELECT r.rolname,n.nspname,c.relname,a.attname,p.privilege,has_column_privilege(r.oid,c.oid,a.attnum,p.privilege) AS effective
 FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('REFERENCES')) p(privilege)
 WHERE r.rolname IN ('anon','authenticated','nexora_cert_ro') AND n.nspname IN ('public','nexora_certification')
 AND c.relkind IN ('r','p','v','m') AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,2,3,4,5`));
query('effective_sequence_grants','USAGE/SELECT/UPDATE, never advance any sequence',aggregate(`SELECT r.rolname,n.nspname,c.relname,p.privilege,has_sequence_privilege(r.oid,c.oid,p.privilege) AS effective
 FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 CROSS JOIN (VALUES ('USAGE'),('SELECT'),('UPDATE')) p(privilege)
 WHERE r.rolname IN ('anon','authenticated','nexora_cert_ro') AND n.nspname IN ('public','nexora_certification') AND c.relkind='S' ORDER BY 1,2,3,4`));
query('effective_function_grants','Effective EXECUTE on every user function including inherited PUBLIC grants',aggregate(`SELECT r.rolname,n.nspname,p.oid::regprocedure::text AS signature,p.prosecdef,
 has_function_privilege(r.oid,p.oid,'EXECUTE') AS effective FROM pg_catalog.pg_roles r CROSS JOIN pg_catalog.pg_proc p
 JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace WHERE r.rolname IN ('anon','authenticated','nexora_cert_ro')
 AND p.prokind IN ('f','p') AND n.nspname NOT IN ('pg_catalog','information_schema') ORDER BY 1,2,3`));
query('dependency_graph','Dependants of obsolete routines; DROP without CASCADE compatibility',aggregate(`SELECT pg_describe_object(d.classid,d.objid,d.objsubid) AS dependent,
 pg_describe_object(d.refclassid,d.refobjid,d.refobjsubid) AS referenced,d.deptype FROM pg_catalog.pg_depend d
 WHERE (d.refclassid='pg_proc'::regclass AND d.refobjid IN (SELECT oid FROM pg_catalog.pg_proc WHERE pronamespace='public'::regnamespace))
 OR (d.refclassid='pg_class'::regclass AND d.refobjid IN (SELECT oid FROM pg_catalog.pg_class WHERE relnamespace='public'::regnamespace)) ORDER BY 2,1`));

const historical=[];
function historicalQuery(id,table,predicate,purpose,migration,behavior,requires=[]){
 const sql=`SELECT jsonb_build_object('count',count(*)) FROM ${table} WHERE ${predicate}`;
 historical.push({id,purpose,table,migration,behavior,prerequisites:requires,rawTemplate:sql,aggregateViewQuery:`SELECT to_jsonb(v) FROM nexora_certification.${id} v`,reportingColumns:['count'],directExecutionAuthorized:false});
}
historicalQuery('blank_recommendation_titles','public.recommendations',"title IS NULL OR btrim(title)=''",'Blank titles allowed historically; accepted owner requirement to halt on real blank titles','0018 historic exception / 0024 governance gate','Do not replay 0018 or normalize data. 0024 insert guard does not repair existing blank rows');
historicalQuery('owner_cardinality',`(SELECT b.id FROM public.businesses b LEFT JOIN public.business_users m ON m.business_id=b.id GROUP BY b.id HAVING count(*) FILTER (WHERE m.role::text='owner')<>1) invalid`,'true','Workspaces with zero/multiple owners','0025','Migration rejects 23514; never choose a winner');
historicalQuery('invalid_owner_users','public.business_users m LEFT JOIN auth.users a ON a.id=m.user_id',"m.role::text='owner' AND a.id IS NULL",'Owner membership with invalid user FK','0025','Stop on orphan; no Auth user creation',['Auth users(id) visible only to reviewed reporting owner']);
historicalQuery('invalid_membership_parents','public.business_users m LEFT JOIN public.businesses b ON b.id=m.business_id LEFT JOIN auth.users a ON a.id=m.user_id','b.id IS NULL OR a.id IS NULL','Membership parent/user invariants','0025','Report cardinality/FK state; no cleanup',['Auth users(id) reporting-owner privilege']);
historicalQuery('duplicate_memberships','(SELECT business_id,user_id FROM public.business_users GROUP BY business_id,user_id HAVING count(*)>1) duplicate_rows','true','Duplicate tenant/user relationships','0025','Constraint drift or invalid old data; stop');
historicalQuery('unknown_member_roles','public.business_users',"role IS NULL OR role::text NOT IN ('owner','admin','member','viewer')",'Unknown/null business roles','0025/permission gate','Fail closed; no manager/staff introduction');
historicalQuery('invalid_expense_values','public.expenses',"amount IS NULL OR tax_amount IS NULL OR amount<0 OR tax_amount<0 OR amount::text IN ('NaN','Infinity','-Infinity') OR tax_amount::text IN ('NaN','Infinity','-Infinity') OR amount>999999999999.99 OR tax_amount>999999999999.99 OR amount<>round(amount,2) OR tax_amount<>round(tax_amount,2)",'Finite/nonnegative/range/scale expense validation','0026','Original guard rejects null/negative/nonfinite; unexpected type/range/scale requires review');
historicalQuery('duplicate_purchase_lines','(SELECT purchase_id,product_id FROM public.purchase_items WHERE product_id IS NOT NULL GROUP BY purchase_id,product_id HAVING count(*)>1) duplicate_rows','true','Repeated product line groups','0023 receiving eligibility','Preserved by migration; ambiguous product-based receiving is rejected');
historicalQuery('invalid_purchase_item_values','public.purchase_items',"quantity_ordered IS NULL OR quantity_received IS NULL OR unit_cost IS NULL OR quantity_ordered<=0 OR quantity_received<0 OR quantity_received>quantity_ordered OR unit_cost<0 OR quantity_ordered::text IN ('NaN','Infinity','-Infinity') OR quantity_received::text IN ('NaN','Infinity','-Infinity') OR unit_cost::text IN ('NaN','Infinity','-Infinity')",'Legacy receiving quantities/cost','0023 receiving eligibility','Preserve; unsafe operations require explicit decision');
historicalQuery('invalid_product_values','public.products',"stock_quantity IS NULL OR selling_price IS NULL OR unit_cost IS NULL OR tax_rate IS NULL OR stock_quantity<0 OR selling_price<0 OR unit_cost<0 OR tax_rate<0 OR tax_rate>100 OR stock_quantity::text IN ('NaN','Infinity','-Infinity') OR selling_price::text IN ('NaN','Infinity','-Infinity') OR unit_cost::text IN ('NaN','Infinity','-Infinity') OR tax_rate::text IN ('NaN','Infinity','-Infinity')",'Unknown/nonfinite stock/pricing/cost/tax','0022 cutover / 0023 operations','Unknown historical stock stays unknown; no fabricated opening movement');
historicalQuery('invalid_inventory_values','public.inventory',"quantity IS NULL OR quantity<0 OR quantity::text IN ('NaN','Infinity','-Infinity')",'Warehouse balance quality','0022 preservation','Preserve legacy warehouse discrepancy; verify actual column before use',['inventory.quantity exists']);
historicalQuery('legacy_stock_discrepancy',`(SELECT p.id,p.stock_quantity,coalesce(sum(t.quantity),0) movement_total FROM public.products p LEFT JOIN public.inventory_transactions t ON t.product_id=p.id AND t.business_id=p.business_id GROUP BY p.id,p.stock_quantity HAVING p.stock_quantity IS DISTINCT FROM coalesce(sum(t.quantity),0)) d`,'true','Signed legacy movement total versus stock balance','0022','Preserve both baseline observations; gap is not silently repaired');
historicalQuery('inventory_product_discrepancy',`(SELECT p.id,p.stock_quantity,sum(i.quantity) warehouse_total FROM public.products p LEFT JOIN public.inventory i ON i.product_id=p.id AND i.business_id=p.business_id GROUP BY p.id,p.stock_quantity HAVING p.stock_quantity IS DISTINCT FROM sum(i.quantity)) d`,'true','Product versus warehouse inventory balances','0022','Separate warehouse model/gap; preservation not reconciliation',['inventory.quantity exists']);
historicalQuery('duplicate_proposals','(SELECT business_id,recommendation_id,action_type FROM public.autopilot_actions WHERE recommendation_id IS NOT NULL GROUP BY business_id,recommendation_id,action_type HAVING count(*)>1) d','true','Duplicate proposal groups blocking unique identity index','0024','Abort, do not delete or merge');
historicalQuery('duplicate_order_keys','(SELECT business_id,idempotency_key FROM public.orders WHERE idempotency_key IS NOT NULL GROUP BY business_id,idempotency_key HAVING count(*)>1) d','true','Tenant-scoped idempotency duplicates','0022','Unique-index creation blocks; no blind replay');
historicalQuery('legacy_returned_orders','public.orders',"status::text='returned'",'Legacy returned/refund history before new link columns','0022/0023','Count for review, not claim all are refunds; new links not fabricated');
historicalQuery('unlinked_return_orders','public.orders',"status::text='returned' AND original_order_id IS NULL",'Returned rows without direct original-order link','0023 return eligibility','May include original fully returned sales; classify before calling orphan',['orders.original_order_id exists after 0022']);
historicalQuery('bad_return_counters','public.order_items',"returned_quantity<0 OR (quantity>0 AND returned_quantity>quantity) OR returned_quantity::text IN ('NaN','Infinity','-Infinity')",'Partial/full returned counters','0023','Do not recalculate/refund; data decision',['order_items.returned_quantity exists after 0022']);
historicalQuery('bad_order_arithmetic','public.orders',"subtotal IS NULL OR tax_amount IS NULL OR discount IS NULL OR total_amount IS NULL OR total_amount IS DISTINCT FROM subtotal+tax_amount-discount OR subtotal::text IN ('NaN','Infinity','-Infinity') OR tax_amount::text IN ('NaN','Infinity','-Infinity') OR discount::text IN ('NaN','Infinity','-Infinity') OR total_amount::text IN ('NaN','Infinity','-Infinity')",'Order header arithmetic including signed refunds','0023 financial eligibility','Preserve discrepancies; no financial rewrite');
historicalQuery('order_payment_discrepancy',`(SELECT o.id,o.total_amount,coalesce(sum(p.amount),0) payment_sum FROM public.orders o LEFT JOIN public.payments p ON p.order_id=o.id AND p.business_id=o.business_id GROUP BY o.id,o.total_amount HAVING o.total_amount IS DISTINCT FROM coalesce(sum(p.amount),0)) d`,'true','Payment sum versus stored order total','0023','Historical/unpaid orders may be legitimate; classify, not auto-repair');
historicalQuery('legacy_confidence_null','public.recommendations','confidence IS NULL','Nullable confidence preservation','0024','Preserved; no invented default confidence');
historicalQuery('legacy_object_evidence','public.recommendations',"jsonb_typeof(evidence)='object'",'Object-shaped historical JSONB evidence','0024','Preserved, no cast-to-array or deletion');
historicalQuery('legacy_statuses_categories','public.recommendations',"status IS NULL OR status NOT IN ('pending','accepted','in_progress','completed','dismissed','expired') OR category IS NULL OR btrim(category)=''",'Legacy status/category review','0018 / 0024','No automatic mapping beyond already accepted historical migration behavior');
historicalQuery('phase25_ledger_discrepancy','public.inventory_stock_reconciliation',"discrepancy IS DISTINCT FROM 0",'Postcutover reconciliation','0022–0023','Inspect new observed baseline plus ledger_version=25 movements',['0022 view exists; do not execute existing view until its definition is reviewed for side effects/credential exposure']);

// Extract the entire canonical reference map without calling its database function.
const boundarySource=fs.readFileSync('supabase/migrations/0022_phase25_integrity_boundaries.sql','utf8');
const mapSource=boundarySource.slice(boundarySource.indexOf('CREATE FUNCTION public.nexora_tenant_reference_map'),boundarySource.indexOf('REVOKE ALL ON FUNCTION public.nexora_tenant_reference_map'));
const references=[...mapSource.matchAll(/WHEN '([a-z_]+)' THEN '(\{[^']+\})'::jsonb/g)].map(m=>({table:m[1],references:JSON.parse(m[2])}));
const tenantSource=table=>table==='order_items'?{from:'public.order_items c LEFT JOIN public.orders parent ON parent.id=c.order_id',tenant:'parent.business_id'}:
 table==='purchase_items'?{from:'public.purchase_items c LEFT JOIN public.purchases parent ON parent.id=c.purchase_id',tenant:'parent.business_id'}:{from:`public.${table} c`,tenant:'c.business_id'};
const referencedSource=table=>table==='order_items'?{join:'public.order_items target LEFT JOIN public.orders target_parent ON target_parent.id=target.order_id',tenant:'target_parent.business_id'}:
 table==='purchase_items'?{join:'public.purchase_items target LEFT JOIN public.purchases target_parent ON target_parent.id=target.purchase_id',tenant:'target_parent.business_id'}:{join:`public.${table} target`,tenant:'target.business_id'};
for(const entry of references){
 for(const [column,target]of Object.entries(entry.references)){
  const source=tenantSource(entry.table),ref=referencedSource(target);
  const targetJoin=target==='order_items'?`public.order_items target ON target.id=c.${column} LEFT JOIN public.orders target_parent ON target_parent.id=target.order_id`:
   target==='purchase_items'?`public.purchase_items target ON target.id=c.${column} LEFT JOIN public.purchases target_parent ON target_parent.id=target.purchase_id`:
   `public.${target} target ON target.id=c.${column}`;
  historicalQuery(`tenant_${entry.table}_${column}`,`${source.from} LEFT JOIN ${targetJoin}`,`c.${column} IS NOT NULL AND (target.id IS NULL OR ${ref.tenant} IS DISTINCT FROM ${source.tenant})`,
   `Complete 0022 reference map: ${entry.table}.${column}→${target}`,'0022','Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision',column.startsWith('original_')?[`${entry.table}.${column} exists after 0022`]:[]);
 }
}
const guardTables=['orders','order_items','purchases','purchase_items','inventory','inventory_transactions','expenses','projects','invoices','payments','autopilot_actions','dataset_rows','data_imports','products','customers','suppliers','datasets','entities','business_events','goals','decision_scenarios'];
for(const table of guardTables){const src=tenantSource(table);historicalQuery(`missing_tenant_${table}`,src.from,`${src.tenant} IS NULL`,'Every 0022 tenant-guard relation has a valid tenant parent','0022','Missing tenant parent blocks migration');}
const plan={version:1,preparedAt:new Date().toISOString(),projectRef:'zhkvjxttphydtzpbraak',apiOrigin:'https://zhkvjxttphydtzpbraak.supabase.co',SQLExecuted:false,
 executionPolicy:'No execution in this mission. Future role/endpoint/view coverage approval required. Catalog SELECTs contain only metadata; historical runner SELECTs exact separately reviewed aggregate views, never raw templates.',catalog,historical,
 canonicalReferences:references,applicationRpcCalls:calls,expectedFunctions:canonical.functions.map(f=>({signature:f.signature,owner:f.owner,definer:f.security_definer,settings:f.settings,acl:f.acl,definitionSHA256:sha(f.definition)})),migrationHashes:baseline.migrationHashes};
for(const job of catalog)if(!job.sql.startsWith('SELECT')||job.sql.includes(';'))throw Error('Unexpected catalog statement');
for(const job of historical)if(!job.rawTemplate.startsWith('SELECT')||job.rawTemplate.includes(';')||!job.aggregateViewQuery.startsWith('SELECT'))throw Error('Unexpected historical statement');
const outputs={
 [directory+'/inspection-plan.json']:JSON.stringify(plan,null,2),
 [directory+'/catalog.sql']:catalog.map(q=>`-- ${q.id}: ${q.purpose}\n-- ${q.prerequisites}\n${q.sql};`).join('\n\n')+'\n',
 [directory+'/historical-templates.sql']:historical.map(q=>`-- DRAFT OWNER-REVIEW TEMPLATE ONLY: ${q.id}\n-- Requires: ${q.prerequisites.join(', ')||'validated schema and complete tenant visibility'}\n-- ${q.behavior}\n${q.rawTemplate};`).join('\n\n')+'\n',
 [directory+'/historical-aggregate-reads.sql']:historical.map(q=>`-- ${q.id}: ${q.purpose}\n-- Existing approved aggregate view required. No view is created here.\n${q.aggregateViewQuery};`).join('\n\n')+'\n',
 [artifactDirectory+'/prepared-query-inventory.json']:JSON.stringify({preparedAt:plan.preparedAt,catalogQueries:catalog.length,historicalQueries:historical.length,tenantReferenceEdges:references.reduce((n,r)=>n+Object.keys(r.references).length,0),tenantGuardTables:guardTables.length,applicationRpcCalls:calls.length,sqlExecuted:false,staticShapeChecks:true},null,2)
};
for(const[file,text]of Object.entries(outputs)){if(fs.existsSync(file))throw Error('Refuse to overwrite '+file);fs.writeFileSync(file,text,{flag:'wx'});}
console.log(outputs[artifactDirectory+'/prepared-query-inventory.json']);
