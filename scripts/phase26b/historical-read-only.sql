-- DRAFT ONLY: NOT EXECUTED. Matches the previously observed 0001-0021 schema.
-- Revalidate actual columns and full-row visibility before execution. No names/contact/payment exports.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '30s';
SET LOCAL lock_timeout = '2s';
SELECT count(*) AS blank_title_count FROM public.recommendations WHERE title IS NULL OR btrim(title)='';
SELECT count(*) AS invalid_owner_workspace_count FROM (
 SELECT b.id FROM public.businesses b LEFT JOIN public.business_users u ON u.business_id=b.id
 GROUP BY b.id HAVING count(*) FILTER (WHERE u.role::text='owner')<>1
) invalid;
SELECT count(*) AS invalid_owner_user_reference_count FROM public.business_users u
LEFT JOIN auth.users a ON a.id=u.user_id WHERE u.role::text='owner' AND a.id IS NULL;
SELECT count(*) AS invalid_expense_count FROM public.expenses
WHERE amount IS NULL OR tax_amount IS NULL OR amount<0 OR tax_amount<0
   OR amount::text IN ('NaN','Infinity','-Infinity') OR tax_amount::text IN ('NaN','Infinity','-Infinity');
SELECT count(*) AS duplicate_purchase_line_groups FROM (
 SELECT purchase_id,product_id FROM public.purchase_items WHERE product_id IS NOT NULL
 GROUP BY purchase_id,product_id HAVING count(*)>1
) duplicate_lines;
SELECT count(*) AS unknown_or_invalid_catalog_count FROM public.products
WHERE stock_quantity IS NULL OR unit_cost IS NULL OR selling_price IS NULL OR tax_rate IS NULL
   OR stock_quantity<0 OR unit_cost<0 OR selling_price<0 OR tax_rate<0 OR tax_rate>100
   OR stock_quantity::text IN ('NaN','Infinity','-Infinity') OR unit_cost::text IN ('NaN','Infinity','-Infinity')
   OR selling_price::text IN ('NaN','Infinity','-Infinity') OR tax_rate::text IN ('NaN','Infinity','-Infinity');
SELECT count(*) AS legacy_stock_mismatch_count FROM (
 SELECT p.id,p.stock_quantity,coalesce(sum(t.quantity),0) AS legacy_total
 FROM public.products p LEFT JOIN public.inventory_transactions t ON t.product_id=p.id AND t.business_id=p.business_id
 GROUP BY p.id,p.stock_quantity HAVING p.stock_quantity IS DISTINCT FROM coalesce(sum(t.quantity),0)
) discrepancy;
-- Before 0022 original_order_id does not exist: no fabricated historical linkage.
SELECT count(*) AS returned_orders_requiring_linkage_review FROM public.orders WHERE status::text='returned';
SELECT count(*) AS duplicate_proposal_groups FROM (
 SELECT business_id,recommendation_id,action_type FROM public.autopilot_actions WHERE recommendation_id IS NOT NULL
 GROUP BY business_id,recommendation_id,action_type HAVING count(*)>1
) duplicate_proposals;
-- Comprehensive tenant-reference SELECTs are generated from 0022's complete reference map.
-- This sample is not sufficient to declare all cross-tenant references clear.
SELECT count(*) AS invalid_purchase_supplier_count FROM public.purchases p LEFT JOIN public.suppliers s ON s.id=p.supplier_id
WHERE p.supplier_id IS NOT NULL AND s.business_id IS DISTINCT FROM p.business_id;
SELECT count(*) AS invalid_expense_supplier_count FROM public.expenses e LEFT JOIN public.suppliers s ON s.id=e.supplier_id
WHERE e.supplier_id IS NOT NULL AND s.business_id IS DISTINCT FROM e.business_id;
SELECT count(*) AS invalid_inventory_supplier_count FROM public.inventory_transactions t LEFT JOIN public.suppliers s ON s.id=t.supplier_id
WHERE t.supplier_id IS NOT NULL AND s.business_id IS DISTINCT FROM t.business_id;
ROLLBACK;
