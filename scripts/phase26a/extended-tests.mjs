export async function extendedTests(c, result) {
  const {ok,truth,denied,test,assert,execute,key,checkout,A,B,users,P,P2,PB,S,id,json,lit}=c
  async function concurrent(queries,actor=users[2]) {
    const start=await ok("SELECT (clock_timestamp()+interval '2 seconds')::text;")
    const prefix=`SELECT json_build_object('backend_pid',pg_backend_pid(),'ready',clock_timestamp(),'barrier',${lit(start)}); SELECT pg_sleep(GREATEST(0,extract(epoch FROM (${lit(start)}::timestamptz-clock_timestamp()))));`
    const outcomes=await Promise.all(queries.map(q=>execute(prefix+q,actor)))
    const markers=outcomes.map(o=>JSON.parse(o.stdout.split(/\r?\n/).find(line=>line.startsWith('{'))))
    assert(new Set(markers.map(m=>m.backend_pid)).size===queries.length,'Distinct PostgreSQL backends required')
    assert(markers.every(m=>Date.parse(m.ready)<Date.parse(start)),'Requests missed shared barrier')
    result.concurrency??=[];result.concurrency.push({barrier:start,markers,outcomes:outcomes.map(o=>({code:o.code,sqlstate:o.sqlstate,value:o.value}))})
    return outcomes
  }
  const ret=(order,items,k=key())=>`SELECT public.process_pos_return('${A}','${order}','Local','${k}',${items===null?'NULL':json(items)});`
  const create=(qty=2,k=key())=>`SELECT public.process_purchase_create('${A}','${S}',${json([{product_id:P,quantity_ordered:qty,unit_cost:4}])},NULL,CURRENT_DATE,'${k}');`
  const receive=(purchase,qty,k=key())=>`SELECT public.process_stock_in('${A}','${purchase}',${json([{product_id:P,quantity_received:qty,unit_cost:4}])},'${k}');`
  const snapshot=()=>ok(`SELECT jsonb_build_object('orders',(SELECT jsonb_agg(to_jsonb(o) ORDER BY id) FROM public.orders o),'items',(SELECT jsonb_agg(to_jsonb(i) ORDER BY id) FROM public.order_items i),'payments',(SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM public.payments p),'products',(SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM public.products p),'purchases',(SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM public.purchases p),'purchase_items',(SELECT jsonb_agg(to_jsonb(p) ORDER BY id) FROM public.purchase_items p),'movements',(SELECT jsonb_agg(to_jsonb(m) ORDER BY id) FROM public.inventory_transactions m),'receipts',(SELECT jsonb_agg(to_jsonb(r) ORDER BY business_id,operation,idempotency_key) FROM public.operation_receipts r))::text;`)
  async function failure(q,retry,operation) {
    await ok(`CREATE FUNCTION public.phase26a_injected_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Local injected post-operation failure' USING ERRCODE='P0001'; END $$; CREATE TRIGGER phase26a_injected_failure AFTER INSERT ON public.operation_receipts FOR EACH ROW WHEN(NEW.operation='${operation}') EXECUTE FUNCTION public.phase26a_injected_failure();`)
    const before=await snapshot()
    try {await denied(q,users[2],'P0001');assert(await snapshot()===before,'Failed transaction changed database state')}
    finally {await ok('DROP TRIGGER phase26a_injected_failure ON public.operation_receipts; DROP FUNCTION public.phase26a_injected_failure();')}
    await ok(retry??q,users[2])
  }
  await test('concurrent scarce-stock checkouts: exactly one sale commits',async()=>{
    const out=await concurrent([checkout(P2),checkout(P2)])
    assert(out.filter(o=>o.code===0).length===1,'One scarce-stock checkout must succeed')
    await truth(`SELECT stock_quantity=0 FROM public.products WHERE id='${P2}';`)
    await truth(`SELECT count(*)=1 AND sum(quantity)=-1 FROM public.inventory_transactions WHERE product_id='${P2}' AND transaction_type='sale';`)
  })
  await test('simultaneous same-key checkout and lost-response retry create one sale',async()=>{
    const k=key(),q=checkout(P,1,k),before=Number(await ok(`SELECT stock_quantity FROM public.products WHERE id='${P}';`))
    const out=await concurrent([q,q]);assert(out.every(o=>o.code===0)&&out[0].value===out[1].value,'Concurrent replay mismatch')
    assert(await ok(q,users[2])===out[0].value,'Lost response replay mismatch')
    await truth(`SELECT count(*)=1 FROM public.orders WHERE idempotency_key='${k}';`)
    await truth(`SELECT stock_quantity=${before-1} FROM public.products WHERE id='${P}';`)
  })
  await test('concurrent partial returns preserve refund, quantities and movements',async()=>{
    const order=await ok(checkout(P,2),users[2]),item=await ok(`SELECT id FROM public.order_items WHERE order_id='${order}';`)
    const out=await concurrent([ret(order,[{order_item_id:item,quantity:1}]),ret(order,[{order_item_id:item,quantity:1}])]);assert(out.every(o=>o.code===0),'Both partial returns must commit')
    await truth(`SELECT returned_quantity=2 FROM public.order_items WHERE id='${item}';`)
    await truth(`SELECT sum(total_amount)=-(SELECT total_amount FROM public.orders WHERE id='${order}') AND count(*)=2 FROM public.orders WHERE original_order_id='${order}';`)
    await truth(`SELECT count(*)=2 AND sum(quantity)=2 FROM public.inventory_transactions WHERE metadata->>'original_order_id'='${order}';`)
    await truth(`SELECT sum(amount)=-(SELECT total_amount FROM public.orders WHERE id='${order}') FROM public.payments WHERE order_id IN(SELECT id FROM public.orders WHERE original_order_id='${order}');`)
    await denied(ret(order,null),users[2])
  })
  await test('concurrent receiving and duplicate receiving keys remain bounded',async()=>{
    const purchase=await ok(create(2),users[2]),out=await concurrent([receive(purchase,1),receive(purchase,1)])
    assert(out.every(o=>o.code===0),'Both bounded receipts must commit')
    await truth(`SELECT quantity_received=2 FROM public.purchase_items WHERE purchase_id='${purchase}';`)
    await truth(`SELECT count(*)=2 AND sum(quantity)=2 FROM public.inventory_transactions WHERE metadata->>'purchase_id'='${purchase}';`)
    const next=await ok(create(1),users[2]),k=key(),q=receive(next,1,k),replay=await concurrent([q,q]);assert(replay.every(o=>o.code===0),'Concurrent receive replay must succeed')
    await truth(`SELECT count(*)=1 AND sum(quantity)=1 FROM public.inventory_transactions WHERE metadata->>'purchase_id'='${next}';`)
    await denied(receive(next,1),users[2])
  })
  await test('checkout rollback after order/payment/stock work and retry are atomic',async()=>{await failure(checkout(P,1,key()),null,'checkout')})
  await test('return rollback after refund/counter/stock work and retry are atomic',async()=>{
    const order=await ok(checkout(P),users[2]);await failure(ret(order,null),null,'return')
    await truth(`SELECT status='returned' FROM public.orders WHERE id='${order}';`)
  })
  await test('purchase header/items and receiving rollback then retry are atomic',async()=>{
    await failure(create(),null,'purchase_create')
    const purchase=await ok(create(),users[2]);await failure(receive(purchase,1),null,'purchase_receive')
  })
  await test('fractional and zero-value checkout/returns allocate every cent',async()=>{
    const custom=[{product_id:null,name:'Fractional',quantity:3,price:0.01,cost:0,tax:0}],k=key()
    const order=await ok(`SELECT public.process_pos_checkout_v26a('${A}',NULL,0.01,'cash',${json(custom)},'${k}');`,users[2])
    const item=await ok(`SELECT id FROM public.order_items WHERE order_id='${order}';`)
    for(const qty of [0.001,0.999,1,1]) await ok(ret(order,[{order_item_id:item,quantity:qty}]),users[2])
    await truth(`SELECT sum(total_amount)=-0.02 AND max(total_amount)<=0 FROM public.orders WHERE original_order_id='${order}';`)
    const zero=await ok(`SELECT public.process_pos_checkout_v26a('${A}',NULL,0,'cash',${json([{product_id:null,name:'Free',quantity:1,price:0,cost:0,tax:0}])},'${key()}');`,users[2])
    await ok(ret(zero,null),users[2]);await truth(`SELECT total_amount=0 AND status='returned' FROM public.orders WHERE id='${zero}';`)
  })
  await test('all role capabilities and operational boundaries agree with approved policy',async()=>{
    for(let i=0;i<8;i++) {
      const actor=users[i],tenant=i<4?A:B,role=i%4,product=i<4?P:PB
      for(const cap of ['customers.write','suppliers.write','sales.create','returns.create','purchases.write','purchases.receive','expenses.write','products.write','stock.adjust','governance.manage','workspace.manage']) {
        const allowed=role<2||(role===2&&!['products.write','stock.adjust','governance.manage','workspace.manage'].includes(cap))
        await truth(`SELECT public.has_business_permission('${tenant}','${cap}')=${allowed};`,actor)
      }
      const customer=id(800+i),supplier=id(850+i)
      const q=`INSERT INTO public.customers(id,business_id,name) VALUES ('${customer}','${tenant}','Role customer'); INSERT INTO public.suppliers(id,business_id,name) VALUES ('${supplier}','${tenant}','Role supplier');`
      if(role===3) await denied(q,actor,'42501');else await ok(q,actor)
      const adjustment=`SELECT public.atomic_stock_adjustment('${tenant}','${product}',1,'adjustment',1,NULL,'Role test','${key()}');`
      if(role<2)await ok(adjustment,actor);else await denied(adjustment,actor,'42501')
    }
  })
  await test('Autopilot rejection, invalid transition and direct mutation protections',async()=>{
    await denied(`SELECT public.transition_autopilot_action_status('${c.action}','rejected','Reviewed',NULL,NULL);`,users[0])
    await ok(`SELECT public.transition_autopilot_action_status('${c.action}','pending_approval',NULL,NULL,NULL);`,users[0])
    await ok(`SELECT public.transition_autopilot_action_status('${c.action}','rejected','Reviewed',NULL,NULL);`,users[0])
    await truth(`SELECT status='rejected' AND simulation_result IS NULL FROM public.autopilot_actions WHERE id='${c.action}';`)
    await denied(`UPDATE public.autopilot_actions SET status='approved' WHERE id='${c.action}';`,users[0],'42501')
    await denied(`SELECT public.transition_autopilot_action_status('${c.action}','executed',NULL,NULL,NULL);`,users[0])
    await truth(`SELECT bool_and(actor_id='${users[0]}') FROM public.autopilot_action_events WHERE action_id='${c.action}';`)
  })
  await test('concurrent ownership transfers serialize and retain exactly one valid owner',async()=>{
    const out=await concurrent([`SELECT public.transfer_business_ownership('${A}','${users[1]}');`,`SELECT public.transfer_business_ownership('${A}','${users[2]}');`],users[0])
    assert(out.filter(o=>o.code===0).length===1,'Exactly one transfer must commit')
    assert(out.find(o=>o.code!==0)?.sqlstate==='42501','Losing actor must fail authorization')
    const owner=await ok(`SELECT user_id FROM public.business_users WHERE business_id='${A}' AND role='owner';`)
    await truth(`SELECT count(*)=1 FROM public.business_users m JOIN auth.users u ON u.id=m.user_id WHERE business_id='${A}' AND role='owner';`)
    await ok(`SELECT public.transfer_business_ownership('${A}','${users[0]}');`,owner)
    await truth(`SELECT count(*)=2 AND count(*) FILTER(WHERE actor_id=previous_owner_id)=2 FROM public.business_ownership_events WHERE business_id='${A}';`)
  })
  await test('final inventory and financial ledger reconciliation after concurrency/rollback',async()=>{
    await truth('SELECT count(*)=0 FROM public.inventory_stock_reconciliation WHERE discrepancy IS DISTINCT FROM 0;')
    await truth('SELECT count(*)=0 FROM public.products WHERE stock_quantity<0;')
    await truth(`SELECT count(*)=0 FROM public.orders o WHERE (SELECT sum(amount) FROM public.payments WHERE order_id=o.id) IS DISTINCT FROM total_amount;`)
  })
}
