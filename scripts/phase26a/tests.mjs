import { applicationRpcCalls, verifyRpcContracts } from "./contracts.mjs"

const id = n => "00000000-0000-4000-8000-" + String(n).padStart(12, "0")
const lit = value => "'" + String(value).replaceAll("'", "''") + "'"
const json = value => lit(JSON.stringify(value)) + "::jsonb"
export async function runTests({ sql, root, result, database = "nexora_clean" }) {
  const A=id(100), B=id(200), users=[1,2,3,4,5,6,7,8].map(id), P=id(301), P2=id(302), PB=id(303), C=id(401), CB=id(402), S=id(501), SB=id(502)
  const calls = []
  const execute = async (query, actor = null, db = database) => {
    const context = actor ? `SET LOCAL ROLE authenticated; SELECT set_config('request.jwt.claim.sub',${lit(actor)},true); SELECT set_config('request.jwt.claim.role','authenticated',true);` : ""
    const r = await sql(db, context + query)
    const entry = { database: db, actor: actor ?? "privileged_setup_or_verification", sql: query,
      exit_code: r.code, sqlstate: r.stderr.match(/ERROR:\s+([A-Z0-9]{5}):/)?.[1] ?? null,
      stdout: r.stdout.trim(), stderr: r.stderr.trim() }
    calls.push(entry)
    return { ...r, value: r.stdout.trim().split(/\r?\n/).at(-1), sqlstate: entry.sqlstate }
  }
  const assert = (condition, message) => { if (!condition) throw new Error(message) }
  async function ok(query, actor = null) {
    const r = await execute(query, actor)
    assert(r.code===0, r.stderr)
    return r.value
  }
  async function truth(query, actor = null) { assert(await ok(query, actor)==="t", "Database assertion failed: " + query) }
  async function denied(query, actor, expected = null) {
    const r = await execute(query, actor)
    assert(r.code!==0, "Mutation unexpectedly succeeded: " + query)
    if (expected) assert(r.sqlstate===expected, "Unexpected SQLSTATE " + r.sqlstate + ": " + r.stderr)
  }
  async function test(name, body) {
    const started=performance.now(), before=calls.length
    try { await body(); result.tests.push({ name, status:"passed", duration_ms:Math.round(performance.now()-started), calls:calls.slice(before) }) }
    catch(e) { result.tests.push({ name, status:"failed", error:e.message, calls:calls.slice(before) }); result.failures.push(name+": "+e.message) }
    console.log(JSON.stringify({ test:name,status:result.tests.at(-1).status }))
  }
  let keyCounter=1000
  const key = () => id(keyCounter++)
  const checkout = (product=P, quantity=1, requestKey=key(), discount=0, customer=C) =>
    `SELECT public.process_pos_checkout_v26a('${A}',${customer ? lit(customer) : "NULL"},${discount},'cash',${json([{product_id:product,name:"Display",quantity,price:0,cost:0,tax:0}])},'${requestKey}');`
  const recommendation = k => ({rule_id:"LOCAL_INVENTORY",rule_version:"1.0",dedupe_key:k,title:"Local reorder",category:"inventory",priority:"high",priority_score:80,confidence:null,potential_impact:"Projection",impact_value:null,estimated_effort:"low",affected_entities:[{type:"product",id:P,name:"Product"}],evidence:{historical:"object"}})

  await ok(`INSERT INTO auth.users(id,email) VALUES ${users.map((u,i)=>`('${u}','local-${i}@example.invalid')`).join(",")};
    INSERT INTO public.businesses(id,name,slug) VALUES ('${A}','Local A','phase26a-a'),('${B}','Local B','phase26a-b');
    INSERT INTO public.business_users(business_id,user_id,role) VALUES ${users.map((u,i)=>`('${i<4?A:B}','${u}','${["owner","admin","member","viewer"][i%4]}')`).join(",")};
    INSERT INTO public.customers(id,business_id,name) VALUES ('${C}','${A}','A customer'),('${CB}','${B}','B customer');
    INSERT INTO public.suppliers(id,business_id,name) VALUES ('${S}','${A}','A supplier'),('${SB}','${B}','B supplier');
    INSERT INTO public.products(id,business_id,name,sku,selling_price,unit_cost,tax_rate,stock_quantity) VALUES
      ('${P}','${A}','Main','MAIN',10.05,3,5,20),('${P2}','${A}','Scarce','SCARCE',2,1,0,1),('${PB}','${B}','Other','OTHER',4,1,0,10);
    INSERT INTO public.inventory_stock_baselines(product_id,business_id,observed_balance,observed_legacy_movement_total)
      VALUES ('${P}','${A}',20,0),('${P2}','${A}',1,0),('${PB}','${B}',10,0);`)

  await test("actual application RPC names and parameters match PostgreSQL catalog",async()=>{
    const catalog=JSON.parse(await ok(`SELECT jsonb_agg(jsonb_build_object('name',proname,'args',coalesce(proargnames,ARRAY[]::text[]),'required',pronargs-pronargdefaults,'signature',oid::regprocedure::text)) FROM pg_proc WHERE pronamespace='public'::regnamespace;`))
    result.rpc_contracts={calls:applicationRpcCalls(root),catalog}
    assert(verifyRpcContracts(result.rpc_contracts.calls,catalog).length===0,JSON.stringify(verifyRpcContracts(result.rpc_contracts.calls,catalog)))
  })
  for(let i=0;i<8;i++) {
    const tenant=i<4?A:B, other=i<4?B:A, role=["owner","admin","member","viewer"][i%4], actor=users[i]
    await test(`role ${i+1} ${role}: real RLS read and cross-tenant isolation`,async()=>{
      await truth(`SELECT current_user='authenticated' AND NOT rolsuper AND NOT rolbypassrls FROM pg_roles WHERE rolname=current_user;`,actor)
      await truth(`SELECT count(*)=0 FROM public.products WHERE business_id='${other}';`,actor)
      await truth(`SELECT count(*)>0 FROM public.products WHERE business_id='${tenant}';`,actor)
      await denied(`INSERT INTO public.expenses(business_id,category,amount,expense_date) VALUES ('${other}','Other',1,CURRENT_DATE);`,actor,"42501")
      await denied(`UPDATE public.products SET selling_price=0 WHERE business_id='${tenant}';`,actor,"42501")
    })
    await test(`role ${i+1} ${role}: routine expense boundary`,async()=>{
      const q=`INSERT INTO public.expenses(id,business_id,category,amount,tax_amount,expense_date) VALUES ('${id(600+i)}','${tenant}','Other',0,1,CURRENT_DATE);`
      if(role==="viewer") await denied(q,actor,"42501"); else await ok(q,actor)
    })
  }
  await test("unknown capability and missing membership fail closed",async()=>{
    await truth(`SELECT NOT public.has_business_permission('${A}','unsupported.capability');`,users[0])
    await truth(`SELECT NOT public.has_business_permission('${A}','read');`,users[4])
  })
  await test("admin cannot assign, demote, remove or relocate owners",async()=>{
    await denied(`UPDATE public.business_users SET role='owner' WHERE business_id='${A}' AND user_id='${users[1]}';`,users[1],"42501")
    await ok(`UPDATE public.business_users SET role='member' WHERE business_id='${A}' AND user_id='${users[0]}'; DELETE FROM public.business_users WHERE business_id='${A}' AND user_id='${users[0]}';`,users[1])
    await truth(`SELECT count(*)=1 FROM public.business_users WHERE business_id='${A}' AND role='owner' AND user_id='${users[0]}';`)
    await denied(`UPDATE public.business_users SET business_id='${B}' WHERE business_id='${A}' AND user_id='${users[2]}';`,users[1],"23514")
    await denied(`SELECT public.transfer_business_ownership('${A}','${users[1]}');`,users[1],"42501")
    await denied(`SELECT public.transfer_business_ownership('${B}','${users[4]}');`,users[0],"42501")
    await denied(`SELECT public.transfer_business_ownership('${A}','${users[4]}');`,users[0],"23514")
    await denied(`SELECT set_config('nexora.owner_transfer_actor','${users[1]}',true); UPDATE public.business_users SET role='owner' WHERE business_id='${A}' AND user_id='${users[1]}';`,users[1],"42501")
  })
  await test("owner/admin legitimate non-owner membership edits remain available",async()=>{
    await ok(`UPDATE public.business_users SET role='viewer' WHERE business_id='${A}' AND user_id='${users[2]}'; UPDATE public.business_users SET role='member' WHERE business_id='${A}' AND user_id='${users[2]}';`,users[1])
    await ok(`UPDATE public.business_users SET role='viewer' WHERE business_id='${B}' AND user_id='${users[6]}';`,users[0])
    await truth(`SELECT role='member' FROM public.business_users WHERE business_id='${B}' AND user_id='${users[6]}';`)
  })
  await test("workspace creation retains one owner and direct ownerless creation is denied",async()=>{
    const workspace=await ok("SELECT public.create_business('New local workspace');",users[0])
    await truth(`SELECT count(*)=1 FROM public.business_users WHERE business_id='${workspace}' AND role='owner' AND user_id='${users[0]}';`)
    await denied(`INSERT INTO public.businesses(name,slug) VALUES ('Unowned','unowned');`,users[0],"42501")
    await denied(`DELETE FROM public.business_users WHERE business_id='${A}' AND role='owner';`,null,"23514")
  })
  await test("expense finite/nonnegative constraints and tenant references",async()=>{
    for(const [amount,tax] of [["-1","0"],["'NaN'::numeric","0"],["0","-1"],["0","'NaN'::numeric"],["'Infinity'::numeric","0"],["NULL","0"],["0","NULL"],["0.001","0"],["1","0.001"],["1000000000000","0"]])
      await denied(`INSERT INTO public.expenses(business_id,category,amount,tax_amount,expense_date) VALUES ('${A}','Other',${amount},${tax},CURRENT_DATE);`,users[2])
    await denied(`INSERT INTO public.expenses(business_id,category,amount,expense_date,supplier_id) VALUES ('${A}','Other',1,CURRENT_DATE,'${SB}');`,users[2],"23514")
    await ok(`INSERT INTO public.expenses(business_id,category,amount,tax_amount,expense_date) VALUES ('${A}','Unusual historical category',0,999999999999.99,CURRENT_DATE);`,users[2])
  })
  await test("expense retries create one event and edits/deletion retain immutable history",async()=>{
    const expense=id(650), q=`INSERT INTO public.expenses(id,business_id,category,amount,tax_amount,expense_date) VALUES ('${expense}','${A}','Rent',100,10,CURRENT_DATE);`
    await ok(q,users[2]);await denied(q,users[2],"23505")
    await truth(`SELECT count(*)=1 AND bool_and(actor_id='${users[2]}') FROM public.expense_events WHERE expense_id='${expense}';`)
    await ok(`UPDATE public.expenses SET amount=101 WHERE id='${expense}'; DELETE FROM public.expenses WHERE id='${expense}';`,users[2])
    await truth(`SELECT count(*)=3 AND count(*) FILTER(WHERE event_type='deleted' AND (before_record->>'amount')::numeric=101)=1 FROM public.expense_events WHERE expense_id='${expense}';`)
    await denied(`UPDATE public.expense_events SET actor_id=NULL;`,users[0],"42501")
  })

  let order, item
  await test("checkout uses catalog prices, exact rounded tax/discount and immutable receipt",async()=>{
    const k=key();order=await ok(checkout(P,2,k,1),users[2])
    await truth(`SELECT subtotal=20.10 AND tax_amount=1.01 AND discount=1 AND total_amount=20.11 FROM public.orders WHERE id='${order}';`)
    await truth(`SELECT amount=20.11 FROM public.payments WHERE order_id='${order}';`)
    await truth(`SELECT stock_quantity=18 FROM public.products WHERE id='${P}';`)
    assert(await ok(checkout(P,2,k,1),users[2])===order,"Receipt replay changed ID")
    await denied(checkout(P,1,k,1),users[2])
    item=await ok(`SELECT id FROM public.order_items WHERE order_id='${order}';`)
  })
  await test("checkout invalid quantities/totals/tenant inputs roll back",async()=>{
    await denied(checkout(P,-1),users[2])
    await denied(checkout(P,1,key(),100000),users[2])
    await denied(checkout(PB),users[2])
    await denied(checkout(P,1,key(),0,CB),users[2])
    await denied(checkout(P,1,key(),0),users[3],"42501")
  })
  await test("partial/full returns reconcile refunds, counters, status and stock",async()=>{
    assert(order&&item,"Checkout prerequisite failed")
    const k=key(), ret=`SELECT public.process_pos_return('${A}','${order}','Partial','${k}',${json([{order_item_id:item,quantity:1}])});`
    const first=await ok(ret,users[2]);assert(await ok(ret,users[2])===first,"Return replay changed ID")
    await truth(`SELECT returned_quantity=1 FROM public.order_items WHERE id='${item}';`)
    await denied(`SELECT public.process_pos_return('${A}','${order}','Excess','${key()}',${json([{order_item_id:item,quantity:2}])});`,users[2])
    const second=await ok(`SELECT public.process_pos_return('${A}','${order}','Rest','${key()}',${json([{order_item_id:item,quantity:1}])});`,users[2])
    await truth(`SELECT sum(total_amount)=-20.11 FROM public.orders WHERE original_order_id='${order}';`)
    await truth(`SELECT sum(amount)=-20.11 FROM public.payments WHERE order_id IN ('${first}','${second}');`)
    await truth(`SELECT status='returned' FROM public.orders WHERE id='${order}';`)
    await truth(`SELECT stock_quantity=20 FROM public.products WHERE id='${P}';`)
    await denied(`SELECT public.process_pos_return('${A}','${order}','Again','${key()}',NULL);`,users[2])
  })

  let purchase
  await test("atomic purchase creation and keyed receiving preserve totals and stock",async()=>{
    const lines=[{product_id:P,quantity_ordered:2,unit_cost:4}]
    purchase=await ok(`SELECT public.process_purchase_create('${A}','${S}',${json(lines)},'Local',CURRENT_DATE,'${key()}');`,users[2])
    const k=key(), receive=`SELECT public.process_stock_in('${A}','${purchase}',${json([{product_id:P,quantity_received:1,unit_cost:4}])},'${k}');`
    await ok(receive,users[2]);await ok(receive,users[2])
    await truth(`SELECT quantity_received=1 FROM public.purchase_items WHERE purchase_id='${purchase}';`)
    await truth(`SELECT count(*)=1 FROM public.inventory_transactions WHERE metadata->>'purchase_id'='${purchase}';`)
    await denied(`SELECT public.process_stock_in('${A}','${purchase}',${json([{product_id:P,quantity_received:2,unit_cost:4}])},'${key()}');`,users[2])
    await denied(`SELECT public.process_purchase_create('${A}','${SB}',${json(lines)},NULL,CURRENT_DATE,'${key()}');`,users[2])
    await denied(`SELECT public.process_purchase_create('${A}','${S}',${json([{product_id:PB,quantity_ordered:1,unit_cost:1}])},NULL,CURRENT_DATE,'${key()}');`,users[2])
    await denied(`SELECT public.cancel_purchase('${A}','${purchase}');`,users[2])
  })
  await test("product metadata, opening stock and manual stock permissions",async()=>{
    const product={name:"Opening",sku:"OPENING",selling_price:1,unit_cost:0,tax_rate:0,opening_stock:3}
    const created=await ok(`SELECT public.save_pos_product('${A}',${json(product)},'${key()}');`,users[0])
    await truth(`SELECT stock_quantity=3 FROM public.products WHERE id='${created}';`)
    await truth(`SELECT count(*)=1 AND sum(quantity)=3 FROM public.inventory_transactions WHERE product_id='${created}';`)
    await denied(`SELECT public.save_pos_product('${A}',${json({...product,sku:"DENIED"})},'${key()}');`,users[2],"42501")
    await denied(`SELECT public.atomic_stock_adjustment('${A}','${P}',1,'adjustment',0,NULL,'Count','${key()}');`,users[2],"42501")
    await denied(`SELECT public.atomic_stock_adjustment('${A}','${P}',-1000,'adjustment',0,NULL,'Count','${key()}');`,users[0])
    await ok(`SELECT public.atomic_stock_adjustment('${A}','${P}',1,'adjustment',0,NULL,'Count','${key()}');`,users[0])
  })
  let rec, action
  await test("recommendation refresh preserves null/object evidence and lifecycle events",async()=>{
    const payload=recommendation("local-rec")
    await ok(`SELECT count(*) FROM public.refresh_recommendations('${A}',${json([payload])});`,users[0])
    rec=await ok(`SELECT id FROM public.recommendations WHERE dedupe_key='local-rec';`)
    await ok(`SELECT public.transition_recommendation_status('${rec}','accepted',NULL);`,users[0])
    await ok(`SELECT count(*) FROM public.refresh_recommendations('${A}',${json([{...payload,confidence:99,evidence:[]}])});`,users[0])
    await truth(`SELECT status='accepted' AND confidence IS NULL AND jsonb_typeof(evidence)='object' FROM public.recommendations WHERE id='${rec}';`)
    await ok(`SELECT public.transition_recommendation_status('${rec}','in_progress',NULL); SELECT public.transition_recommendation_status('${rec}','completed','Done');`,users[0])
    await truth(`SELECT count(*)=3 AND bool_and(actor_id='${users[0]}') FROM public.recommendation_lifecycle_events WHERE recommendation_id='${rec}';`)
    await denied(`SELECT public.transition_recommendation_status('${rec}','completed',NULL);`,users[0])
    await denied(`SELECT public.transition_recommendation_status('${rec}','pending',NULL);`,users[4])
    await denied(`SELECT count(*) FROM public.refresh_recommendations('${A}',${json([payload])});`,users[2],"42501")
    await denied(`INSERT INTO public.recommendations(business_id,title,rule_id,dedupe_key,status) VALUES ('${A}','Forged','X','X','completed');`,users[0],"42501")
  })
  await test("recommendation dismissal and Autopilot dedupe/governance execute on PostgreSQL",async()=>{
    await ok(`SELECT count(*) FROM public.refresh_recommendations('${A}',${json([recommendation("action-rec"),recommendation("dismiss-rec")])});`,users[0])
    const dismissed=await ok(`SELECT id FROM public.recommendations WHERE dedupe_key='dismiss-rec';`)
    await ok(`SELECT public.transition_recommendation_status('${dismissed}','dismissed','No');`,users[0])
    const source=await ok(`SELECT id FROM public.recommendations WHERE dedupe_key='action-rec';`)
    const proposal=json([{recommendation_id:source,action_type:"inventory_reorder"}])
    await ok(`SELECT count(*) FROM public.propose_autopilot_actions('${A}',${proposal});`,users[0])
    await ok(`SELECT count(*) FROM public.propose_autopilot_actions('${A}',${proposal});`,users[0])
    action=await ok(`SELECT id FROM public.autopilot_actions WHERE recommendation_id='${source}';`)
    await truth(`SELECT count(*)=1 AND bool_and(status='pending_approval' AND confidence IS NULL) FROM public.autopilot_actions WHERE recommendation_id='${source}';`)
    await ok(`SELECT public.transition_autopilot_action_status('${action}','approved',NULL,NULL,NULL);`,users[0])
    await denied(`SELECT public.transition_autopilot_action_status('${action}','approved',NULL,NULL,NULL);`,users[0])
    await denied(`SELECT public.transition_autopilot_action_status('${action}','rejected','No',NULL,NULL);`,users[2],"42501")
    await denied(`SELECT public.transition_autopilot_action_status('${action}','rejected','No',NULL,NULL);`,users[4])
    await ok(`SELECT public.transition_autopilot_action_status('${action}','simulated',NULL,${json({type:"inventory_reorder"})},${json({isSimulated:true,disclaimer:"Simulated Projection — No Actual Business Data Modified",projectedMetrics:[]})});`,users[0])
    await truth(`SELECT count(*)=3 FROM public.autopilot_action_events WHERE action_id='${action}';`)
  })
  await test("existing audit objects and future postgres/supabase_admin defaults are least privilege",async()=>{
    const tables=["recommendation_lifecycle_events","autopilot_action_events","expense_events","business_ownership_events","operation_receipts","inventory_transactions"]
    for(const tab of tables)for(const privilege of ["INSERT","UPDATE","DELETE","TRUNCATE","TRIGGER","REFERENCES","MAINTAIN"])
      await truth(`SELECT NOT has_table_privilege('authenticated','public.${tab}','${privilege}');`)
    for(const owner of ["postgres","supabase_admin"]) {
      const tag=owner.replaceAll("_","")
      await ok(`SET LOCAL ROLE ${owner}; CREATE TABLE public.future_${tag}(id integer); CREATE SEQUENCE public.future_${tag}_seq; CREATE FUNCTION public.future_${tag}_fn() RETURNS int LANGUAGE sql AS 'SELECT 1';`)
      await truth(`SELECT NOT has_table_privilege('authenticated','public.future_${tag}','SELECT') AND NOT has_sequence_privilege('authenticated','public.future_${tag}_seq','USAGE') AND NOT has_function_privilege('authenticated','public.future_${tag}_fn()','EXECUTE') AND NOT has_function_privilege('anon','public.future_${tag}_fn()','EXECUTE');`)
    }
    await denied("TRUNCATE public.expense_events;",users[0],"42501")
    await ok(`INSERT INTO public.business_events(business_id,event_type,title) VALUES ('${A}','local','Legitimate event');`,users[0])
    await denied(`DELETE FROM public.business_events WHERE business_id='${A}';`,users[0],"42501")
  })
  await test("movement reconciliation remains exact after all committed operations",async()=>{
    await truth("SELECT count(*)=0 FROM public.inventory_stock_reconciliation WHERE discrepancy IS DISTINCT FROM 0;")
    await truth("SELECT count(*)=0 FROM public.products WHERE stock_quantity<0;")
  })
  return {execute,ok,truth,denied,test,assert,key,checkout,A,B,users,P,P2,PB,C,S,purchase,rec,action,id,json,lit}
}
