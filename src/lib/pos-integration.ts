import { createClient } from "@/lib/supabase/server"
import { operationalSalesRows } from "@/lib/operational-sales"

type Row = Record<string, unknown>

export const OPERATIONAL_DATA_SOURCES = [
  "orders",
  "expenses",
  "products",
  "suppliers",
  "projects",
  "inventory_transactions",
  "purchases",
] as const

export type OperationalDataSource = (typeof OPERATIONAL_DATA_SOURCES)[number]

/**
 * Append tenant-scoped POS rows. `sources` may narrow reads for a consumer;
 * omitting it retains the original all-source behavior.
 */
export async function appendOperationalData(
  businessId: string,
  rows: { datasetId: string; rowNumber: number; row: Row }[],
  options: { strict?: boolean; validateSources?: boolean; sources?: readonly OperationalDataSource[] } = {}
) {
  const supabase = await createClient()
  // Every application reader fails visibly on incomplete operational input.
  // Partial reads require an explicit opt-out, never an omitted option.
  const strict = options.strict !== false
  const sources = new Set(options.sources ?? OPERATIONAL_DATA_SOURCES)

  // 1. Fetch POS Orders with items
  if (sources.has("orders")) {
  try {
    const { data: posOrders, error: ordersError } = await supabase
      .from("orders")
      .select(`
        id, order_number, order_date, total_amount, status,
        customer:customers(name),
        items:order_items(id, quantity, total_amount, product_name_snapshot)
      `)
      .eq("business_id", businessId)

    if (ordersError) {
      if (strict) throw new Error(ordersError.message)
      console.error("Failed to load POS orders:", ordersError.message)
    } else if (options.validateSources && !Array.isArray(posOrders)) {
      throw new Error("POS orders response was unusable.")
    } else if (posOrders) {
      posOrders.forEach((order) => {
        for (const row of operationalSalesRows(order, { validateSource: options.validateSources })) {
          rows.push({ datasetId: "pos-sales", rowNumber: 0, row })
        }
      })
    }
  } catch (err) {
    if (strict) throw err
    console.error("Error reading operational orders:", err)
  }
  }

  // 2. Fetch POS Expenses
  if (sources.has("expenses")) {
  try {
    const { data: posExpenses, error: expensesError } = await supabase
      .from("expenses")
      .select("id, category, description, amount, expense_date, project_id, supplier_id")
      .eq("business_id", businessId)

    if (expensesError) {
      if (strict) throw new Error(expensesError.message)
      console.error("Failed to load operational expenses:", expensesError.message)
    } else if (options.validateSources && !Array.isArray(posExpenses)) {
      throw new Error("Operational expenses response was unusable.")
    } else if (posExpenses) {
      if (options.validateSources && posExpenses.some((expense) =>
        expense.amount === null || expense.amount === undefined || !Number.isFinite(Number(expense.amount))
      )) {
        throw new Error("Operational expense amount was unusable.")
      }
      posExpenses.forEach((e) => {
        rows.push({
          datasetId: "pos-expenses",
          rowNumber: 0,
          row: {
            id: e.id,
            expense_id: e.id,
            category: e.category,
            expense_category: e.category,
            description: e.description || null,
            amount: e.amount !== null && e.amount !== undefined ? Number(e.amount) : 0,
            expense: e.amount !== null && e.amount !== undefined ? Number(e.amount) : 0,
            date: e.expense_date,
            expense_date: e.expense_date,
            project_id: e.project_id || null,
            supplier_id: e.supplier_id || null,
            type: "expense",
            source: "operational-ledger",
          },
        })
      })
    }
  } catch (err) {
    if (strict) throw err
    console.error("Error reading operational expenses:", err)
  }
  }

  // 3. Fetch POS Inventory/Products
  if (sources.has("products")) {
  try {
    const { data: posProducts, error: productsError } = await supabase
      .from("products")
      .select("id, name, sku, unit, category, stock_quantity, low_stock_threshold, unit_cost")
      .eq("business_id", businessId)

    if (productsError) {
      if (strict) throw new Error(productsError.message)
      console.error("Failed to load operational products:", productsError.message)
    } else if (options.validateSources && !Array.isArray(posProducts)) {
      throw new Error("Operational inventory response was unusable.")
    } else if (posProducts) {
      posProducts.forEach((p) => {
        rows.push({
          datasetId: "pos-inventory",
          rowNumber: 0,
          row: {
            product_id: p.id,
            product: p.name,
            product_name: p.name,
            sku: p.sku || null,
            unit: p.unit || null,
            category: p.category || null,
            stock_qty: p.stock_quantity !== null && p.stock_quantity !== undefined ? Number(p.stock_quantity) : null,
            unit_cost: p.unit_cost !== null && p.unit_cost !== undefined ? Number(p.unit_cost) : null,
            low_stock_threshold: p.low_stock_threshold !== null && p.low_stock_threshold !== undefined ? Number(p.low_stock_threshold) : null,
            reorder_level: p.low_stock_threshold !== null && p.low_stock_threshold !== undefined ? Number(p.low_stock_threshold) : null,
            source: "operational-ledger",
          },
        })
      })
    }
  } catch (err) {
    if (strict) throw err
    console.error("Error reading operational products:", err)
  }
  }

  // 4. Fetch Operational Suppliers
  if (sources.has("suppliers")) {
  try {
    const { data: posSuppliers, error: suppliersError } = await supabase
      .from("suppliers")
      .select("id, name, code, location, reliability, average_lead_time, price_change_percent, status, contact_name, email, phone, created_at")
      .eq("business_id", businessId)

    if (suppliersError) {
      if (strict) throw new Error(suppliersError.message)
      console.error("Failed to load operational suppliers:", suppliersError.message)
    } else if (options.validateSources && !Array.isArray(posSuppliers)) {
      throw new Error("Operational suppliers response was unusable.")
    } else if (posSuppliers) {
      posSuppliers.forEach((s) => {
        rows.push({
          datasetId: "pos-suppliers",
          rowNumber: 0,
          row: {
            supplier_id: s.id,
            id: s.id,
            supplier: s.name,
            supplier_name: s.name,
            name: s.name,
            code: s.code || null,
            location: s.location || null,
            contact_name: s.contact_name || null,
            email: s.email || null,
            phone: s.phone || null,
            lead_time: s.average_lead_time !== null ? Number(s.average_lead_time) : null,
            average_lead_time: s.average_lead_time !== null ? Number(s.average_lead_time) : null,
            lead_time_days: s.average_lead_time !== null ? Number(s.average_lead_time) : null,
            reliability: s.reliability !== null ? Number(s.reliability) : null,
            reliability_score: s.reliability !== null ? Number(s.reliability) : null,
            price_change_percent: s.price_change_percent !== null ? Number(s.price_change_percent) : null,
            status: s.status || "Active",
            created_at: s.created_at,
            source: "operational-ledger",
          },
        })
      })
    }
  } catch (err) {
    if (strict) throw err
    console.error("Error reading operational suppliers:", err)
  }
  }

  // 5. Fetch Operational Projects
  if (sources.has("projects")) {
  try {
    const { data: posProjects, error: projectsError } = await supabase
      .from("projects")
      .select("id, name, code, status, start_date, expected_end_date, actual_end_date, contract_value, estimated_cost, actual_cost, customer_id")
      .eq("business_id", businessId)

    if (projectsError) {
      if (strict) throw new Error(projectsError.message)
      console.error("Failed to load operational projects:", projectsError.message)
    } else if (options.validateSources && !Array.isArray(posProjects)) {
      throw new Error("Operational projects response was unusable.")
    } else if (posProjects) {
      posProjects.forEach((p) => {
        const estimatedCost = p.estimated_cost !== null && p.estimated_cost !== undefined ? Number(p.estimated_cost) : null
        const contractVal = p.contract_value !== null && p.contract_value !== undefined ? Number(p.contract_value) : null
        const budget = estimatedCost
        const spend = p.actual_cost !== null && p.actual_cost !== undefined ? Number(p.actual_cost) : null
        const calculatedProgress =
          budget !== null && budget > 0 && spend !== null
            ? Math.min(100, Math.round((spend / budget) * 100))
            : null

        rows.push({
          datasetId: "pos-projects",
          rowNumber: 0,
          row: {
            id: p.id,
            project_id: p.id,
            project: p.name,
            project_name: p.name,
            name: p.name,
            code: p.code || null,
            customer_id: p.customer_id || null,
            status: p.status || "planning",
            deadline: p.expected_end_date || null,
            due_date: p.expected_end_date || null,
            expected_end_date: p.expected_end_date || null,
            start_date: p.start_date || null,
            actual_end_date: p.actual_end_date || null,
            progress: calculatedProgress,
            budget: budget,
            estimated_cost: estimatedCost,
            contract_value: contractVal,
            contractValue: contractVal,
            actual_cost: spend,
            spend: spend,
            source: "operational-ledger",
          },
        })
      })
    }
  } catch (err) {
    if (strict) throw err
    console.error("Error reading operational projects:", err)
  }
  }

  // 6. Fetch Operational Inventory Movements
  if (sources.has("inventory_transactions")) {
  try {
    const { data: posMovements, error: movementsError } = await supabase
      .from("inventory_transactions")
      .select(`
        id, product_id, supplier_id, transaction_type, quantity, unit_cost, reference, transaction_date, created_at,
        product:products(name, sku, unit),
        supplier:suppliers(name)
      `)
      .eq("business_id", businessId)

    if (movementsError) {
      if (strict) throw new Error(movementsError.message)
      console.error("Failed to load operational inventory transactions:", movementsError.message)
    } else if (options.validateSources && !Array.isArray(posMovements)) {
      throw new Error("Inventory movements response was unusable.")
    } else if (posMovements && Array.isArray(posMovements)) {
      posMovements.forEach((tx) => {
        const prod = tx.product as { name?: string; sku?: string; unit?: string } | null
        const supp = tx.supplier as { name?: string } | null
        rows.push({
          datasetId: "pos-inventory-movements",
          rowNumber: 0,
          row: {
            transaction_id: tx.id,
            product_id: tx.product_id,
            product: prod?.name || "Unknown Product",
            product_name: prod?.name || "Unknown Product",
            sku: prod?.sku || null,
            unit: prod?.unit || null,
            supplier_id: tx.supplier_id || null,
            supplier: supp?.name || null,
            supplier_name: supp?.name || null,
            transaction_type: tx.transaction_type,
            quantity: Number(tx.quantity) || 0,
            unit_cost: tx.unit_cost !== null && tx.unit_cost !== undefined ? Number(tx.unit_cost) : null,
            reference: tx.reference || null,
            transaction_date: tx.transaction_date,
            date: tx.transaction_date,
            created_at: tx.created_at,
            source: "operational-ledger",
          },
        })
      })
    }
  } catch (err) {
    if (strict) throw err
    console.error("Error reading operational inventory transactions:", err)
  }
  }

  // 7. Fetch Operational Purchases
  if (sources.has("purchases")) {
  try {
    const { data: posPurchases, error: purchasesError } = await supabase
      .from("purchases")
      .select(`
        id, purchase_number, status, order_date, expected_date, received_date, total_amount, payment_status, supplier_id,
        supplier:suppliers(id, name),
        items:purchase_items(product_id, quantity_ordered, quantity_received, unit_cost, total_amount, product:products(name, sku))
      `)
      .eq("business_id", businessId)

    if (purchasesError) {
      if (strict) throw new Error(purchasesError.message)
      console.error("Failed to load operational purchases:", purchasesError.message)
    } else if (options.validateSources && !Array.isArray(posPurchases)) {
      throw new Error("Operational purchases response was unusable.")
    } else if (posPurchases && Array.isArray(posPurchases)) {
      if (options.validateSources && posPurchases.some((purchase) =>
        purchase.total_amount === null || purchase.total_amount === undefined
        || !Number.isFinite(Number(purchase.total_amount))
      )) {
        throw new Error("Operational purchase amount was unusable.")
      }
      posPurchases.forEach((p) => {
        const supp = p.supplier as { id?: string; name?: string } | null
        const items = (p.items || []) as Array<{
          product_id?: string
          quantity_ordered?: number
          quantity_received?: number
          unit_cost?: number
          total_amount?: number
          product?: { name?: string; sku?: string }
        }>

        const productNames = Array.from(new Set(items.map((it) => it.product?.name).filter(Boolean))) as string[]

        rows.push({
          datasetId: "pos-purchases",
          rowNumber: 0,
          row: {
            purchase_id: p.id,
            purchase_number: p.purchase_number,
            status: p.status,
            order_date: p.order_date,
            expected_date: p.expected_date || null,
            received_date: p.received_date || null,
            total_amount: Number(p.total_amount) || 0,
            amount: Number(p.total_amount) || 0,
            payment_status: p.payment_status,
            supplier_id: p.supplier_id || supp?.id || null,
            supplier: supp?.name || null,
            supplier_name: supp?.name || null,
            item_count: items.length,
            products: productNames,
            source: "operational-ledger",
          },
        })
      })
    }
  } catch (err) {
    if (strict) throw err
    console.error("Error reading operational purchases:", err)
  }
  }

  return rows
}
