import fs from 'node:fs'
import path from 'node:path'
const H='90000000-0000-4000-8000-'
export async function historyPreflight({sql,root,result,file}) {
  const version=Number(file.slice(0,4)),db='nexora_history'
  const source=fs.readFileSync(path.join(root,'supabase/migrations',file),'utf8')
  result.historical_checks??=[]
  const run=async(q)=>{const r=await sql(db,q);if(r.code!==0)throw new Error(r.stderr);return r.stdout.trim()}
  if(version===18) {
    await run(`CREATE TABLE phase26a_evidence.historical_recommendations AS SELECT id,to_jsonb(r) AS original FROM public.recommendations r;`)
  }
  if(version===22) {
    await run(`CREATE TABLE phase26a_evidence.historical_rows(table_name text,id uuid,original jsonb);`)
    for(const table of ['businesses','business_users','products','inventory','inventory_transactions','purchases','purchase_items','orders','order_items','payments','expenses'])
      await run(`INSERT INTO phase26a_evidence.historical_rows SELECT '${table}',id,to_jsonb(r) FROM public.${table} r;`)
  }
  const cases=version===18?[['blank-title',`UPDATE public.recommendations SET title=' ' WHERE id='${H}000000000201';`]]
    :version===22?[['cross-tenant-expense-supplier',`INSERT INTO public.businesses(id,name,slug) VALUES ('${H}000000000999','Invalid tenant','invalid-local'); INSERT INTO public.suppliers(id,business_id,name) VALUES ('${H}000000000998','${H}000000000999','Invalid reference'); UPDATE public.expenses SET supplier_id='${H}000000000998' WHERE id='${H}000000000501';`]]
    :version===25?[['multiple-owners',`UPDATE public.business_users SET role='owner' WHERE user_id='${H}000000000002';`]]
    :version===26?[['expense-NaN',`UPDATE public.expenses SET amount='NaN' WHERE id='${H}000000000501';`],['expense-negative',`UPDATE public.expenses SET amount=-1 WHERE id='${H}000000000501';`]]:[]
  for(const [name,fixture] of cases) {
    const before=await run(`SELECT jsonb_build_object('members',(SELECT jsonb_agg(to_jsonb(m) ORDER BY id) FROM public.business_users m),'expenses',(SELECT jsonb_agg(to_jsonb(e) ORDER BY id) FROM public.expenses e),'recommendations',(SELECT jsonb_agg(to_jsonb(r) ORDER BY id) FROM public.recommendations r))::text;`)
    const r=await sql(db,fixture+'\n'+source)
    const after=await run(`SELECT jsonb_build_object('members',(SELECT jsonb_agg(to_jsonb(m) ORDER BY id) FROM public.business_users m),'expenses',(SELECT jsonb_agg(to_jsonb(e) ORDER BY id) FROM public.expenses e),'recommendations',(SELECT jsonb_agg(to_jsonb(r) ORDER BY id) FROM public.recommendations r))::text;`)
    const state=r.stderr.match(/ERROR:\s+([A-Z0-9]{5}):/)?.[1]
    const success=r.code!==0&&before===after&&state==='23514'
    result.historical_checks.push({name,migration:file,fixture_sql:fixture,exit_code:r.code,sqlstate:state,error:r.stderr,rolled_back:before===after,status:success?'passed':'failed'})
    if(!success)throw new Error('Historical negative preflight failed: '+name+'\n'+r.stderr)
  }
}
export async function historyPostconditions({sql,result}) {
  const db='nexora_history',queries=[]
  for(const table of ['businesses','business_users','products','inventory','inventory_transactions','purchases','purchase_items','orders','order_items','payments','expenses']) {
    queries.push([table+': original columns preserved',`SELECT count(*)=0 FROM phase26a_evidence.historical_rows h LEFT JOIN public.${table} r ON r.id=h.id WHERE h.table_name='${table}' AND (r.id IS NULL OR NOT(to_jsonb(r) @> h.original));`])
  }
  const differences=await sql(db,`SELECT jsonb_agg(jsonb_build_object('id',h.id,'column',k.key,'original',k.value,'current',to_jsonb(r)->k.key)) FROM phase26a_evidence.historical_recommendations h JOIN public.recommendations r ON r.id=h.id CROSS JOIN LATERAL jsonb_each(h.original) k WHERE k.value IS DISTINCT FROM to_jsonb(r)->k.key;`)
  if(differences.code!==0)throw new Error(differences.stderr)
  result.historical_recommendation_differences=JSON.parse(differences.stdout.trim())
  result.historical_exceptions=[{migration:'0018',finding:'Historical recommendation updated_at changes during legacy backfill; new maps to pending. Original columns are compared explicitly and timestamp loss is not certified as preserved.',decision:'Product Owner review required; migration 0018 remains unchanged.'},{migration:'0018',finding:'Blank historical title is permitted by 0001 but rejected by 0018.',decision:'Explicit data decision required if present; no deletion or rewrite performed.'}]
  queries.push(['recommendation content/null/object evidence preserved excluding recorded status/timestamp changes',`SELECT count(*)=0 FROM phase26a_evidence.historical_recommendations h LEFT JOIN public.recommendations r ON r.id=h.id WHERE r.id IS NULL OR NOT(to_jsonb(r) @> (h.original-'status'-'updated_at')) OR r.status IS DISTINCT FROM CASE WHEN h.original->>'status'='new' THEN 'pending' ELSE h.original->>'status' END;`])
  queries.push(['cutover inventory discrepancy retained',`SELECT observed_balance=7 AND observed_legacy_movement_total=2 FROM public.inventory_stock_baselines WHERE product_id='${H}000000000301';`])
  queries.push(['nullable unknown stock preserved',`SELECT stock_quantity IS NULL AND unit_cost IS NULL FROM public.products WHERE id='${H}000000000302';`])
  queries.push(['historical expense baseline has no fabricated actor',`SELECT count(*)=1 AND bool_and(actor_id IS NULL AND event_type='historical_baseline' AND after_record @> h.original) FROM public.expense_events e JOIN phase26a_evidence.historical_rows h ON h.id=e.expense_id AND h.table_name='expenses';`])
  for(const [name,query] of queries) {
    const r=await sql(db,query),success=r.code===0&&r.stdout.trim()==='t'
    result.historical_checks.push({name,sql:query,exit_code:r.code,stdout:r.stdout.trim(),stderr:r.stderr,status:success?'passed':'failed'})
    if(!success)result.failures.push('Historical preservation failed: '+name+' '+r.stderr)
  }
  const actor=`SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub','${H}000000000001',true); SELECT set_config('request.jwt.claim.role','authenticated',true);`
  for(const [name,query] of [
    ['repeated historical purchase lines fail clearly',`SELECT public.process_stock_in('${H}000000000100','${H}000000000601','[{"product_id":"${H}000000000301","quantity_received":1,"unit_cost":3}]','${H}000000000910');`],
    ['unlinked historical return does not masquerade as eligible sale',`SELECT public.process_pos_return('${H}000000000100','${H}000000000702','Historical','${H}000000000911',NULL);`],
    ['unknown historical stock/cost checkout fails clearly',`SELECT public.process_pos_checkout_v26a('${H}000000000100',NULL,0,'cash','[{"product_id":"${H}000000000302","quantity":1}]','${H}000000000912');`]
  ]) {
    const r=await sql(db,actor+query),success=r.code!==0
    result.historical_checks.push({name,sql:query,exit_code:r.code,sqlstate:r.stderr.match(/ERROR:\s+([A-Z0-9]{5}):/)?.[1],error:r.stderr,status:success?'passed':'failed'})
    if(!success)result.failures.push('Historical rejection failed: '+name)
  }
}
