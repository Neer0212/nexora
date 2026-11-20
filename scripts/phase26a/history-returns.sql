INSERT INTO public.orders(id,business_id,order_number,status,order_date,subtotal,tax_amount,total_amount,payment_status)
 VALUES ('90000000-0000-4000-8000-000000000702','90000000-0000-4000-8000-000000000100','LEGACY-RETURN','returned','2020-01-02',-10,0,-10,'refunded');
INSERT INTO public.order_items(order_id,product_id,quantity,unit_price,total_amount,product_name_snapshot,cost_price)
 VALUES ('90000000-0000-4000-8000-000000000702','90000000-0000-4000-8000-000000000301',-1,10,-10,'Historical tracked',3);
INSERT INTO public.payments(business_id,order_id,payment_date,amount,reference,metadata)
 VALUES ('90000000-0000-4000-8000-000000000100','90000000-0000-4000-8000-000000000702','2020-01-02',-10,'LEGACY-RETURN','{"legacyOriginal":"90000000-0000-4000-8000-000000000701"}');
