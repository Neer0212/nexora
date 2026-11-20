UPDATE public.products SET stock_quantity=7 WHERE sku='HIST';
UPDATE public.products SET stock_quantity=NULL WHERE sku='UNKNOWN';
INSERT INTO public.inventory(business_id,product_id,quantity)
 VALUES ('90000000-0000-4000-8000-000000000100','90000000-0000-4000-8000-000000000301',5);
INSERT INTO public.inventory_transactions(business_id,product_id,transaction_type,quantity,unit_cost,transaction_date,reference)
 VALUES ('90000000-0000-4000-8000-000000000100','90000000-0000-4000-8000-000000000301','adjustment',2,3,'2020-01-01','Legacy observation');
INSERT INTO public.purchases(id,business_id,supplier_id,purchase_number,total_amount)
 VALUES ('90000000-0000-4000-8000-000000000601','90000000-0000-4000-8000-000000000100','90000000-0000-4000-8000-000000000401','LEGACY-PURCHASE',9);
INSERT INTO public.purchase_items(purchase_id,product_id,quantity_ordered,unit_cost,total_amount)
 VALUES ('90000000-0000-4000-8000-000000000601','90000000-0000-4000-8000-000000000301',1,3,3),
 ('90000000-0000-4000-8000-000000000601','90000000-0000-4000-8000-000000000301',2,3,6);
INSERT INTO public.orders(id,business_id,order_number,status,order_date,subtotal,tax_amount,total_amount,payment_status)
 VALUES ('90000000-0000-4000-8000-000000000701','90000000-0000-4000-8000-000000000100','LEGACY-ORDER','completed','2020-01-01',10,0,10,'paid');
INSERT INTO public.order_items(order_id,product_id,quantity,unit_price,total_amount,product_name_snapshot,cost_price)
 VALUES ('90000000-0000-4000-8000-000000000701','90000000-0000-4000-8000-000000000301',1,10,10,'Historical tracked',3);
