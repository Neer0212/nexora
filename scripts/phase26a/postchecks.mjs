import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
const docker='C:\\Users\\Neer\\AppData\\Local\\Programs\\DockerDesktop\\resources\\bin\\docker.exe'
const file=process.argv[2]
if(!file||!/^artifacts\/phase26a\/\d{14}-[a-f0-9]{6}\/results\.json$/.test(file))throw new Error('Expected an existing local certification evidence path')
const previous=JSON.parse(fs.readFileSync(file)),container='nexora-phase26a-'+previous.runId
if(previous.container!==container||previous.network!=='none')throw new Error('Local target evidence invalid')
const results={source:file,container,tests:[],catalog:null}
function command(args,input){return new Promise((resolve,reject)=>{
  const child=spawn(docker,['--context','desktop-linux',...args],{windowsHide:true,shell:false,stdio:['pipe','pipe','pipe']})
  let stdout='',stderr='';child.stdout.on('data',c=>stdout+=c);child.stderr.on('data',c=>stderr+=c);child.on('error',reject);child.on('close',code=>resolve({code,stdout,stderr}));child.stdin.end(input)
})}
const inspected=await command(['inspect',container,'--format','{{json .HostConfig.NetworkMode}} {{json .HostConfig.PortBindings}} {{index .Config.Labels "nexora.phase"}}'])
if(inspected.code!==0||inspected.stdout.trim()!=='"none" {} 26a')throw new Error('Container isolation verification failed')
async function sql(query,actor=null){
  const prefix=actor?`SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${actor}',true); SELECT set_config('request.jwt.claim.role','authenticated',true);`:''
  const r=await command(['exec','-i',container,'psql','-X','-U','postgres','-d','nexora_clean','-Atq','--set','ON_ERROR_STOP=1','--set','VERBOSITY=verbose','--single-transaction','-f','-'],prefix+query)
  return {...r,value:r.stdout.trim().split(/\r?\n/).at(-1),sqlstate:r.stderr.match(/ERROR:\s+([A-Z0-9]{5}):/)?.[1]??null,query,actor}
}
async function ok(query,actor){const r=await sql(query,actor);if(r.code!==0)throw new Error(r.stderr);return r.value}
const A='00000000-0000-4000-8000-000000000100',owner='00000000-0000-4000-8000-000000000001',member='00000000-0000-4000-8000-000000000003'
async function test(name,fn){const calls=[];const execute=async(q,a)=>{const r=await sql(q,a);calls.push(r);return r};try{await fn(execute);results.tests.push({name,status:'passed',calls})}catch(e){results.tests.push({name,status:'failed',error:e.message,calls});process.exitCode=1}console.log(name+': '+results.tests.at(-1).status)}
const assert=(condition,text)=>{if(!condition)throw new Error(text)}
await test('PostgreSQL enum addition cannot be consumed before transaction commit',async(execute)=>{
  const r=await execute("ALTER TYPE public.order_status ADD VALUE 'local_uncommitted_test'; SELECT 'local_uncommitted_test'::public.order_status;")
  assert(r.code!==0&&r.sqlstate==='55P04','Expected unsafe enum use SQLSTATE 55P04')
  assert(await ok("SELECT NOT EXISTS(SELECT 1 FROM pg_enum WHERE enumtypid='public.order_status'::regtype AND enumlabel='local_uncommitted_test');")==='t','Failed enum transaction was not rolled back')
})
await test('valid cancellation records actor and is replay-safe',async(execute)=>{
  const purchase=await ok(`SELECT public.process_purchase_create('${A}','00000000-0000-4000-8000-000000000501','[{"product_id":"00000000-0000-4000-8000-000000000301","quantity_ordered":1,"unit_cost":4}]',NULL,CURRENT_DATE,'00000000-0000-4000-8000-000000004001');`,member)
  const q=`SELECT public.cancel_purchase('${A}','${purchase}');`
  assert((await execute(q,member)).code===0,'Valid cancellation failed')
  assert((await execute(q,member)).code===0,'Cancellation retry failed')
  const r=await execute(`SELECT status='cancelled' AND (SELECT count(*)=1 AND bool_and(actor_id='${member}') FROM public.operation_receipts WHERE operation='purchase_cancel' AND result->>'id'='${purchase}') FROM public.purchases WHERE id='${purchase}';`)
  assert(r.value==='t','Cancellation state or actor receipt inconsistent')
})
await test('ownership transfer rolls back both roles and audit after injected failure',async(execute)=>{
  const before=await ok(`SELECT jsonb_agg(to_jsonb(m) ORDER BY id)::text FROM public.business_users m WHERE business_id='${A}';`)
  await ok(`CREATE FUNCTION public.phase26a_fail_owner() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Injected ownership audit failure' USING ERRCODE='P0001'; END $$; CREATE TRIGGER phase26a_fail_owner BEFORE INSERT ON public.business_ownership_events FOR EACH ROW EXECUTE FUNCTION public.phase26a_fail_owner();`)
  try {
    const r=await execute(`SELECT public.transfer_business_ownership('${A}','${member}');`,owner)
    assert(r.code!==0&&r.sqlstate==='P0001','Expected injected audit failure')
    assert(await ok(`SELECT jsonb_agg(to_jsonb(m) ORDER BY id)::text FROM public.business_users m WHERE business_id='${A}';`)===before,'Ownership roles changed after rollback')
    assert(await ok(`SELECT count(*)=2 FROM public.business_ownership_events WHERE business_id='${A}';`)==='t','Rolled-back transfer created event')
  } finally {await ok('DROP TRIGGER phase26a_fail_owner ON public.business_ownership_events; DROP FUNCTION public.phase26a_fail_owner();')}
})
const catalogQuery=`SELECT jsonb_build_object(
 'functions',(SELECT jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'owner',pg_get_userbyid(proowner),'security_definer',prosecdef,'settings',proconfig,'acl',proacl,'definition',pg_get_functiondef(p.oid))) FROM pg_proc p WHERE pronamespace='public'::regnamespace AND prokind='f'),
 'policies',(SELECT jsonb_agg(to_jsonb(p)) FROM pg_policies p WHERE schemaname='public'),
 'constraints',(SELECT jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'name',conname,'definition',pg_get_constraintdef(oid),'validated',convalidated)) FROM pg_constraint WHERE connamespace='public'::regnamespace),
 'tables',(SELECT jsonb_agg(jsonb_build_object('table',c.oid::regclass::text,'owner',pg_get_userbyid(relowner),'rls',relrowsecurity,'acl',relacl)) FROM pg_class c WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p','v')),
 'default_privileges',(SELECT jsonb_agg(to_jsonb(d)) FROM pg_default_acl d),
 'roles',(SELECT jsonb_agg(jsonb_build_object('name',rolname,'superuser',rolsuper,'bypassrls',rolbypassrls,'inherit',rolinherit,'login',rolcanlogin)) FROM pg_roles),
 'memberships',(SELECT jsonb_agg(to_jsonb(m)) FROM pg_auth_members m),
 'migration_history',(SELECT jsonb_agg(to_jsonb(m) ORDER BY version) FROM phase26a_evidence.migrations m)
 );`
results.catalog=JSON.parse(await ok(catalogQuery))
fs.writeFileSync(path.join(path.dirname(file),'postchecks.json'),JSON.stringify(results,null,2))
