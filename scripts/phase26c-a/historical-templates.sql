-- DRAFT OWNER-REVIEW TEMPLATE ONLY: blank_recommendation_titles
-- Requires: validated schema and complete tenant visibility
-- Do not replay 0018 or normalize data. 0024 insert guard does not repair existing blank rows
SELECT jsonb_build_object('count',count(*)) FROM public.recommendations WHERE title IS NULL OR btrim(title)='';

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: owner_cardinality
-- Requires: validated schema and complete tenant visibility
-- Migration rejects 23514; never choose a winner
SELECT jsonb_build_object('count',count(*)) FROM (SELECT b.id FROM public.businesses b LEFT JOIN public.business_users m ON m.business_id=b.id GROUP BY b.id HAVING count(*) FILTER (WHERE m.role::text='owner')<>1) invalid WHERE true;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_owner_users
-- Requires: Auth users(id) visible only to reviewed reporting owner
-- Stop on orphan; no Auth user creation
SELECT jsonb_build_object('count',count(*)) FROM public.business_users m LEFT JOIN auth.users a ON a.id=m.user_id WHERE m.role::text='owner' AND a.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_membership_parents
-- Requires: Auth users(id) reporting-owner privilege
-- Report cardinality/FK state; no cleanup
SELECT jsonb_build_object('count',count(*)) FROM public.business_users m LEFT JOIN public.businesses b ON b.id=m.business_id LEFT JOIN auth.users a ON a.id=m.user_id WHERE b.id IS NULL OR a.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: duplicate_memberships
-- Requires: validated schema and complete tenant visibility
-- Constraint drift or invalid old data; stop
SELECT jsonb_build_object('count',count(*)) FROM (SELECT business_id,user_id FROM public.business_users GROUP BY business_id,user_id HAVING count(*)>1) duplicate_rows WHERE true;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: unknown_member_roles
-- Requires: validated schema and complete tenant visibility
-- Fail closed; no manager/staff introduction
SELECT jsonb_build_object('count',count(*)) FROM public.business_users WHERE role IS NULL OR role::text NOT IN ('owner','admin','member','viewer');

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_expense_values
-- Requires: validated schema and complete tenant visibility
-- Original guard rejects null/negative/nonfinite; unexpected type/range/scale requires review
SELECT jsonb_build_object('count',count(*)) FROM public.expenses WHERE amount IS NULL OR tax_amount IS NULL OR amount<0 OR tax_amount<0 OR amount::text IN ('NaN','Infinity','-Infinity') OR tax_amount::text IN ('NaN','Infinity','-Infinity') OR amount>999999999999.99 OR tax_amount>999999999999.99 OR amount<>round(amount,2) OR tax_amount<>round(tax_amount,2);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: duplicate_purchase_lines
-- Requires: validated schema and complete tenant visibility
-- Preserved by migration; ambiguous product-based receiving is rejected
SELECT jsonb_build_object('count',count(*)) FROM (SELECT purchase_id,product_id FROM public.purchase_items WHERE product_id IS NOT NULL GROUP BY purchase_id,product_id HAVING count(*)>1) duplicate_rows WHERE true;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_purchase_item_values
-- Requires: validated schema and complete tenant visibility
-- Preserve; unsafe operations require explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.purchase_items WHERE quantity_ordered IS NULL OR quantity_received IS NULL OR unit_cost IS NULL OR quantity_ordered<=0 OR quantity_received<0 OR quantity_received>quantity_ordered OR unit_cost<0 OR quantity_ordered::text IN ('NaN','Infinity','-Infinity') OR quantity_received::text IN ('NaN','Infinity','-Infinity') OR unit_cost::text IN ('NaN','Infinity','-Infinity');

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_product_values
-- Requires: validated schema and complete tenant visibility
-- Unknown historical stock stays unknown; no fabricated opening movement
SELECT jsonb_build_object('count',count(*)) FROM public.products WHERE stock_quantity IS NULL OR selling_price IS NULL OR unit_cost IS NULL OR tax_rate IS NULL OR stock_quantity<0 OR selling_price<0 OR unit_cost<0 OR tax_rate<0 OR tax_rate>100 OR stock_quantity::text IN ('NaN','Infinity','-Infinity') OR selling_price::text IN ('NaN','Infinity','-Infinity') OR unit_cost::text IN ('NaN','Infinity','-Infinity') OR tax_rate::text IN ('NaN','Infinity','-Infinity');

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_inventory_values
-- Requires: inventory.quantity exists
-- Preserve legacy warehouse discrepancy; verify actual column before use
SELECT jsonb_build_object('count',count(*)) FROM public.inventory WHERE quantity IS NULL OR quantity<0 OR quantity::text IN ('NaN','Infinity','-Infinity');

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: legacy_stock_discrepancy
-- Requires: validated schema and complete tenant visibility
-- Preserve both baseline observations; gap is not silently repaired
SELECT jsonb_build_object('count',count(*)) FROM (SELECT p.id,p.stock_quantity,coalesce(sum(t.quantity),0) movement_total FROM public.products p LEFT JOIN public.inventory_transactions t ON t.product_id=p.id AND t.business_id=p.business_id GROUP BY p.id,p.stock_quantity HAVING p.stock_quantity IS DISTINCT FROM coalesce(sum(t.quantity),0)) d WHERE true;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: inventory_product_discrepancy
-- Requires: inventory.quantity exists
-- Separate warehouse model/gap; preservation not reconciliation
SELECT jsonb_build_object('count',count(*)) FROM (SELECT p.id,p.stock_quantity,sum(i.quantity) warehouse_total FROM public.products p LEFT JOIN public.inventory i ON i.product_id=p.id AND i.business_id=p.business_id GROUP BY p.id,p.stock_quantity HAVING p.stock_quantity IS DISTINCT FROM sum(i.quantity)) d WHERE true;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: duplicate_proposals
-- Requires: validated schema and complete tenant visibility
-- Abort, do not delete or merge
SELECT jsonb_build_object('count',count(*)) FROM (SELECT business_id,recommendation_id,action_type FROM public.autopilot_actions WHERE recommendation_id IS NOT NULL GROUP BY business_id,recommendation_id,action_type HAVING count(*)>1) d WHERE true;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: duplicate_order_keys
-- Requires: validated schema and complete tenant visibility
-- Unique-index creation blocks; no blind replay
SELECT jsonb_build_object('count',count(*)) FROM (SELECT business_id,idempotency_key FROM public.orders WHERE idempotency_key IS NOT NULL GROUP BY business_id,idempotency_key HAVING count(*)>1) d WHERE true;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: legacy_returned_orders
-- Requires: validated schema and complete tenant visibility
-- Count for review, not claim all are refunds; new links not fabricated
SELECT jsonb_build_object('count',count(*)) FROM public.orders WHERE status::text='returned';

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: unlinked_return_orders
-- Requires: orders.original_order_id exists after 0022
-- May include original fully returned sales; classify before calling orphan
SELECT jsonb_build_object('count',count(*)) FROM public.orders WHERE status::text='returned' AND original_order_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: bad_return_counters
-- Requires: order_items.returned_quantity exists after 0022
-- Do not recalculate/refund; data decision
SELECT jsonb_build_object('count',count(*)) FROM public.order_items WHERE returned_quantity<0 OR (quantity>0 AND returned_quantity>quantity) OR returned_quantity::text IN ('NaN','Infinity','-Infinity');

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: bad_order_arithmetic
-- Requires: validated schema and complete tenant visibility
-- Preserve discrepancies; no financial rewrite
SELECT jsonb_build_object('count',count(*)) FROM public.orders WHERE subtotal IS NULL OR tax_amount IS NULL OR discount IS NULL OR total_amount IS NULL OR total_amount IS DISTINCT FROM subtotal+tax_amount-discount OR subtotal::text IN ('NaN','Infinity','-Infinity') OR tax_amount::text IN ('NaN','Infinity','-Infinity') OR discount::text IN ('NaN','Infinity','-Infinity') OR total_amount::text IN ('NaN','Infinity','-Infinity');

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: order_payment_discrepancy
-- Requires: validated schema and complete tenant visibility
-- Historical/unpaid orders may be legitimate; classify, not auto-repair
SELECT jsonb_build_object('count',count(*)) FROM (SELECT o.id,o.total_amount,coalesce(sum(p.amount),0) payment_sum FROM public.orders o LEFT JOIN public.payments p ON p.order_id=o.id AND p.business_id=o.business_id GROUP BY o.id,o.total_amount HAVING o.total_amount IS DISTINCT FROM coalesce(sum(p.amount),0)) d WHERE true;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: legacy_confidence_null
-- Requires: validated schema and complete tenant visibility
-- Preserved; no invented default confidence
SELECT jsonb_build_object('count',count(*)) FROM public.recommendations WHERE confidence IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: legacy_object_evidence
-- Requires: validated schema and complete tenant visibility
-- Preserved, no cast-to-array or deletion
SELECT jsonb_build_object('count',count(*)) FROM public.recommendations WHERE jsonb_typeof(evidence)='object';

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: legacy_statuses_categories
-- Requires: validated schema and complete tenant visibility
-- No automatic mapping beyond already accepted historical migration behavior
SELECT jsonb_build_object('count',count(*)) FROM public.recommendations WHERE status IS NULL OR status NOT IN ('pending','accepted','in_progress','completed','dismissed','expired') OR category IS NULL OR btrim(category)='';

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: phase25_ledger_discrepancy
-- Requires: 0022 view exists; do not execute existing view until its definition is reviewed for side effects/credential exposure
-- Inspect new observed baseline plus ledger_version=25 movements
SELECT jsonb_build_object('count',count(*)) FROM public.inventory_stock_reconciliation WHERE discrepancy IS DISTINCT FROM 0;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_orders_customer_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.orders c LEFT JOIN public.customers target ON target.id=c.customer_id WHERE c.customer_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_orders_project_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.orders c LEFT JOIN public.projects target ON target.id=c.project_id WHERE c.project_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_orders_original_order_id
-- Requires: orders.original_order_id exists after 0022
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.orders c LEFT JOIN public.orders target ON target.id=c.original_order_id WHERE c.original_order_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_order_items_product_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.order_items c LEFT JOIN public.orders parent ON parent.id=c.order_id LEFT JOIN public.products target ON target.id=c.product_id WHERE c.product_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM parent.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_order_items_original_order_item_id
-- Requires: order_items.original_order_item_id exists after 0022
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.order_items c LEFT JOIN public.orders parent ON parent.id=c.order_id LEFT JOIN public.order_items target ON target.id=c.original_order_item_id LEFT JOIN public.orders target_parent ON target_parent.id=target.order_id WHERE c.original_order_item_id IS NOT NULL AND (target.id IS NULL OR target_parent.business_id IS DISTINCT FROM parent.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_purchases_supplier_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.purchases c LEFT JOIN public.suppliers target ON target.id=c.supplier_id WHERE c.supplier_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_purchase_items_product_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.purchase_items c LEFT JOIN public.purchases parent ON parent.id=c.purchase_id LEFT JOIN public.products target ON target.id=c.product_id WHERE c.product_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM parent.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_inventory_product_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.inventory c LEFT JOIN public.products target ON target.id=c.product_id WHERE c.product_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_inventory_transactions_product_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.inventory_transactions c LEFT JOIN public.products target ON target.id=c.product_id WHERE c.product_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_inventory_transactions_supplier_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.inventory_transactions c LEFT JOIN public.suppliers target ON target.id=c.supplier_id WHERE c.supplier_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_expenses_supplier_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.expenses c LEFT JOIN public.suppliers target ON target.id=c.supplier_id WHERE c.supplier_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_expenses_project_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.expenses c LEFT JOIN public.projects target ON target.id=c.project_id WHERE c.project_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_projects_customer_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.projects c LEFT JOIN public.customers target ON target.id=c.customer_id WHERE c.customer_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_invoices_customer_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.invoices c LEFT JOIN public.customers target ON target.id=c.customer_id WHERE c.customer_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_invoices_project_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.invoices c LEFT JOIN public.projects target ON target.id=c.project_id WHERE c.project_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_payments_customer_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.payments c LEFT JOIN public.customers target ON target.id=c.customer_id WHERE c.customer_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_payments_invoice_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.payments c LEFT JOIN public.invoices target ON target.id=c.invoice_id WHERE c.invoice_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_payments_order_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.payments c LEFT JOIN public.orders target ON target.id=c.order_id WHERE c.order_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_autopilot_actions_recommendation_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.autopilot_actions c LEFT JOIN public.recommendations target ON target.id=c.recommendation_id WHERE c.recommendation_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_autopilot_actions_scenario_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.autopilot_actions c LEFT JOIN public.decision_scenarios target ON target.id=c.scenario_id WHERE c.scenario_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_dataset_rows_dataset_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.dataset_rows c LEFT JOIN public.datasets target ON target.id=c.dataset_id WHERE c.dataset_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: tenant_data_imports_dataset_id
-- Requires: validated schema and complete tenant visibility
-- Reject missing/foreign tenant reference 23514; preserve rows pending explicit decision
SELECT jsonb_build_object('count',count(*)) FROM public.data_imports c LEFT JOIN public.datasets target ON target.id=c.dataset_id WHERE c.dataset_id IS NOT NULL AND (target.id IS NULL OR target.business_id IS DISTINCT FROM c.business_id);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_orders
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.orders c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_order_items
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.order_items c LEFT JOIN public.orders parent ON parent.id=c.order_id WHERE parent.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_purchases
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.purchases c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_purchase_items
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.purchase_items c LEFT JOIN public.purchases parent ON parent.id=c.purchase_id WHERE parent.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_inventory
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.inventory c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_inventory_transactions
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.inventory_transactions c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_expenses
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.expenses c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_projects
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.projects c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_invoices
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.invoices c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_payments
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.payments c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_autopilot_actions
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.autopilot_actions c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_dataset_rows
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.dataset_rows c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_data_imports
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.data_imports c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_products
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.products c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_customers
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.customers c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_suppliers
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.suppliers c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_datasets
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.datasets c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_entities
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.entities c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_business_events
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.business_events c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_goals
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.goals c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_tenant_decision_scenarios
-- Requires: validated schema and complete tenant visibility
-- Missing tenant parent blocks migration
SELECT jsonb_build_object('count',count(*)) FROM public.decision_scenarios c WHERE c.business_id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_movement_values
-- Requires: validated schema and complete tenant visibility
-- Signed quantities are valid. Reject nonfinite/invalid cost rather than normalize
SELECT jsonb_build_object('count',count(*)) FROM public.inventory_transactions WHERE quantity IS NULL OR quantity::text IN ('NaN','Infinity','-Infinity') OR (unit_cost IS NOT NULL AND (unit_cost<0 OR unit_cost::text IN ('NaN','Infinity','-Infinity')));

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: order_item_header_discrepancy
-- Requires: validated schema and complete tenant visibility
-- Custom/legacy discount allocation may need review, never issue corrective refund from this query
SELECT jsonb_build_object('count',count(*)) FROM (SELECT o.id,o.subtotal,o.tax_amount,coalesce(sum(round(i.quantity*i.unit_price,2)),0) item_subtotal,coalesce(sum(i.tax),0) item_tax FROM public.orders o LEFT JOIN public.order_items i ON i.order_id=o.id GROUP BY o.id,o.subtotal,o.tax_amount HAVING o.subtotal IS DISTINCT FROM coalesce(sum(round(i.quantity*i.unit_price,2)),0) OR o.tax_amount IS DISTINCT FROM coalesce(sum(i.tax),0)) d WHERE true;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_order_line_values
-- Requires: validated schema and complete tenant visibility
-- Negative quantity/total may be valid signed refund; classify separately
SELECT jsonb_build_object('count',count(*)) FROM public.order_items WHERE quantity IS NULL OR unit_price IS NULL OR total_amount IS NULL OR quantity::text IN ('NaN','Infinity','-Infinity') OR unit_price::text IN ('NaN','Infinity','-Infinity') OR total_amount::text IN ('NaN','Infinity','-Infinity') OR unit_price<0;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_purchase_header
-- Requires: validated schema and complete tenant visibility
-- Migration preserves historical headers; do not adjust tax or shipping to force totals
SELECT jsonb_build_object('count',count(*)) FROM public.purchases WHERE subtotal IS NULL OR tax_amount IS NULL OR shipping_cost IS NULL OR total_amount IS NULL OR subtotal<0 OR tax_amount<0 OR shipping_cost<0 OR total_amount<0 OR total_amount IS DISTINCT FROM subtotal+tax_amount+shipping_cost OR subtotal::text IN ('NaN','Infinity','-Infinity') OR tax_amount::text IN ('NaN','Infinity','-Infinity') OR shipping_cost::text IN ('NaN','Infinity','-Infinity') OR total_amount::text IN ('NaN','Infinity','-Infinity');

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: purchase_item_header_discrepancy
-- Requires: validated schema and complete tenant visibility
-- Repeated lines are preserved, differences require data decision
SELECT jsonb_build_object('count',count(*)) FROM (SELECT p.id,p.subtotal,p.tax_amount,coalesce(sum(round(i.quantity_ordered*i.unit_cost,2)),0) item_subtotal,coalesce(sum(i.tax),0) item_tax FROM public.purchases p LEFT JOIN public.purchase_items i ON i.purchase_id=p.id GROUP BY p.id,p.subtotal,p.tax_amount HAVING p.subtotal IS DISTINCT FROM coalesce(sum(round(i.quantity_ordered*i.unit_cost,2)),0) OR p.tax_amount IS DISTINCT FROM coalesce(sum(i.tax),0)) d WHERE true;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: orphan_lifecycle_events
-- Requires: validated schema and complete tenant visibility
-- Do not delete or regenerate audit history
SELECT jsonb_build_object('count',count(*)) FROM public.recommendation_lifecycle_events e LEFT JOIN public.recommendations r ON r.id=e.recommendation_id WHERE r.id IS NULL OR r.business_id IS DISTINCT FROM e.business_id;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: orphan_autopilot_events
-- Requires: validated schema and complete tenant visibility
-- Preserve event text and metadata
SELECT jsonb_build_object('count',count(*)) FROM public.autopilot_action_events e LEFT JOIN public.autopilot_actions a ON a.id=e.action_id WHERE a.id IS NULL OR a.business_id IS DISTINCT FROM e.business_id;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: orphan_decision_actor
-- Requires: auth.users(id) visible only to reviewed reporting owner
-- Read reporting aggregate only; no raw Auth credentials
SELECT jsonb_build_object('count',count(*)) FROM public.decision_scenarios d LEFT JOIN auth.users u ON u.id=d.created_by WHERE d.created_by IS NOT NULL AND u.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_governance_confidence
-- Requires: validated schema and complete tenant visibility
-- NULL confidence preserved; no arbitrary historical rewrite
SELECT jsonb_build_object('count',count(*)) FROM public.recommendations WHERE confidence IS NOT NULL AND (confidence<0 OR confidence>100 OR confidence::text IN ('NaN','Infinity','-Infinity'));

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_autopilot_confidence
-- Requires: validated schema and complete tenant visibility
-- Nullable relaxation preserves unknown values
SELECT jsonb_build_object('count',count(*)) FROM public.autopilot_actions WHERE confidence IS NOT NULL AND (confidence<0 OR confidence>100 OR confidence::text IN ('NaN','Infinity','-Infinity'));

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_pending_autopilot
-- Requires: validated schema and complete tenant visibility
-- No operational RPC invocation or invented prior state
SELECT jsonb_build_object('count',count(*)) FROM public.autopilot_actions WHERE status='pending_approval' AND (approval_status IS DISTINCT FROM 'pending' OR execution_status IS DISTINCT FROM 'not_started' OR approved_by IS NOT NULL OR approved_at IS NOT NULL);

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: invalid_ownership_events
-- Requires: 0025 event table exists
-- Constraint/policy/object preflight only, no ownership transfer
SELECT jsonb_build_object('count',count(*)) FROM public.business_ownership_events WHERE previous_owner_id=new_owner_id OR actor_id IS DISTINCT FROM previous_owner_id;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: expense_baseline_coverage
-- Requires: 0026 journal exists; restrict to separately captured migration-cutover IDs before treating count as a defect
-- New postcutover expenses need no historical baseline; cutover population must be known
SELECT jsonb_build_object('count',count(*)) FROM (SELECT e.id FROM public.expenses e LEFT JOIN public.expense_events v ON v.expense_id=e.id AND v.business_id=e.business_id AND v.event_type='historical_baseline' GROUP BY e.id HAVING count(v.id)<>1) d WHERE true;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_orders
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.orders c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_order_items
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.order_items c LEFT JOIN public.orders parent ON parent.id=c.order_id LEFT JOIN public.businesses workspace ON workspace.id=parent.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_purchases
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.purchases c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_purchase_items
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.purchase_items c LEFT JOIN public.purchases parent ON parent.id=c.purchase_id LEFT JOIN public.businesses workspace ON workspace.id=parent.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_inventory
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.inventory c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_inventory_transactions
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.inventory_transactions c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_expenses
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.expenses c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_projects
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.projects c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_invoices
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.invoices c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_payments
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.payments c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_autopilot_actions
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.autopilot_actions c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_dataset_rows
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.dataset_rows c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_data_imports
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.data_imports c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_products
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.products c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_customers
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.customers c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_suppliers
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.suppliers c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_datasets
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.datasets c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_entities
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.entities c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_business_events
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.business_events c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_goals
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.goals c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;

-- DRAFT OWNER-REVIEW TEMPLATE ONLY: missing_workspace_decision_scenarios
-- Requires: validated schema and complete tenant visibility
-- Validated FK and aggregate row checks; do not fabricate businesses
SELECT jsonb_build_object('count',count(*)) FROM public.decision_scenarios c LEFT JOIN public.businesses workspace ON workspace.id=c.business_id WHERE workspace.id IS NULL;
