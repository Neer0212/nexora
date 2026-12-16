-- Phase 2.5 atomic operational write boundary. Requires 0022 and committed enum migration 0020.
-- Obsolete routines are dropped without CASCADE: unexpected dependants stop the migration.
DROP FUNCTION public.process_pos_checkout(uuid,uuid,text,numeric,numeric,numeric,numeric,text,jsonb);
DROP FUNCTION public.process_pos_return(uuid,uuid,text,uuid);
DROP FUNCTION public.process_stock_in(uuid,uuid,jsonb);
DROP FUNCTION public.atomic_stock_adjustment(uuid,uuid,numeric,public.inventory_transaction_type,numeric,uuid,text);

-- Private primitive: caller must already authorize the operation. Stock and movement share a transaction.
CREATE FUNCTION public.nexora_apply_stock(p_business_id uuid,p_product_id uuid,p_delta numeric,
  p_type public.inventory_transaction_type,p_cost numeric,p_supplier_id uuid,p_reference text,p_metadata jsonb)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE stock numeric; BEGIN
  IF p_delta IS NULL OR p_delta=0 OR abs(p_delta)>1000000000 OR p_delta<>round(p_delta,3) THEN RAISE EXCEPTION 'Invalid stock delta'; END IF;
  SELECT stock_quantity INTO stock FROM public.products WHERE id=p_product_id AND business_id=p_business_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Product not found in workspace'; END IF;
  IF stock IS NULL THEN RAISE EXCEPTION 'Unknown opening stock requires an explicit data review'; END IF;
  IF stock+p_delta<0 OR stock+p_delta>99999999999.999 THEN RAISE EXCEPTION 'Insufficient stock or stock balance out of range'; END IF;
  IF p_cost IS NOT NULL AND (p_cost<0 OR p_cost>999999999999.99) THEN RAISE EXCEPTION 'Invalid unit cost'; END IF;
  UPDATE public.products SET stock_quantity=stock+p_delta WHERE id=p_product_id;
  INSERT INTO public.inventory_transactions(business_id,product_id,supplier_id,transaction_type,quantity,unit_cost,reference,transaction_date,metadata,ledger_version)
    VALUES(p_business_id,p_product_id,p_supplier_id,p_type,p_delta,p_cost,p_reference,CURRENT_DATE,coalesce(p_metadata,'{}'),25);
  RETURN stock+p_delta;
