import { createClient } from "@/lib/supabase/server"

type Row = Record<string, unknown>

export async function appendOperationalData(
  businessId: string,
  rows: { datasetId: string; rowNumber: number; row: Row }[]
) {
  const supabase = await createClient()

  // 1. Fetch POS Orders with items
  try {
    const { data: posOrders, error: ordersError } = await supabase
      .from("orders")
      .select(`
        id, order_number, order_date, total_amount, status,
        customer:customers(name),
        items:order_items(quantity, unit_price, total_amount, product_name_snapshot)
      `)
      .eq("business_id", businessId)

    if (ordersError) {
      console.error("Failed to load POS orders:", ordersError.message)
    } else if (posOrders) {
      posOrders.forEach((o) => {
        const customerName = (o.customer as { name?: string })?.name || "Walk-in"
        if (o.items && o.items.length > 0) {
          o.items.forEach(
            (item: {
              quantity?: number
              unit_price?: number
              total_amount?: number
              product_name_snapshot?: string
            }) => {
              const qty = Number(item.quantity) || 0
              const unitPrice = Number(item.unit_price) || 0
              const lineTotal = Number(item.total_amount) || unitPrice * qty
              rows.push({
                datasetId: "pos-sales",
                rowNumber: 0,
                row: {
                  order_id: o.order_number,
                  revenue: lineTotal,
                  order_date: o.order_date,
                  date: o.order_date,
                  status: o.status,
                  quantity: qty,
                  customer_name: customerName,
                  product: item.product_name_snapshot || "Unknown Product",
                  source: "operational-ledger",
                },
              })
            }
          )
        } else {
          rows.push({
            datasetId: "pos-sales",
            rowNumber: 0,
            row: {
              order_id: o.order_number,
              revenue: o.total_amount,
              order_date: o.order_date,
              date: o.order_date,
              status: o.status,
              quantity: 0,
              customer_name: customerName,
              product: "Unknown Product",
              source: "operational-ledger",
            },
          })
        }
      })
    }
  } catch (err) {
    console.error("Error reading operational orders:", err)
  }

  // 2. Fetch POS Expenses
  try {
    const { data: posExpenses, error: expensesError } = await supabase
      .from("expenses")
      .select("id, category, amount, expense_date")
      .eq("business_id", businessId)

    if (expensesError) {
      console.error("Failed to load operational expenses:", expensesError.message)
    } else if (posExpenses) {
      posExpenses.forEach((e) => {
        rows.push({
          datasetId: "pos-expenses",
          rowNumber: 0,
          row: {
            expense_category: e.category,
            amount: e.amount,
            expense: e.amount,
            date: e.expense_date,
            type: "expense",
            source: "operational-ledger",
          },
        })
      })
    }
  } catch (err) {
    console.error("Error reading operational expenses:", err)
  }

  // 3. Fetch POS Inventory/Products
  try {
    const { data: posProducts, error: productsError } = await supabase
      .from("products")
      .select("id, name, sku, unit, category, stock_quantity, low_stock_threshold, unit_cost")
      .eq("business_id", businessId)

    if (productsError) {
      console.error("Failed to load operational products:", productsError.message)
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
    console.error("Error reading operational products:", err)
  }

  // 4. Fetch Operational Suppliers
  try {
    const { data: posSuppliers, error: suppliersError } = await supabase
      .from("suppliers")
      .select("id, name, code, location, reliability, average_lead_time, price_change_percent, status, contact_name, email, phone, created_at")
      .eq("business_id", businessId)

    if (suppliersError) {
      console.error("Failed to load operational suppliers:", suppliersError.message)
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
    console.error("Error reading operational suppliers:", err)
  }

  // 5. Fetch Operational Projects
  try {
    const { data: posProjects, error: projectsError } = await supabase
      .from("projects")
      .select("id, name, code, status, start_date, expected_end_date, actual_end_date, contract_value, estimated_cost, actual_cost")
      .eq("business_id", businessId)

    if (projectsError) {
      console.error("Failed to load operational projects:", projectsError.message)
    } else if (posProjects) {
      posProjects.forEach((p) => {
        const budget = Number(p.estimated_cost || p.contract_value) || 0
        const spend = Number(p.actual_cost) || 0
        const calculatedProgress = budget > 0 ? Math.min(100, Math.round((spend / budget) * 100)) : null

        rows.push({
          datasetId: "pos-projects",
          rowNumber: 0,
          row: {
            project_id: p.id,
            project: p.name,
            project_name: p.name,
            name: p.name,
            code: p.code,
            status: p.status || "planning",
            deadline: p.expected_end_date,
            due_date: p.expected_end_date,
            start_date: p.start_date,
            progress: calculatedProgress,
            contract_value: Number(p.contract_value) || null,
            actual_cost: Number(p.actual_cost) || null,
            source: "operational-ledger",
          },
        })
      })
    }
  } catch (err) {
    console.error("Error reading operational projects:", err)
  }

  // 6. Fetch Operational Inventory Movements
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
      console.error("Failed to load operational inventory transactions:", movementsError.message)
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
    console.error("Error reading operational inventory transactions:", err)
  }

  // 7. Fetch Operational Purchases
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
      console.error("Failed to load operational purchases:", purchasesError.message)
    } else if (posPurchases && Array.isArray(posPurchases)) {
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
    console.error("Error reading operational purchases:", err)
  }

  return rows
}
