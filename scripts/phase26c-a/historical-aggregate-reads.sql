-- blank_recommendation_titles: Blank titles allowed historically; accepted owner requirement to halt on real blank titles
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.blank_recommendation_titles v;

-- owner_cardinality: Workspaces with zero/multiple owners
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.owner_cardinality v;

-- invalid_owner_users: Owner membership with invalid user FK
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_owner_users v;

-- invalid_membership_parents: Membership parent/user invariants
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_membership_parents v;

-- duplicate_memberships: Duplicate tenant/user relationships
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.duplicate_memberships v;

-- unknown_member_roles: Unknown/null business roles
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.unknown_member_roles v;

-- invalid_expense_values: Finite/nonnegative/range/scale expense validation
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_expense_values v;

-- duplicate_purchase_lines: Repeated product line groups
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.duplicate_purchase_lines v;

-- invalid_purchase_item_values: Legacy receiving quantities/cost
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_purchase_item_values v;

-- invalid_product_values: Unknown/nonfinite stock/pricing/cost/tax
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_product_values v;

-- invalid_inventory_values: Warehouse balance quality
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_inventory_values v;

-- legacy_stock_discrepancy: Signed legacy movement total versus stock balance
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.legacy_stock_discrepancy v;

-- inventory_product_discrepancy: Product versus warehouse inventory balances
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.inventory_product_discrepancy v;

-- duplicate_proposals: Duplicate proposal groups blocking unique identity index
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.duplicate_proposals v;

-- duplicate_order_keys: Tenant-scoped idempotency duplicates
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.duplicate_order_keys v;

-- legacy_returned_orders: Legacy returned/refund history before new link columns
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.legacy_returned_orders v;

-- unlinked_return_orders: Returned rows without direct original-order link
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.unlinked_return_orders v;

-- bad_return_counters: Partial/full returned counters
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.bad_return_counters v;

-- bad_order_arithmetic: Order header arithmetic including signed refunds
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.bad_order_arithmetic v;

-- order_payment_discrepancy: Payment sum versus stored order total
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.order_payment_discrepancy v;

-- legacy_confidence_null: Nullable confidence preservation
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.legacy_confidence_null v;

-- legacy_object_evidence: Object-shaped historical JSONB evidence
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.legacy_object_evidence v;

-- legacy_statuses_categories: Legacy status/category review
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.legacy_statuses_categories v;

-- phase25_ledger_discrepancy: Postcutover reconciliation
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.phase25_ledger_discrepancy v;

-- tenant_orders_customer_id: Complete 0022 reference map: orders.customer_id→customers
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_orders_customer_id v;

-- tenant_orders_project_id: Complete 0022 reference map: orders.project_id→projects
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_orders_project_id v;

-- tenant_orders_original_order_id: Complete 0022 reference map: orders.original_order_id→orders
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_orders_original_order_id v;

-- tenant_order_items_product_id: Complete 0022 reference map: order_items.product_id→products
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_order_items_product_id v;

-- tenant_order_items_original_order_item_id: Complete 0022 reference map: order_items.original_order_item_id→order_items
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_order_items_original_order_item_id v;

-- tenant_purchases_supplier_id: Complete 0022 reference map: purchases.supplier_id→suppliers
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_purchases_supplier_id v;

-- tenant_purchase_items_product_id: Complete 0022 reference map: purchase_items.product_id→products
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_purchase_items_product_id v;

-- tenant_inventory_product_id: Complete 0022 reference map: inventory.product_id→products
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_inventory_product_id v;

-- tenant_inventory_transactions_product_id: Complete 0022 reference map: inventory_transactions.product_id→products
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_inventory_transactions_product_id v;

-- tenant_inventory_transactions_supplier_id: Complete 0022 reference map: inventory_transactions.supplier_id→suppliers
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_inventory_transactions_supplier_id v;

-- tenant_expenses_supplier_id: Complete 0022 reference map: expenses.supplier_id→suppliers
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_expenses_supplier_id v;

-- tenant_expenses_project_id: Complete 0022 reference map: expenses.project_id→projects
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_expenses_project_id v;

-- tenant_projects_customer_id: Complete 0022 reference map: projects.customer_id→customers
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_projects_customer_id v;

-- tenant_invoices_customer_id: Complete 0022 reference map: invoices.customer_id→customers
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_invoices_customer_id v;

-- tenant_invoices_project_id: Complete 0022 reference map: invoices.project_id→projects
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_invoices_project_id v;

-- tenant_payments_customer_id: Complete 0022 reference map: payments.customer_id→customers
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_payments_customer_id v;

-- tenant_payments_invoice_id: Complete 0022 reference map: payments.invoice_id→invoices
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_payments_invoice_id v;