END $$;
REVOKE ALL ON FUNCTION public.nexora_apply_stock(uuid,uuid,numeric,public.inventory_transaction_type,numeric,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.process_pos_checkout(
  p_business_id uuid,p_customer_id uuid,p_order_number text,p_subtotal numeric,p_discount numeric,
  p_tax numeric,p_total numeric,p_payment_method text,p_items jsonb,p_idempotency_key uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE req jsonb; replay jsonb; item jsonb; prod public.products; qty numeric; price numeric; cost numeric;
  tax numeric; sub numeric:=0; taxes numeric:=0; total numeric; lines jsonb:='[]'; order_id uuid; number text; product_id uuid;
BEGIN
  PERFORM public.nexora_require_permission(p_business_id,'sales.create');
  -- Deprecated p_subtotal/p_tax/p_total are intentionally ignored. They are not integrity inputs.
  req:=jsonb_build_object('customer_id',p_customer_id,'discount',p_discount,'payment_method',p_payment_method,'items',p_items);
  replay:=public.nexora_replay(p_business_id,'checkout',p_idempotency_key,req);
  IF replay IS NOT NULL THEN RETURN (replay->>'id')::uuid; END IF;
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Cart must contain 1-500 items'; END IF;
  IF p_discount IS NULL OR p_discount<0 OR p_discount>999999999999.99 OR p_discount<>round(p_discount,2) THEN RAISE EXCEPTION 'Invalid discount'; END IF;
  IF p_payment_method IS NULL OR btrim(p_payment_method)='' OR length(p_payment_method)>50 THEN RAISE EXCEPTION 'Invalid payment method'; END IF;
  IF p_customer_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.customers WHERE id=p_customer_id AND business_id=p_business_id AND is_active) THEN RAISE EXCEPTION 'Customer not found in workspace'; END IF;
  -- Stable lock order prevents reversed carts from acquiring product locks in opposite order.
  PERFORM p.id FROM public.products p WHERE p.business_id=p_business_id AND p.id IN
    (SELECT NULLIF(i->>'product_id','')::uuid FROM jsonb_array_elements(p_items) i) ORDER BY p.id FOR UPDATE;
  FOR item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    qty:=public.nexora_json_number(item,'quantity',0.001,1000000000,3);
    product_id:=NULLIF(item->>'product_id','')::uuid;
    IF product_id IS NOT NULL THEN
      SELECT * INTO prod FROM public.products WHERE id=product_id AND business_id=p_business_id AND active;
      IF NOT FOUND THEN RAISE EXCEPTION 'Product not found in workspace'; END IF;
      IF prod.selling_price IS NULL OR prod.selling_price<0 OR prod.selling_price>999999999999.99
        OR prod.unit_cost IS NULL OR prod.unit_cost<0 OR prod.unit_cost>999999999999.99
        OR prod.tax_rate IS NULL OR prod.tax_rate<0 OR prod.tax_rate>100 THEN RAISE EXCEPTION 'Catalog price, cost or tax is invalid'; END IF;
      price:=prod.selling_price; cost:=prod.unit_cost; tax:=round(price*qty*prod.tax_rate/100,2);
      item:=item || jsonb_build_object('name',prod.name,'sku',prod.sku,'barcode',prod.barcode);
    ELSE
      -- Negotiated custom lines have no catalog price. Validate explicit prices; calculate totals here.
      IF btrim(coalesce(item->>'name',''))='' OR length(item->>'name')>500 THEN RAISE EXCEPTION 'Custom line name is required'; END IF;
      price:=public.nexora_json_number(item,'price',0,999999999999.99,2);
      cost:=public.nexora_json_number(item,'cost',0,999999999999.99,2);
      tax:=public.nexora_json_number(item,'tax',0,round(price*qty,2),2);
    END IF;
    sub:=sub+round(price*qty,2); taxes:=taxes+tax;
    lines:=lines || jsonb_build_array(item || jsonb_build_object('quantity',qty,'price',price,'cost',cost,'tax',tax,'total',round(price*qty,2)+tax));
  END LOOP;
  IF p_discount>sub THEN RAISE EXCEPTION 'Discount exceeds subtotal'; END IF;
  total:=sub+taxes-p_discount;
  IF sub>999999999999.99 OR taxes>999999999999.99 OR total>999999999999.99 THEN RAISE EXCEPTION 'Order amount out of range'; END IF;
  -- Stable number derives from the request identity; caller-generated numbers cannot spoof receipts.
  number:='ORD-' || replace(p_idempotency_key::text,'-','');
  INSERT INTO public.orders(business_id,customer_id,order_number,status,order_date,subtotal,discount,tax_amount,total_amount,payment_method,payment_status,idempotency_key)
    VALUES(p_business_id,p_customer_id,number,'confirmed',CURRENT_DATE,sub,p_discount,taxes,total,p_payment_method,'paid',p_idempotency_key) RETURNING id INTO order_id;
  FOR item IN SELECT value FROM jsonb_array_elements(lines) LOOP
    product_id:=NULLIF(item->>'product_id','')::uuid; qty:=(item->>'quantity')::numeric;
    INSERT INTO public.order_items(order_id,product_id,product_name_snapshot,sku_snapshot,barcode_snapshot,quantity,unit_price,cost_price,discount,tax,total_amount)
      VALUES(order_id,product_id,item->>'name',item->>'sku',item->>'barcode',qty,(item->>'price')::numeric,(item->>'cost')::numeric,0,(item->>'tax')::numeric,(item->>'total')::numeric);
    IF product_id IS NOT NULL THEN PERFORM public.nexora_apply_stock(p_business_id,product_id,-qty,'sale',(item->>'cost')::numeric,NULL,number,jsonb_build_object('order_id',order_id,'idempotency_key',p_idempotency_key)); END IF;
  END LOOP;
  INSERT INTO public.payments(business_id,order_id,customer_id,payment_date,amount,payment_method,reference)
    VALUES(p_business_id,order_id,p_customer_id,CURRENT_DATE,total,p_payment_method,number);
  PERFORM public.nexora_record_receipt(p_business_id,'checkout',p_idempotency_key,req,jsonb_build_object('id',order_id));
  RETURN order_id;
END $$;
REVOKE ALL ON FUNCTION public.process_pos_checkout(uuid,uuid,text,numeric,numeric,numeric,numeric,text,jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.process_pos_checkout(uuid,uuid,text,numeric,numeric,numeric,numeric,text,jsonb,uuid) TO authenticated;

CREATE FUNCTION public.process_pos_return(p_business_id uuid,p_original_order_id uuid,p_reason text DEFAULT 'Customer return',
  p_idempotency_key uuid DEFAULT NULL,p_items jsonb DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE req jsonb; replay jsonb; original public.orders; item jsonb; line public.order_items;
  selected jsonb; qty numeric; base numeric; total_base numeric; total_tax numeric; prior_base numeric; allocated_discount numeric;
  sub_delta numeric; tax_delta numeric; discount_delta numeric; refund_sub numeric:=0; refund_tax numeric:=0; refund_discount numeric:=0;
  refund_id uuid; number text; line_refunds jsonb:='[]'; net numeric;
BEGIN
  PERFORM public.nexora_require_permission(p_business_id,'returns.create');
  req:=jsonb_build_object('order_id',p_original_order_id,'reason',p_reason,'items',p_items);
  replay:=public.nexora_replay(p_business_id,'return',p_idempotency_key,req);
  IF replay IS NOT NULL THEN RETURN (replay->>'id')::uuid; END IF;
  SELECT * INTO original FROM public.orders WHERE id=p_original_order_id AND business_id=p_business_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found in workspace'; END IF;
  IF original.status NOT IN ('confirmed','completed') OR original.original_order_id IS NOT NULL THEN RAISE EXCEPTION 'Order is not eligible for return'; END IF;
  PERFORM id FROM public.order_items WHERE order_id=original.id ORDER BY id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.order_items WHERE order_id=original.id AND
    (quantity<=0 OR quantity>1000000000 OR unit_price<0 OR unit_price>999999999999.99 OR coalesce(tax,0)<0 OR coalesce(tax,0)>999999999999.99 OR coalesce(discount,0)<>0
     OR returned_quantity>quantity OR total_amount<>round(quantity*unit_price,2)+coalesce(tax,0))) THEN
    RAISE EXCEPTION 'Historical order lines require financial review before refund';
  END IF;
  SELECT sum(round(quantity*unit_price,2)),sum(coalesce(tax,0)) INTO total_base,total_tax FROM public.order_items WHERE order_id=original.id;
  IF total_base IS NULL OR total_base>999999999999.99 OR total_tax>999999999999.99 OR original.subtotal<>total_base OR original.tax_amount<>total_tax OR original.discount<0 OR original.discount>total_base
    OR original.total_amount<>original.subtotal+original.tax_amount-original.discount THEN RAISE EXCEPTION 'Order financial totals require review before refund'; END IF;
  IF p_items IS NULL THEN
    SELECT jsonb_agg(jsonb_build_object('order_item_id',id,'quantity',quantity-returned_quantity) ORDER BY id) INTO selected
      FROM public.order_items WHERE order_id=original.id AND quantity>returned_quantity;
  ELSE selected:=p_items; END IF;
  IF selected IS NULL OR jsonb_typeof(selected) IS DISTINCT FROM 'array' OR jsonb_array_length(selected) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'No valid return items'; END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(selected))<>(SELECT count(DISTINCT value->>'order_item_id') FROM jsonb_array_elements(selected)) THEN RAISE EXCEPTION 'Duplicate return item'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(selected) LOOP
    qty:=public.nexora_json_number(item,'quantity',0.001,1000000000,3);
    SELECT * INTO line FROM public.order_items WHERE id=(item->>'order_item_id')::uuid AND order_id=original.id;
    IF NOT FOUND OR qty>line.quantity-line.returned_quantity THEN RAISE EXCEPTION 'Return quantity exceeds remaining sold quantity'; END IF;
    base:=round(line.quantity*line.unit_price,2);
    SELECT coalesce(sum(round(quantity*unit_price,2)),0) INTO prior_base FROM public.order_items WHERE order_id=original.id AND id<line.id;
    -- Cumulative rounding allocates every discount cent exactly once across full/partial returns.
    allocated_discount:=CASE WHEN total_base=0 THEN 0 ELSE round(original.discount*(prior_base+base)/total_base,2)-round(original.discount*prior_base/total_base,2) END;
    sub_delta:=round(base*(line.returned_quantity+qty)/line.quantity,2)-round(base*line.returned_quantity/line.quantity,2);
    tax_delta:=round(coalesce(line.tax,0)*(line.returned_quantity+qty)/line.quantity,2)-round(coalesce(line.tax,0)*line.returned_quantity/line.quantity,2);
    -- Round the cumulative NET entitlement first so tiny fractional returns never
    -- produce negative refunds from independently rounded discount/subtotal cents.
    net:=round((base+coalesce(line.tax,0)-allocated_discount)*(line.returned_quantity+qty)/line.quantity,2)
      -round((base+coalesce(line.tax,0)-allocated_discount)*line.returned_quantity/line.quantity,2);
    discount_delta:=sub_delta+tax_delta-net;
    refund_sub:=refund_sub+sub_delta; refund_tax:=refund_tax+tax_delta; refund_discount:=refund_discount+discount_delta;
    line_refunds:=line_refunds || jsonb_build_array(jsonb_build_object('id',line.id,'quantity',qty,'subtotal',sub_delta,'tax',tax_delta,'discount',discount_delta));
  END LOOP;
  net:=refund_sub+refund_tax-refund_discount;
  IF net<0 OR net>original.total_amount THEN RAISE EXCEPTION 'Invalid refund allocation'; END IF;
  number:='RET-' || replace(p_idempotency_key::text,'-','');
  INSERT INTO public.orders(business_id,customer_id,order_number,status,order_date,subtotal,discount,tax_amount,total_amount,payment_method,payment_status,idempotency_key,original_order_id)
    VALUES(p_business_id,original.customer_id,number,'returned',CURRENT_DATE,-refund_sub,-refund_discount,-refund_tax,-net,original.payment_method,'refunded',p_idempotency_key,original.id) RETURNING id INTO refund_id;
  PERFORM p.id FROM public.products p WHERE p.business_id=p_business_id AND p.id IN
    (SELECT product_id FROM public.order_items WHERE order_id=original.id) ORDER BY p.id FOR UPDATE;
  FOR item IN SELECT value FROM jsonb_array_elements(line_refunds) LOOP
    SELECT * INTO line FROM public.order_items WHERE id=(item->>'id')::uuid;
    qty:=(item->>'quantity')::numeric;
    INSERT INTO public.order_items(order_id,product_id,original_order_item_id,product_name_snapshot,sku_snapshot,barcode_snapshot,quantity,unit_price,cost_price,discount,tax,total_amount)
      VALUES(refund_id,line.product_id,line.id,line.product_name_snapshot,line.sku_snapshot,line.barcode_snapshot,-qty,line.unit_price,line.cost_price,
        -(item->>'discount')::numeric,-(item->>'tax')::numeric,-((item->>'subtotal')::numeric+(item->>'tax')::numeric-(item->>'discount')::numeric));
    UPDATE public.order_items SET returned_quantity=returned_quantity+qty WHERE id=line.id;
    IF line.product_id IS NOT NULL THEN PERFORM public.nexora_apply_stock(p_business_id,line.product_id,qty,'return',line.cost_price,NULL,number,
      jsonb_build_object('original_order_id',original.id,'original_order_item_id',line.id,'return_order_id',refund_id,'idempotency_key',p_idempotency_key)); END IF;
  END LOOP;
  INSERT INTO public.payments(business_id,order_id,customer_id,payment_date,amount,payment_method,reference,metadata)
    VALUES(p_business_id,refund_id,original.customer_id,CURRENT_DATE,-net,original.payment_method,number,jsonb_build_object('original_order_id',original.id,'reason',p_reason));
  IF NOT EXISTS(SELECT 1 FROM public.order_items WHERE order_id=original.id AND returned_quantity<quantity) THEN
    UPDATE public.orders SET status='returned',payment_status='refunded' WHERE id=original.id;
  ELSE UPDATE public.orders SET payment_status='partially_refunded' WHERE id=original.id; END IF;
  PERFORM public.nexora_record_receipt(p_business_id,'return',p_idempotency_key,req,jsonb_build_object('id',refund_id));
  RETURN refund_id;
END $$;
REVOKE ALL ON FUNCTION public.process_pos_return(uuid,uuid,text,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.process_pos_return(uuid,uuid,text,uuid,jsonb) TO authenticated;

CREATE FUNCTION public.process_purchase_create(p_business_id uuid,p_supplier_id uuid,p_items jsonb,p_notes text,p_expected_date date,p_idempotency_key uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE req jsonb; replay jsonb; item jsonb; qty numeric; cost numeric; total numeric:=0; purchase_id uuid;
BEGIN
  PERFORM public.nexora_require_permission(p_business_id,'purchases.write');
  req:=jsonb_build_object('supplier_id',p_supplier_id,'items',p_items,'notes',p_notes,'expected_date',p_expected_date);
  replay:=public.nexora_replay(p_business_id,'purchase_create',p_idempotency_key,req);
  IF replay IS NOT NULL THEN RETURN (replay->>'id')::uuid; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.suppliers WHERE id=p_supplier_id AND business_id=p_business_id) THEN RAISE EXCEPTION 'Supplier not found in workspace'; END IF;
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Purchase must contain 1-500 items'; END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(p_items))<>(SELECT count(DISTINCT value->>'product_id') FROM jsonb_array_elements(p_items)) THEN RAISE EXCEPTION 'Duplicate purchase product'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    qty:=public.nexora_json_number(item,'quantity_ordered',0.001,1000000000,3);
    cost:=public.nexora_json_number(item,'unit_cost',0,999999999999.99,2);
    IF NOT EXISTS(SELECT 1 FROM public.products WHERE id=(item->>'product_id')::uuid AND business_id=p_business_id) THEN RAISE EXCEPTION 'Product not found in workspace'; END IF;
    total:=total+round(qty*cost,2);
  END LOOP;
  IF total>999999999999.99 THEN RAISE EXCEPTION 'Purchase total out of range'; END IF;
  INSERT INTO public.purchases(business_id,supplier_id,purchase_number,status,subtotal,total_amount,notes,expected_date)
    VALUES(p_business_id,p_supplier_id,'PO-' || replace(p_idempotency_key::text,'-',''),'draft',total,total,p_notes,p_expected_date) RETURNING id INTO purchase_id;
  FOR item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    INSERT INTO public.purchase_items(purchase_id,product_id,quantity_ordered,unit_cost,total_amount)
      VALUES(purchase_id,(item->>'product_id')::uuid,(item->>'quantity_ordered')::numeric,(item->>'unit_cost')::numeric,round((item->>'quantity_ordered')::numeric*(item->>'unit_cost')::numeric,2));
  END LOOP;
  PERFORM public.nexora_record_receipt(p_business_id,'purchase_create',p_idempotency_key,req,jsonb_build_object('id',purchase_id));
  RETURN purchase_id;
END $$;
REVOKE ALL ON FUNCTION public.process_purchase_create(uuid,uuid,jsonb,text,date,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.process_purchase_create(uuid,uuid,jsonb,text,date,uuid) TO authenticated;

CREATE FUNCTION public.process_stock_in(p_business_id uuid,p_purchase_id uuid,p_items jsonb,p_idempotency_key uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE req jsonb; replay jsonb; purchase public.purchases; item jsonb; line public.purchase_items; qty numeric; cost numeric;
BEGIN
  PERFORM public.nexora_require_permission(p_business_id,'purchases.receive');
  req:=jsonb_build_object('purchase_id',p_purchase_id,'items',p_items);
  replay:=public.nexora_replay(p_business_id,'purchase_receive',p_idempotency_key,req);
  IF replay IS NOT NULL THEN RETURN; END IF;
  SELECT * INTO purchase FROM public.purchases WHERE id=p_purchase_id AND business_id=p_business_id FOR UPDATE;
  IF NOT FOUND OR purchase.status NOT IN ('draft','ordered','partial') THEN RAISE EXCEPTION 'Purchase is not eligible for receiving'; END IF;
  -- Existing purchase lines were not unique by product. Never choose an arbitrary
  -- historical line or silently repair over-received/invalid quantities.
  PERFORM id FROM public.purchase_items WHERE purchase_id=p_purchase_id ORDER BY id FOR UPDATE;
  IF EXISTS(SELECT product_id FROM public.purchase_items WHERE purchase_id=p_purchase_id GROUP BY product_id HAVING count(*)>1)
    OR EXISTS(SELECT 1 FROM public.purchase_items WHERE purchase_id=p_purchase_id AND
      (quantity_ordered<=0 OR quantity_ordered>1000000000 OR quantity_received<0 OR quantity_received>quantity_ordered OR unit_cost<0 OR unit_cost>999999999999.99
       OR total_amount>999999999999.99 OR total_amount<>round(quantity_ordered*unit_cost,2))) THEN
    RAISE EXCEPTION 'Historical purchase lines require review before receiving: %',p_purchase_id;
  END IF;
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Receipt must contain 1-500 items'; END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(p_items))<>(SELECT count(DISTINCT value->>'product_id') FROM jsonb_array_elements(p_items)) THEN RAISE EXCEPTION 'Duplicate receipt product'; END IF;
  PERFORM p.id FROM public.products p WHERE p.business_id=p_business_id AND p.id IN
    (SELECT (i->>'product_id')::uuid FROM jsonb_array_elements(p_items) i) ORDER BY p.id FOR UPDATE;
  FOR item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    qty:=public.nexora_json_number(item,'quantity_received',0.001,1000000000,3);
    cost:=public.nexora_json_number(item,'unit_cost',0,999999999999.99,2);
    SELECT * INTO line FROM public.purchase_items WHERE purchase_id=p_purchase_id AND product_id=(item->>'product_id')::uuid FOR UPDATE;
    IF NOT FOUND OR qty>line.quantity_ordered-line.quantity_received THEN RAISE EXCEPTION 'Receipt exceeds remaining ordered quantity'; END IF;
    IF cost IS DISTINCT FROM line.unit_cost THEN RAISE EXCEPTION 'Receipt unit cost must match the approved purchase line'; END IF;
    PERFORM public.nexora_apply_stock(p_business_id,line.product_id,qty,'purchase',cost,purchase.supplier_id,purchase.purchase_number,
      jsonb_build_object('purchase_id',purchase.id,'purchase_item_id',line.id,'idempotency_key',p_idempotency_key));
    UPDATE public.purchase_items SET quantity_received=quantity_received+qty WHERE id=line.id;
    UPDATE public.products SET unit_cost=cost WHERE id=line.product_id AND business_id=p_business_id;
  END LOOP;
  IF NOT EXISTS(SELECT 1 FROM public.purchase_items WHERE purchase_id=p_purchase_id AND quantity_received<quantity_ordered) THEN
    UPDATE public.purchases SET status='received',received_date=CURRENT_DATE WHERE id=p_purchase_id;
  ELSE UPDATE public.purchases SET status='partial' WHERE id=p_purchase_id; END IF;
  PERFORM public.nexora_record_receipt(p_business_id,'purchase_receive',p_idempotency_key,req,jsonb_build_object('id',p_purchase_id));
END $$;
REVOKE ALL ON FUNCTION public.process_stock_in(uuid,uuid,jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.process_stock_in(uuid,uuid,jsonb,uuid) TO authenticated;

CREATE FUNCTION public.cancel_purchase(p_business_id uuid,p_purchase_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE s public.purchase_status;
BEGIN
  PERFORM public.nexora_require_permission(p_business_id,'purchases.write');
  SELECT status INTO s FROM public.purchases WHERE id=p_purchase_id AND business_id=p_business_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Purchase not found in workspace'; END IF;
  IF s='cancelled' THEN RETURN p_purchase_id; END IF;
  IF s NOT IN ('draft','ordered') OR EXISTS(SELECT 1 FROM public.purchase_items WHERE purchase_id=p_purchase_id AND quantity_received>0) THEN RAISE EXCEPTION 'Received purchases cannot be cancelled'; END IF;
  UPDATE public.purchases SET status='cancelled' WHERE id=p_purchase_id;
  -- Cancellation is a monotonic terminal operation; purchase identity is its retry key.
  PERFORM public.nexora_record_receipt(p_business_id,'purchase_cancel',p_purchase_id,
    jsonb_build_object('purchase_id',p_purchase_id),jsonb_build_object('id',p_purchase_id,'previous_status',s));
  RETURN p_purchase_id;
END $$;
REVOKE ALL ON FUNCTION public.cancel_purchase(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.cancel_purchase(uuid,uuid) TO authenticated;

CREATE FUNCTION public.atomic_stock_adjustment(p_business_id uuid,p_product_id uuid,p_delta numeric,
  p_type public.inventory_transaction_type,p_unit_cost numeric,p_supplier_id uuid,p_reference text,p_idempotency_key uuid)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE req jsonb; replay jsonb; stock numeric;
BEGIN
  PERFORM public.nexora_require_permission(p_business_id,'stock.adjust');
  req:=jsonb_build_object('product_id',p_product_id,'delta',p_delta,'type',p_type,'unit_cost',p_unit_cost,'supplier_id',p_supplier_id,'reference',p_reference);
  replay:=public.nexora_replay(p_business_id,'stock_adjust',p_idempotency_key,req);
  IF replay IS NOT NULL THEN RETURN (replay->>'stock')::numeric; END IF;
  IF p_type IS NULL OR p_type NOT IN ('adjustment','transfer') OR btrim(coalesce(p_reference,''))='' THEN RAISE EXCEPTION 'Manual adjustment requires an adjustment/transfer type and reason'; END IF;
  stock:=public.nexora_apply_stock(p_business_id,p_product_id,p_delta,p_type,p_unit_cost,p_supplier_id,p_reference,jsonb_build_object('kind','manual_adjustment','actor_id',auth.uid(),'idempotency_key',p_idempotency_key));
  PERFORM public.nexora_record_receipt(p_business_id,'stock_adjust',p_idempotency_key,req,jsonb_build_object('stock',stock));
  RETURN stock;
END $$;
REVOKE ALL ON FUNCTION public.atomic_stock_adjustment(uuid,uuid,numeric,public.inventory_transaction_type,numeric,uuid,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.atomic_stock_adjustment(uuid,uuid,numeric,public.inventory_transaction_type,numeric,uuid,text,uuid) TO authenticated;

CREATE FUNCTION public.save_pos_product(p_business_id uuid,p_product jsonb,p_idempotency_key uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE req jsonb; replay jsonb; prod public.products; product_id uuid; opening numeric:=0; k text;
BEGIN
  PERFORM public.nexora_require_permission(p_business_id,'products.write');
  req:=p_product; replay:=public.nexora_replay(p_business_id,'product_save',p_idempotency_key,req);
  IF replay IS NOT NULL THEN RETURN (replay->>'id')::uuid; END IF;
  IF jsonb_typeof(p_product) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid product'; END IF;
  FOR k IN SELECT jsonb_object_keys(p_product) LOOP
    IF k NOT IN ('id','name','sku','barcode','category','brand','unit','unit_cost','selling_price','tax_rate','low_stock_threshold','active','opening_stock') THEN RAISE EXCEPTION 'Unsupported product field: %',k; END IF;
  END LOOP;
  product_id:=NULLIF(p_product->>'id','')::uuid;
  IF product_id IS NOT NULL THEN
    IF p_product ? 'opening_stock' THEN RAISE EXCEPTION 'Opening stock is allowed only for a new product'; END IF;
    SELECT * INTO prod FROM public.products WHERE id=product_id AND business_id=p_business_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Product not found in workspace'; END IF;
  ELSE
    prod.active:=true; prod.tax_rate:=0; prod.low_stock_threshold:=0;
    IF p_product ? 'opening_stock' THEN opening:=public.nexora_json_number(p_product,'opening_stock',0,1000000000,3); END IF;
  END IF;
  IF p_product ? 'name' THEN prod.name:=p_product->>'name'; END IF;
  IF btrim(coalesce(prod.name,''))='' OR length(prod.name)>500 THEN RAISE EXCEPTION 'Product name is required'; END IF;
  IF p_product ? 'sku' THEN prod.sku:=NULLIF(p_product->>'sku',''); END IF;
  IF p_product ? 'barcode' THEN prod.barcode:=NULLIF(p_product->>'barcode',''); END IF;
  IF p_product ? 'category' THEN prod.category:=p_product->>'category'; END IF;
  IF p_product ? 'brand' THEN prod.brand:=p_product->>'brand'; END IF;
  IF p_product ? 'unit' THEN prod.unit:=p_product->>'unit'; END IF;
  IF p_product ? 'selling_price' THEN prod.selling_price:=public.nexora_json_number(p_product,'selling_price',0,999999999999.99,2); END IF;
  IF p_product ? 'unit_cost' THEN
    IF p_product->'unit_cost'='null'::jsonb THEN prod.unit_cost:=NULL; ELSE prod.unit_cost:=public.nexora_json_number(p_product,'unit_cost',0,999999999999.99,2); END IF;
  END IF;
  IF p_product ? 'tax_rate' THEN prod.tax_rate:=public.nexora_json_number(p_product,'tax_rate',0,100,2); END IF;
  IF p_product ? 'low_stock_threshold' THEN prod.low_stock_threshold:=public.nexora_json_number(p_product,'low_stock_threshold',0,1000000000,3); END IF;
  IF p_product ? 'active' THEN
    IF jsonb_typeof(p_product->'active') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Invalid active flag'; END IF;
    prod.active:=(p_product->>'active')::boolean;
  END IF;
  IF prod.selling_price IS NULL THEN RAISE EXCEPTION 'Selling price is required'; END IF;
  IF product_id IS NULL THEN
    INSERT INTO public.products(business_id,name,sku,barcode,category,brand,unit,unit_cost,selling_price,tax_rate,low_stock_threshold,active,stock_quantity)
      VALUES(p_business_id,prod.name,prod.sku,prod.barcode,prod.category,prod.brand,prod.unit,prod.unit_cost,prod.selling_price,prod.tax_rate,prod.low_stock_threshold,prod.active,0) RETURNING id INTO product_id;
    INSERT INTO public.inventory_stock_baselines(product_id,business_id,observed_balance,observed_legacy_movement_total) VALUES(product_id,p_business_id,0,0);
    IF opening>0 THEN PERFORM public.nexora_apply_stock(p_business_id,product_id,opening,'adjustment',prod.unit_cost,NULL,'Opening stock',jsonb_build_object('kind','opening_balance','actor_id',auth.uid(),'idempotency_key',p_idempotency_key)); END IF;
  ELSE
    UPDATE public.products SET name=prod.name,sku=prod.sku,barcode=prod.barcode,category=prod.category,brand=prod.brand,unit=prod.unit,
      unit_cost=prod.unit_cost,selling_price=prod.selling_price,tax_rate=prod.tax_rate,low_stock_threshold=prod.low_stock_threshold,active=prod.active WHERE id=product_id;
  END IF;
  PERFORM public.nexora_record_receipt(p_business_id,'product_save',p_idempotency_key,req,jsonb_build_object('id',product_id));
  RETURN product_id;
END $$;
REVOKE ALL ON FUNCTION public.save_pos_product(uuid,jsonb,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_pos_product(uuid,jsonb,uuid) TO authenticated;

-- Explicit ownership for all new privileged routines, never caller-dependent search paths.
DO $$ DECLARE f record; BEGIN
  FOR f IN SELECT oid::regprocedure AS signature FROM pg_proc WHERE pronamespace='public'::regnamespace
    AND proname IN ('nexora_apply_stock','process_pos_checkout','process_pos_return','process_purchase_create','process_stock_in','cancel_purchase','atomic_stock_adjustment','save_pos_product') LOOP
    EXECUTE format('ALTER FUNCTION %s OWNER TO postgres',f.signature);
  END LOOP;
END $$;
