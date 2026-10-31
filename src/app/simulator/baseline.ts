/**
 * baseline.ts
 *
 * Server-side baseline retrieval and snapshot creation for Nexora Decision Simulator (Phase 3D.3).
 *
 * Gathers authoritative, workspace-scoped operational data for the approved trailing_30d window:
 * - Orders & Order Items (Gross sales, returns, units sold, product-level sales)
 * - Products (Unit costs, stock quantities, thresholds)
 * - Operating Expenses (Historical OpEx in window)
 * - Currency and business configuration
 *
 * Preserves genuine zeros, marks unavailable metrics explicitly, and validates the baseline
 * with the accepted deterministic calculation engine.
 */

import { createClient } from "@/lib/supabase/server"
import {
  type ScenarioBaselineInput,
  type ProductBaselineInput,
  validateBaseline,
  roundCurrency,
  roundUnits,
} from "@/lib/simulator-calc"
import type { StoredBaselineSnapshot } from "./types"

function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`)
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10)
}

/**
 * Builds an authoritative trailing_30d baseline snapshot from trusted operational database records.
 *
 * @param businessId - Verified workspace UUID
 * @param currencyCode - Workspace currency code
 */
export async function createBaselineSnapshot(
  businessId: string,
  currencyCode: string = "INR"
): Promise<StoredBaselineSnapshot> {
  const supabase = await createClient()

  const windowEnd = todayUTC()
  const windowStart = addDays(windowEnd, -29) // Inclusive 30-day window
  const snapshotCreatedAt = new Date().toISOString()

  // 1. Fetch Orders within trailing 30 days
  // Same Phase 6 Return Semantics as dashboard-data.ts:
  // total_amount > 0 = original sales
  // total_amount < 0 = return mirrors
  const { data: ordersData, error: ordersError } = await supabase
    .from("orders")
    .select("id, total_amount, order_date, status")
    .eq("business_id", businessId)
    .not("status", "in", '("draft","cancelled")')
    .gte("order_date", windowStart)
    .lte("order_date", windowEnd)

  if (ordersError) {
    throw new Error(`Failed to load operational orders for baseline: ${ordersError.message}`)
  }

  const safeOrders = ordersData ?? []
  const saleOrders = safeOrders.filter((o) => Number(o.total_amount) > 0)
  const returnOrders = safeOrders.filter((o) => Number(o.total_amount) < 0)

  const grossSalesVal = saleOrders.reduce((sum, o) => sum + Number(o.total_amount), 0)
  const returnsVal = returnOrders.reduce((sum, o) => sum + Math.abs(Number(o.total_amount)), 0)

  const grossSales = roundCurrency(grossSalesVal)
  const returns = roundCurrency(returnsVal)

  // 2. Fetch Order Items in the trailing 30 days
  // Linked to non-draft, non-cancelled orders for this business
  const { data: orderItemsData, error: itemsError } = await supabase
    .from("order_items")
    .select(`
      product_id,
      product_name_snapshot,
      quantity,
      total_amount,
      order:orders!inner(business_id, status, order_date)
    `)
    .eq("order.business_id", businessId)
    .not("order.status", "in", '("draft","cancelled")')
    .gte("order.order_date", windowStart)
    .lte("order.order_date", windowEnd)

  if (itemsError) {
    throw new Error(`Failed to load operational order items for baseline: ${itemsError.message}`)
  }

  const safeItems = orderItemsData ?? []

  // Aggregate product-level units sold
  // Only include positive line items (original sale quantities)
  // Deduplicate and aggregate by product_id (or synthetic ID for untracked custom items)
  const productSalesMap = new Map<
    string,
    { productId: string; productName: string; unitsSold: number }
  >()

  let totalAggregateUnitsSold = 0

  for (const item of safeItems) {
    const qty = Number(item.quantity) || 0
    if (qty <= 0) continue

    totalAggregateUnitsSold += qty

    const pId = item.product_id ? String(item.product_id) : `custom-${item.product_name_snapshot || "unnamed"}`
    const pName = item.product_name_snapshot || "Unnamed Product"

    const existing = productSalesMap.get(pId) ?? {
      productId: pId,
      productName: pName,
      unitsSold: 0,
    }
    existing.unitsSold += qty
    productSalesMap.set(pId, existing)
  }

  const unitsSold = roundUnits(totalAggregateUnitsSold)

  // 3. Fetch Products catalog for live unit costs and stock quantities
  const { data: productsData, error: productsError } = await supabase
    .from("products")
    .select("id, name, unit_cost, stock_quantity")
    .eq("business_id", businessId)

  if (productsError) {
    throw new Error(`Failed to load operational products catalog for baseline: ${productsError.message}`)
  }

  const catalogMap = new Map<
    string,
    { name: string; unitCost: number | null; stockQuantity: number | null }
  >()

  for (const p of productsData ?? []) {
    catalogMap.set(String(p.id), {
      name: p.name,
      unitCost: p.unit_cost !== null && p.unit_cost !== undefined ? Number(p.unit_cost) : null,
      stockQuantity: p.stock_quantity !== null && p.stock_quantity !== undefined ? Number(p.stock_quantity) : null,
    })
  }

  // 4. Construct ProductBaselineInput list
  // Include every product sold in the window
  const productBaselineList: ProductBaselineInput[] = []
  let missingCostCount = 0

  for (const [pId, sale] of productSalesMap.entries()) {
    const catalogItem = catalogMap.get(pId)

    const unitCost = catalogItem ? catalogItem.unitCost : null
    const currentStock = catalogItem ? catalogItem.stockQuantity : null

    if (unitCost === null) {
      missingCostCount++
    }

    productBaselineList.push({
      productId: pId,
      productName: catalogItem?.name || sale.productName,
      baselineUnitsSold: roundUnits(sale.unitsSold),
      currentProductUnitCost: unitCost,
      currentStock,
    })
  }

  // Also include products in catalog that had zero sales in the window if inventory tracking is desired,
  // but for sales baseline they had 0 units sold.
  // Note: To reconcile exactly with aggregate unitsSold, the sum of baselineUnitsSold must equal unitsSold.
  // Including 0-unit products does not change the sum, but gives visibility into complete catalog stock.
  for (const [catId, catItem] of catalogMap.entries()) {
    if (!productSalesMap.has(catId)) {
      productBaselineList.push({
        productId: catId,
        productName: catItem.name,
        baselineUnitsSold: 0,
        currentProductUnitCost: catItem.unitCost,
        currentStock: catItem.stockQuantity,
      })
    }
  }

  // 5. Fetch Operating Expenses in the trailing 30 days
  const { data: expensesData, error: expensesError } = await supabase
    .from("expenses")
    .select("amount, expense_date")
    .eq("business_id", businessId)
    .gte("expense_date", windowStart)
    .lte("expense_date", windowEnd)

  let operatingExpenses: number | null = null
  let opExAvailable: "available" | "unavailable" = "available"

  if (expensesError) {
    opExAvailable = "unavailable"
    operatingExpenses = null
  } else {
    const rawExpenses = expensesData ?? []
    const sumOpEx = rawExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
    operatingExpenses = roundCurrency(sumOpEx)
  }

  // 6. Source availability flags
  const productsAvailable =
    productBaselineList.length === 0
      ? "unavailable"
      : missingCostCount > 0
      ? "partial"
      : "available"

  const baselineInput: ScenarioBaselineInput = {
    grossSales,
    returns,
    unitsSold,
    operatingExpenses,
    products: productBaselineList,
    currencyCode,
  }

  // Validate the baseline with the accepted engine
  validateBaseline(baselineInput)

  return {
    period: "trailing_30d",
    windowStart,
    windowEnd,
    snapshotCreatedAt,
    currencyCode,
    baseline: baselineInput,
    sourceAvailability: {
      grossSales: "available",
      returns: "available",
      unitsSold: "available",
      operatingExpenses: opExAvailable,
      products: productsAvailable,
    },
  }
}