-- tenant_payments_order_id: Complete 0022 reference map: payments.order_id→orders
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_payments_order_id v;

-- tenant_autopilot_actions_recommendation_id: Complete 0022 reference map: autopilot_actions.recommendation_id→recommendations
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_autopilot_actions_recommendation_id v;

-- tenant_autopilot_actions_scenario_id: Complete 0022 reference map: autopilot_actions.scenario_id→decision_scenarios
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_autopilot_actions_scenario_id v;

-- tenant_dataset_rows_dataset_id: Complete 0022 reference map: dataset_rows.dataset_id→datasets
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_dataset_rows_dataset_id v;

-- tenant_data_imports_dataset_id: Complete 0022 reference map: data_imports.dataset_id→datasets
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.tenant_data_imports_dataset_id v;

-- missing_tenant_orders: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_orders v;

-- missing_tenant_order_items: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_order_items v;

-- missing_tenant_purchases: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_purchases v;

-- missing_tenant_purchase_items: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_purchase_items v;

-- missing_tenant_inventory: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_inventory v;

-- missing_tenant_inventory_transactions: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_inventory_transactions v;

-- missing_tenant_expenses: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_expenses v;

-- missing_tenant_projects: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_projects v;

-- missing_tenant_invoices: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_invoices v;

-- missing_tenant_payments: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_payments v;

-- missing_tenant_autopilot_actions: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_autopilot_actions v;

-- missing_tenant_dataset_rows: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_dataset_rows v;

-- missing_tenant_data_imports: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_data_imports v;

-- missing_tenant_products: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_products v;

-- missing_tenant_customers: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_customers v;

-- missing_tenant_suppliers: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_suppliers v;

-- missing_tenant_datasets: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_datasets v;

-- missing_tenant_entities: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_entities v;

-- missing_tenant_business_events: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_business_events v;

-- missing_tenant_goals: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_goals v;

-- missing_tenant_decision_scenarios: Every 0022 tenant-guard relation has a valid tenant parent
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_tenant_decision_scenarios v;

-- invalid_movement_values: Legacy movement quantity/cost
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_movement_values v;

-- order_item_header_discrepancy: Item subtotal/tax versus header
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.order_item_header_discrepancy v;

-- invalid_order_line_values: Order line financial quality
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_order_line_values v;

-- invalid_purchase_header: Purchase financial arithmetic
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_purchase_header v;

-- purchase_item_header_discrepancy: Purchase items versus header subtotal/tax
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.purchase_item_header_discrepancy v;

-- orphan_lifecycle_events: Recommendation audit parent/tenant invariants
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.orphan_lifecycle_events v;

-- orphan_autopilot_events: Autopilot audit parent/tenant invariants
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.orphan_autopilot_events v;

-- orphan_decision_actor: Decision-scenario creator provenance
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.orphan_decision_actor v;

-- invalid_governance_confidence: Recommendation non-null confidence domain
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_governance_confidence v;

-- invalid_autopilot_confidence: Autopilot confidence domain
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_autopilot_confidence v;

-- invalid_pending_autopilot: Autopilot pending-state coherence
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_pending_autopilot v;

-- invalid_ownership_events: Ownership journal invariants
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.invalid_ownership_events v;

-- expense_baseline_coverage: Existing expense historical-baseline coverage
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.expense_baseline_coverage v;

-- missing_workspace_orders: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_orders v;

-- missing_workspace_order_items: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_order_items v;

-- missing_workspace_purchases: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_purchases v;

-- missing_workspace_purchase_items: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_purchase_items v;

-- missing_workspace_inventory: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_inventory v;

-- missing_workspace_inventory_transactions: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_inventory_transactions v;

-- missing_workspace_expenses: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_expenses v;

-- missing_workspace_projects: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_projects v;

-- missing_workspace_invoices: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_invoices v;

-- missing_workspace_payments: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_payments v;

-- missing_workspace_autopilot_actions: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_autopilot_actions v;

-- missing_workspace_dataset_rows: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_dataset_rows v;

-- missing_workspace_data_imports: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_data_imports v;

-- missing_workspace_products: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_products v;

-- missing_workspace_customers: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_customers v;

-- missing_workspace_suppliers: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_suppliers v;

-- missing_workspace_datasets: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_datasets v;

-- missing_workspace_entities: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_entities v;

-- missing_workspace_business_events: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_business_events v;

-- missing_workspace_goals: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_goals v;

-- missing_workspace_decision_scenarios: Actual business parent exists for every tenant-bound row
-- Existing approved aggregate view required. No view is created here.
SELECT to_jsonb(v) FROM nexora_certification.missing_workspace_decision_scenarios v;
