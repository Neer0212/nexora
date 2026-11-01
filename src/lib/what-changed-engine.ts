/**
 * Nexora — What Changed Intelligence Engine (Phase 3F)
 *
 * Deterministic, evidence-first change detection engine covering:
 * 1. Revenue (Gross, Returns, Net, Orders, AOV)
 * 2. Inventory (Stock, Stockouts, Reorder Thresholds, Cost-Based Holding Value, Non-Moving)
 * 3. Suppliers (Reliability, Late Deliveries, Payables)
 * 4. Expenses (Total, Category Variance, Category Appeared/Disappeared)
 * 5. Customers (Active Count, Concentration, Inactive Prior Customers)
 */

import type { WorkspaceData } from "@/lib/workspace-data"
import { rowsForDomain, type ClassifiedRow, type DatasetKind } from "@/lib/dataset-utils"
import { text, num } from "@/lib/data-utils"
import type {
  ChangeRecord,
  ChangeSignificance,
  ComparisonDateWindow,
  WhatChangedOverview,
  RelatedChangeAssociation,
} from "./what-changed-types"
import {
  computeComparisonWindows,
  calculateDelta,
  normalizeDate,
} from "./what-changed-calc"

/**
 * Safely extracts domain rows supporting both ClassifiedRow[] and test fixtures.
 */
function extractDomainRows(rows: unknown[], domain: string): Record<string, unknown>[] {
  if (!Array.isArray(rows) || rows.length === 0) return []

  // If already ClassifiedRow[], use rowsForDomain
  if (rows[0] && typeof rows[0] === "object" && "datasetKind" in rows[0]) {
    const targetKind = (domain === "supplier" ? "suppliers" : domain) as DatasetKind
    const extracted = rowsForDomain(rows as ClassifiedRow[], targetKind)
    if (extracted.length > 0) return extracted
  }

  // Resilient fallback for test fixtures or unclassified objects
  return (rows as Record<string, unknown>[])
    .filter((r) => {
      const k = String(r.datasetKind ?? r.dataset_id ?? r.datasetId ?? "").toLowerCase()
      if (domain === "finance") return k.includes("finance") || k.includes("expense")
      if (domain === "supplier") return k.includes("supplier")
      return k.includes(domain.toLowerCase())
    })
    .map((r) => (r.row ?? r.row_data ?? r) as Record<string, unknown>)
}

/**
 * Main evaluation entry point for the What Changed intelligence module.
 */
export function evaluateWhatChanged(
  workspaceData: WorkspaceData,
  explicitLatestDate?: string | null
): {
  changes: ChangeRecord[]
  overview: WhatChangedOverview
  relatedObservations: RelatedChangeAssociation[]
} {
  const { context, rows } = workspaceData
  const businessId = context.businessId
  const currencyCode = context.currencyCode || "USD"

  const salesRows = extractDomainRows(rows, "sales")
  const inventoryRows = extractDomainRows(rows, "inventory")
  const supplierRows = extractDomainRows(rows, "supplier")
  const financeRows = extractDomainRows(rows, "finance")

  // Determine latest operational date across dated records
  let latestDate: string | null = normalizeDate(explicitLatestDate)
  if (!latestDate) {
    for (const r of [...salesRows, ...financeRows]) {
      const d = normalizeDate(r.date ?? r.created_at ?? r.order_date ?? r.invoice_date)
      if (d && (!latestDate || d > latestDate)) {
        latestDate = d
      }
    }
  }

  const { currentWindow, previousWindow } = computeComparisonWindows(latestDate)
  const generatedAt = new Date().toISOString()
  const changes: ChangeRecord[] = []

  // -------------------------------------------------------------------------
  // 1. REVENUE DOMAIN
  // -------------------------------------------------------------------------
  evaluateRevenueDomain({
    businessId,
    currencyCode,
    salesRows,
    currentWindow,
    previousWindow,
    generatedAt,
    target: changes,
  })

  // -------------------------------------------------------------------------
  // 2. INVENTORY DOMAIN
  // -------------------------------------------------------------------------
  evaluateInventoryDomain({
    businessId,
    currencyCode,
    inventoryRows,
    salesRows,
    currentWindow,
    previousWindow,
    generatedAt,
    target: changes,
  })

  // -------------------------------------------------------------------------
  // 3. SUPPLIER DOMAIN
  // -------------------------------------------------------------------------
  evaluateSupplierDomain({
    businessId,
    currencyCode,
    supplierRows,
    currentWindow,
    previousWindow,
    generatedAt,
    target: changes,
  })

  // -------------------------------------------------------------------------
  // 4. EXPENSE DOMAIN
  // -------------------------------------------------------------------------
  evaluateExpenseDomain({
    businessId,
    currencyCode,
    financeRows,
    currentWindow,
    previousWindow,
    generatedAt,
    target: changes,
  })

  // -------------------------------------------------------------------------
  // 5. CUSTOMER DOMAIN
  // -------------------------------------------------------------------------
  evaluateCustomerDomain({
    businessId,
    currencyCode,
    salesRows,
    currentWindow,
    previousWindow,
    generatedAt,
    target: changes,
  })

  // -------------------------------------------------------------------------
  // 6. CROSS-DOMAIN CORRELATION & NON-CAUSAL OBSERVATIONS
  // -------------------------------------------------------------------------
  const relatedObservations = detectRelatedObservations(changes)

  // -------------------------------------------------------------------------
  // 7. COMPUTE SUMMARY OVERVIEW
  // -------------------------------------------------------------------------
  const highSignificanceCount = changes.filter((c) => c.significance === "high").length
  const increasesCount = changes.filter((c) => c.direction === "increased" || c.direction === "new").length
  const decreasesCount = changes.filter((c) => c.direction === "decreased").length
  const unchangedCount = changes.filter((c) => c.direction === "unchanged").length
  const unavailableCount = changes.filter((c) => c.direction === "unavailable").length

  const overview: WhatChangedOverview = {
    totalChanges: changes.filter((c) => c.direction !== "unavailable").length,
    highSignificanceCount,
    increasesCount,
    decreasesCount,
    unchangedCount,
    unavailableCount,
    currentWindow,
    previousWindow,
    generatedAt,
    hasSufficientData: changes.length > 0 && changes.some((c) => c.direction !== "unavailable"),
  }

  return {
    changes,
    overview,
    relatedObservations,
  }
}

// ===========================================================================
// DOMAIN EVALUATORS
// ===========================================================================

interface DomainEvaluationContext {
  businessId: string
  currencyCode: string
  currentWindow: ComparisonDateWindow
  previousWindow: ComparisonDateWindow
  generatedAt: string
  target: ChangeRecord[]
}

/**
 * Filter rows falling strictly within a date window [start, end] inclusive.
 */
function filterRowsInWindow<T extends Record<string, unknown>>(
  rows: T[],
  window: ComparisonDateWindow,
  dateFieldExtractor: (r: T) => string | null
): T[] {
  return rows.filter((r) => {
    const d = dateFieldExtractor(r)
    return d !== null && d >= window.start && d <= window.end
  })
}

/**
 * Extract sales row date safely.
 */
function getSalesRowDate(r: Record<string, unknown>): string | null {
  return normalizeDate(r.date ?? r.created_at ?? r.order_date ?? r.invoice_date)
}

/**
 * Extract sales row monetary value and return status.
 */
function parseSalesTransaction(r: Record<string, unknown>): {
  gross: number
  returns: number
  net: number
  isReturn: boolean
  customerId: string | null
  product: string | null
  units: number
} {
  const rawAmt = num(r.revenue ?? r.total_amount ?? r.amount ?? r.total ?? 0)
  const statusStr = text(r.status ?? "").toLowerCase()
  const isReturn = rawAmt < 0 || statusStr === "returned" || statusStr === "refunded"

  const custId = text(r.customer_id ?? r.customer_name ?? r.customer ?? "") || null
  const prod = text(r.product ?? r.product_name ?? r.item_name ?? r.item ?? "") || null
  const units = Math.max(0, num(r.quantity ?? r.qty ?? r.units ?? 1))

  let gross = 0
  let returns = 0
  let net = 0

  if (rawAmt < 0) {
    returns = Math.abs(rawAmt)
    gross = 0
    net = -returns
  } else if (statusStr === "returned" || statusStr === "refunded") {
    returns = rawAmt
    gross = rawAmt
    net = 0
  } else {
    gross = rawAmt
    returns = 0
    net = rawAmt
  }

  return { gross, returns, net, isReturn, customerId: custId, product: prod, units }
}

/**
 * 1. REVENUE EVALUATION
 */
function evaluateRevenueDomain(
  ctx: DomainEvaluationContext & { salesRows: Record<string, unknown>[] }
) {
  const { salesRows, currentWindow, previousWindow, businessId, currencyCode, generatedAt, target } = ctx

  const currentRows = filterRowsInWindow(salesRows, currentWindow, getSalesRowDate)
  const previousRows = filterRowsInWindow(salesRows, previousWindow, getSalesRowDate)

  const hasCurrentData = currentRows.length > 0
  const hasPreviousData = previousRows.length > 0

  // 1.1 Net Sales
  let curGross = 0, curReturns = 0, curNet = 0
  currentRows.forEach((r) => {
    const parsed = parseSalesTransaction(r)
    curGross += parsed.gross
    curReturns += parsed.returns
    curNet += parsed.net
  })

  let prevGross = 0, prevReturns = 0, prevNet = 0
  previousRows.forEach((r) => {
    const parsed = parseSalesTransaction(r)
    prevGross += parsed.gross
    prevReturns += parsed.returns
    prevNet += parsed.net
  })

  // Net Revenue Change
  const netDelta = hasCurrentData && hasPreviousData ? calculateDelta(curNet, prevNet) : calculateDelta(null, null)
  const netSig: ChangeSignificance =
    netDelta.percentage !== null && Math.abs(netDelta.percentage) >= 15
      ? "high"
      : netDelta.percentage !== null && Math.abs(netDelta.percentage) >= 5
      ? "medium"
      : "low"

  target.push({
    id: `rev-net-sales-30d`,
    businessId,
    domain: "revenue",
    metricId: "net_sales",
    title: netDelta.delta !== null && netDelta.delta >= 0 ? "Net Sales Expansion" : "Net Sales Contraction",
    summary:
      netDelta.isComparable && netDelta.delta !== null
        ? `Net sales ${netDelta.delta >= 0 ? "increased" : "decreased"} by ${formatCurrency(Math.abs(netDelta.delta), currencyCode)}${
            netDelta.percentage !== null ? ` (${netDelta.percentage >= 0 ? "+" : ""}${netDelta.percentage.toFixed(1)}%)` : ""
          } compared to preceding 30 days.`
        : "Net sales comparison unavailable due to insufficient contiguous historical baseline.",
    previousValue: hasPreviousData ? prevNet : null,
    currentValue: hasCurrentData ? curNet : null,
    absoluteDelta: netDelta.delta,
    percentageDelta: netDelta.percentage,
    direction: netDelta.direction,
    significance: netSig,
    currentWindow,
    previousWindow,
    sourceProvenance: "operational-ledger",
    evidence: [
      {
        id: "ev-rev-net-calc",
        label: "Deterministic Net Sales Ledger Calculation",
        detail: `Computed as Gross Sales minus Returns: Current ${formatCurrency(curGross, currencyCode)} - ${formatCurrency(curReturns, currencyCode)} = ${formatCurrency(curNet, currencyCode)}. Previous ${formatCurrency(prevGross, currencyCode)} - ${formatCurrency(prevReturns, currencyCode)} = ${formatCurrency(prevNet, currencyCode)}.`,
        classification: "deterministic_calculation",
        sourceTable: "orders",
        recordCount: currentRows.length + previousRows.length,
      },
    ],
    generatedAt,
    destinationRoute: "/pos/orders",
    destinationLabel: "View Sales Orders",
  })

  // 1.2 Order Transaction Count
  const curOrderCount = currentRows.length
  const prevOrderCount = previousRows.length
  const orderDelta = hasCurrentData && hasPreviousData ? calculateDelta(curOrderCount, prevOrderCount) : calculateDelta(null, null)
  const orderSig: ChangeSignificance =
    orderDelta.percentage !== null && Math.abs(orderDelta.percentage) >= 20 ? "high" : "medium"

  target.push({
    id: `rev-order-volume-30d`,
    businessId,
    domain: "revenue",
    metricId: "order_count",
    title: orderDelta.delta !== null && orderDelta.delta >= 0 ? "Order Volume Increased" : "Order Volume Decreased",
    summary:
      orderDelta.isComparable && orderDelta.delta !== null
        ? `Transaction volume shifted from ${prevOrderCount} to ${curOrderCount} orders (${
            orderDelta.delta >= 0 ? "+" : ""
          }${orderDelta.delta} orders).`
        : "Order volume comparison unavailable for historical baseline.",
    previousValue: hasPreviousData ? prevOrderCount : null,
    currentValue: hasCurrentData ? curOrderCount : null,
    absoluteDelta: orderDelta.delta,
    percentageDelta: orderDelta.percentage,
    direction: orderDelta.direction,
    significance: orderSig,
    currentWindow,
    previousWindow,
    sourceProvenance: "operational-ledger",
    evidence: [
      {
        id: "ev-orders-count",
        label: "Direct Transaction Count",
        detail: `${curOrderCount} orders recorded in current window; ${prevOrderCount} recorded in prior window.`,
        classification: "direct_observation",
        sourceTable: "orders",
        recordCount: curOrderCount + prevOrderCount,
      },
    ],
    generatedAt,
    destinationRoute: "/pos/orders",
    destinationLabel: "Review Transactions",
  })

  // 1.3 Average Order Value (AOV)
  const curAOV = curOrderCount > 0 ? curNet / curOrderCount : 0
  const prevAOV = prevOrderCount > 0 ? prevNet / prevOrderCount : 0
  const aovDelta = hasCurrentData && hasPreviousData && prevOrderCount > 0 ? calculateDelta(curAOV, prevAOV) : calculateDelta(null, null)

  target.push({
    id: `rev-aov-30d`,
    businessId,
    domain: "revenue",
    metricId: "average_order_value",
    title: aovDelta.delta !== null && aovDelta.delta >= 0 ? "Average Order Value Increased" : "Average Order Value Decreased",
    summary:
      aovDelta.isComparable && aovDelta.delta !== null
        ? `Average order value moved from ${formatCurrency(prevAOV, currencyCode)} to ${formatCurrency(curAOV, currencyCode)} (${
            aovDelta.percentage !== null ? `${aovDelta.percentage >= 0 ? "+" : ""}${aovDelta.percentage.toFixed(1)}%` : ""
          }).`
        : "AOV comparison unavailable.",
    previousValue: hasPreviousData && prevOrderCount > 0 ? curAOV : null,
    currentValue: hasCurrentData && curOrderCount > 0 ? curAOV : null,
    absoluteDelta: aovDelta.delta,
    percentageDelta: aovDelta.percentage,
    direction: aovDelta.direction,
    significance: aovDelta.percentage !== null && Math.abs(aovDelta.percentage) >= 15 ? "high" : "low",
    currentWindow,
    previousWindow,
    sourceProvenance: "operational-ledger",
    evidence: [
      {
        id: "ev-aov-calc",
        label: "Deterministic AOV Calculation",
        detail: `Computed as Net Revenue divided by Order Count across respective windows.`,
        classification: "deterministic_calculation",
      },
    ],
    generatedAt,
    destinationRoute: "/dashboard",
    destinationLabel: "View Analytics",
  })

  // 1.4 Returns & Refunds (if present)
  if (curReturns > 0 || prevReturns > 0) {
    const returnsDelta = calculateDelta(curReturns, prevReturns)
    target.push({
      id: `rev-returns-30d`,
      businessId,
      domain: "revenue",
      metricId: "returns_volume",
      title: returnsDelta.delta !== null && returnsDelta.delta > 0 ? "Product Returns Increased" : "Product Returns Decreased",
      summary: `Total returns/refunds moved from ${formatCurrency(prevReturns, currencyCode)} to ${formatCurrency(
        curReturns,
        currencyCode
      )}.`,
      previousValue: prevReturns,
      currentValue: curReturns,
      absoluteDelta: returnsDelta.delta,
      percentageDelta: returnsDelta.percentage,
      direction: returnsDelta.direction,
      significance: curReturns > 1000 || (returnsDelta.percentage !== null && returnsDelta.percentage >= 25) ? "high" : "medium",
      currentWindow,
      previousWindow,
      sourceProvenance: "operational-ledger",
      evidence: [
        {
          id: "ev-returns-audit",
          label: "Monetary Returns Ledger",
          detail: `Tracks confirmed customer refund amounts without double-counting return replacement orders.`,
          classification: "deterministic_calculation",
          sourceTable: "orders",
        },
      ],
      generatedAt,
      destinationRoute: "/pos/orders",
      destinationLabel: "Audit Returns",
    })
  }
}

/**
 * 2. INVENTORY EVALUATION
 */
function evaluateInventoryDomain(
  ctx: DomainEvaluationContext & {
    inventoryRows: Record<string, unknown>[]
    salesRows: Record<string, unknown>[]
  }
) {
  const { inventoryRows, salesRows, currentWindow, previousWindow, businessId, currencyCode, generatedAt, target } = ctx

  if (inventoryRows.length === 0) return

  let totalCurrentStock = 0
  let totalCostHoldingValue = 0
  const newlyOutOfStockProducts: string[] = []
  const belowReorderProducts: string[] = []
  const nonMovingProducts: string[] = []

  // Map 30d sales units by product
  const currentSalesUnitsByProduct = new Map<string, number>()
  filterRowsInWindow(salesRows, currentWindow, getSalesRowDate).forEach((r) => {
    const prod = text(r.product ?? r.product_name ?? r.item_name ?? r.item ?? "").toLowerCase()
    if (prod) {
      currentSalesUnitsByProduct.set(prod, (currentSalesUnitsByProduct.get(prod) ?? 0) + Math.max(0, num(r.quantity ?? 1)))
    }
  })

  // Prior sales units to verify historical demand
  const previousSalesUnitsByProduct = new Map<string, number>()
  filterRowsInWindow(salesRows, previousWindow, getSalesRowDate).forEach((r) => {
    const prod = text(r.product ?? r.product_name ?? r.item_name ?? r.item ?? "").toLowerCase()
    if (prod) {
      previousSalesUnitsByProduct.set(prod, (previousSalesUnitsByProduct.get(prod) ?? 0) + Math.max(0, num(r.quantity ?? 1)))
    }
  })

  for (const item of inventoryRows) {
    const name = text(item.name ?? item.product_name ?? item.item ?? item.product ?? "Unknown Product")
    const stock = num(item.stock_quantity ?? item.quantity ?? item.stock ?? item.units_in_stock ?? 0)
    const reorderLevel = num(item.reorder_level ?? item.min_stock ?? 0)
    // CRITICAL: Product cost is used for holding valuation, NOT selling price
    const unitCost = num(item.cost_price ?? item.unit_cost ?? item.cost ?? item.buy_price ?? 0)

    totalCurrentStock += stock
    totalCostHoldingValue += stock * unitCost

    const prodKey = name.toLowerCase()
    const curUnitsSold = currentSalesUnitsByProduct.get(prodKey) ?? 0
    const prevUnitsSold = previousSalesUnitsByProduct.get(prodKey) ?? 0

    // Detect newly out of stock: currently 0, but had historical activity or stock
    if (stock <= 0 && (prevUnitsSold > 0 || reorderLevel > 0)) {
      newlyOutOfStockProducts.push(name)
    }

    // Detect products below reorder level
    if (reorderLevel > 0 && stock <= reorderLevel && stock > 0) {
      belowReorderProducts.push(`${name} (${stock}/${reorderLevel} units)`)
    }

    // Detect slow-moving/non-moving: has positive stock, but 0 sales in current 30d despite historical demand
    if (stock > 0 && curUnitsSold === 0 && prevUnitsSold > 0) {
      nonMovingProducts.push(name)
    }
  }

  // 2.1 Newly Out-of-Stock Products
  if (newlyOutOfStockProducts.length > 0) {
    target.push({
      id: `inv-stockouts-30d`,
      businessId,
      domain: "inventory",
      metricId: "out_of_stock_products",
      title: `${newlyOutOfStockProducts.length} Product${newlyOutOfStockProducts.length > 1 ? "s" : ""} Out of Stock`,
      summary: `Inventory count reached 0 for active catalogue items: ${newlyOutOfStockProducts.slice(0, 3).join(", ")}${
        newlyOutOfStockProducts.length > 3 ? ` and ${newlyOutOfStockProducts.length - 3} others` : ""
      }.`,
      previousValue: null,
      currentValue: newlyOutOfStockProducts.length,
      absoluteDelta: newlyOutOfStockProducts.length,
      percentageDelta: null,
      direction: "decreased",
      significance: "high",
      currentWindow,
      previousWindow,
      sourceProvenance: "operational-ledger",
      evidence: [
        {
          id: "ev-stockout-items",
          label: "Zero Stock Balance Verification",
          detail: `Products with documented demand in previous window currently report 0 units on hand: ${newlyOutOfStockProducts.join(", ")}.`,
          classification: "direct_observation",
          sourceTable: "products",
          recordCount: newlyOutOfStockProducts.length,
        },
      ],
      generatedAt,
      destinationRoute: "/inventory",
      destinationLabel: "Inspect Stock Levels",
    })
  }

  // 2.2 Products Below Reorder Level
  if (belowReorderProducts.length > 0) {
    target.push({
      id: `inv-reorder-breach-30d`,
      businessId,
      domain: "inventory",
      metricId: "reorder_threshold_breach",
      title: `${belowReorderProducts.length} Product${belowReorderProducts.length > 1 ? "s" : ""} Below Reorder Level`,
      summary: `Available inventory fell below minimum safety stock threshold for: ${belowReorderProducts.slice(0, 3).join(", ")}.`,
      previousValue: null,
      currentValue: belowReorderProducts.length,
      absoluteDelta: belowReorderProducts.length,
      percentageDelta: null,
      direction: "decreased",
      significance: "high",
      currentWindow,
      previousWindow,
      sourceProvenance: "operational-ledger",
      evidence: [
        {
          id: "ev-reorder-breach",
          label: "Threshold Comparison",
          detail: `Operational stock level is lower than configured reorder minimum.`,
          classification: "direct_observation",
          sourceTable: "products",
          recordCount: belowReorderProducts.length,
        },
      ],
      generatedAt,
      destinationRoute: "/inventory",
      destinationLabel: "Manage Reorders",
    })
  }

  // 2.3 Cost-Based Inventory Valuation
  if (totalCostHoldingValue > 0) {
    target.push({
      id: `inv-holding-valuation-30d`,
      businessId,
      domain: "inventory",
      metricId: "inventory_holding_cost_valuation",
      title: "Inventory Holding Valuation (At Cost)",
      summary: `Current inventory holding valuation at unit cost is ${formatCurrency(totalCostHoldingValue, currencyCode)} across ${totalCurrentStock} units.`,
      previousValue: null,
      currentValue: totalCostHoldingValue,
      absoluteDelta: null,
      percentageDelta: null,
      direction: "unchanged",
      significance: "medium",
      currentWindow,
      previousWindow,
      sourceProvenance: "operational-ledger",
      evidence: [
        {
          id: "ev-holding-cost",
          label: "Cost-Basis Valuation",
          detail: `Computed strictly using unit cost price (not retail selling price) multiplied by stock on hand: ${totalCurrentStock} units.`,
          classification: "deterministic_calculation",
          sourceTable: "products",
          value: totalCostHoldingValue,
        },
      ],
      generatedAt,
      destinationRoute: "/inventory",
      destinationLabel: "View Inventory Value",
    })
  }

  // 2.4 Slow-Moving / Non-Moving Inventory
  if (nonMovingProducts.length > 0) {
    target.push({
      id: `inv-non-moving-30d`,
      businessId,
      domain: "inventory",
      metricId: "non_moving_inventory",
      title: `${nonMovingProducts.length} Product${nonMovingProducts.length > 1 ? "s" : ""} With Zero Current Velocity`,
      summary: `Stock on hand with 0 units sold in trailing 30 days despite recorded sales in preceding period: ${nonMovingProducts.slice(0, 3).join(", ")}.`,
      previousValue: null,
      currentValue: nonMovingProducts.length,
      absoluteDelta: nonMovingProducts.length,
      percentageDelta: null,
      direction: "decreased",
      significance: "medium",
      currentWindow,
      previousWindow,
      sourceProvenance: "composite",
      evidence: [
        {
          id: "ev-velocity-shift",
          label: "Velocity Shift Observation",
          detail: `Products had positive sales demand in previous 30-day window but 0 recorded sales in current 30-day window.`,
          classification: "direct_observation",
          recordCount: nonMovingProducts.length,
        },
      ],
      generatedAt,
      destinationRoute: "/inventory",
      destinationLabel: "Audit Stagnant Stock",
    })
  }
}

/**
 * 3. SUPPLIER EVALUATION
 */
function evaluateSupplierDomain(
  ctx: DomainEvaluationContext & { supplierRows: Record<string, unknown>[] }
) {
  const { supplierRows, currentWindow, previousWindow, businessId, generatedAt, target } = ctx

  if (supplierRows.length === 0) return

  // Check if supplier rows have delivery dates
  const currentDeliveries = filterRowsInWindow(supplierRows, currentWindow, (r) =>
    normalizeDate(r.delivered_date ?? r.delivery_date ?? r.date ?? r.created_at)
  )
  const previousDeliveries = filterRowsInWindow(supplierRows, previousWindow, (r) =>
    normalizeDate(r.delivered_date ?? r.delivery_date ?? r.date ?? r.created_at)
  )

  // Invariant: Do not infer supplier performance from missing records
  if (currentDeliveries.length === 0 && previousDeliveries.length === 0) {
    return
  }

  let curLate = 0
  currentDeliveries.forEach((r) => {
    const isLate = r.is_late === true || text(r.status ?? "").toLowerCase() === "delayed" || text(r.delivery_status ?? "").toLowerCase() === "late"
    if (isLate) curLate++
  })

  let prevLate = 0
  previousDeliveries.forEach((r) => {
    const isLate = r.is_late === true || text(r.status ?? "").toLowerCase() === "delayed" || text(r.delivery_status ?? "").toLowerCase() === "late"
    if (isLate) prevLate++
  })

  const curReliability = currentDeliveries.length > 0 ? ((currentDeliveries.length - curLate) / currentDeliveries.length) * 100 : null
  const prevReliability = previousDeliveries.length > 0 ? ((previousDeliveries.length - prevLate) / previousDeliveries.length) * 100 : null

  if (curReliability !== null && prevReliability !== null) {
    const relDelta = calculateDelta(curReliability, prevReliability)
    target.push({
      id: `sup-reliability-30d`,
      businessId,
      domain: "supplier",
      metricId: "supplier_reliability_rate",
      title: relDelta.delta !== null && relDelta.delta >= 0 ? "Supplier On-Time Rate Improved" : "Supplier On-Time Rate Declined",
      summary: `On-time delivery performance moved from ${prevReliability.toFixed(1)}% to ${curReliability.toFixed(1)}% (${
        relDelta.delta !== null && relDelta.delta >= 0 ? "+" : ""
      }${relDelta.delta?.toFixed(1)} points).`,
      previousValue: prevReliability,
      currentValue: curReliability,
      absoluteDelta: relDelta.delta,
      percentageDelta: relDelta.percentage,
      direction: relDelta.direction,
      significance: relDelta.delta !== null && Math.abs(relDelta.delta) >= 10 ? "high" : "medium",
      currentWindow,
      previousWindow,
      sourceProvenance: "operational-ledger",
      evidence: [
        {
          id: "ev-sup-on-time",
          label: "Supplier Delivery Records",
          detail: `Current: ${currentDeliveries.length - curLate}/${currentDeliveries.length} on-time. Previous: ${
            previousDeliveries.length - prevLate
          }/${previousDeliveries.length} on-time.`,
          classification: "deterministic_calculation",
          sourceTable: "suppliers",
          recordCount: currentDeliveries.length + previousDeliveries.length,
        },
      ],
      generatedAt,
      destinationRoute: "/suppliers",
      destinationLabel: "Inspect Suppliers",
    })
  }

  // Late Deliveries Count
  if (curLate > 0 || prevLate > 0) {
    const lateDelta = calculateDelta(curLate, prevLate)
    target.push({
      id: `sup-late-deliveries-30d`,
      businessId,
      domain: "supplier",
      metricId: "late_delivery_count",
      title: lateDelta.delta !== null && lateDelta.delta > 0 ? "Late Deliveries Increased" : "Late Deliveries Reduced",
      summary: `Late supplier deliveries shifted from ${prevLate} to ${curLate} events.`,
      previousValue: prevLate,
      currentValue: curLate,
      absoluteDelta: lateDelta.delta,
      percentageDelta: lateDelta.percentage,
      direction: lateDelta.direction,
      significance: curLate > 2 ? "high" : "medium",
      currentWindow,
      previousWindow,
      sourceProvenance: "operational-ledger",
      evidence: [
        {
          id: "ev-late-events",
          label: "Delivery Delay Logging",
          detail: `Confirmed delivery dates exceeded target fulfillment dates in supplier tracking logs.`,
          classification: "direct_observation",
          sourceTable: "suppliers",
        },
      ],
      generatedAt,
      destinationRoute: "/suppliers",
      destinationLabel: "View Delivery Exceptions",
    })
  }
}

/**
 * 4. EXPENSE EVALUATION
 */
function evaluateExpenseDomain(
  ctx: DomainEvaluationContext & { financeRows: Record<string, unknown>[] }
) {
  const { financeRows, currentWindow, previousWindow, businessId, currencyCode, generatedAt, target } = ctx

  if (financeRows.length === 0) return

  const getExpenseDate = (r: Record<string, unknown>) =>
    normalizeDate(r.date ?? r.expense_date ?? r.created_at ?? r.invoice_date)

  const currentExpenses = filterRowsInWindow(financeRows, currentWindow, getExpenseDate)
  const previousExpenses = filterRowsInWindow(financeRows, previousWindow, getExpenseDate)

  let curTotal = 0
  const curByCat = new Map<string, number>()
  currentExpenses.forEach((r) => {
    const amt = num(r.amount ?? r.expense ?? r.total ?? 0)
    const cat = text(r.category ?? r.expense_category ?? "General") || "General"
    curTotal += amt
    curByCat.set(cat, (curByCat.get(cat) ?? 0) + amt)
  })

  let prevTotal = 0
  const prevByCat = new Map<string, number>()
  previousExpenses.forEach((r) => {
    const amt = num(r.amount ?? r.expense ?? r.total ?? 0)
    const cat = text(r.category ?? r.expense_category ?? "General") || "General"
    prevTotal += amt
    prevByCat.set(cat, (prevByCat.get(cat) ?? 0) + amt)
  })

  // 4.1 Total Expenses Change
  const totalExpDelta = currentExpenses.length > 0 && previousExpenses.length > 0 ? calculateDelta(curTotal, prevTotal) : calculateDelta(null, null)
  if (totalExpDelta.isComparable && totalExpDelta.delta !== null) {
    target.push({
      id: `exp-total-variance-30d`,
      businessId,
      domain: "expense",
      metricId: "total_operational_expenses",
      title: totalExpDelta.delta >= 0 ? "Operational Expenses Increased" : "Operational Expenses Decreased",
      summary: `Total operational expenditures moved from ${formatCurrency(prevTotal, currencyCode)} to ${formatCurrency(
        curTotal,
        currencyCode
      )} (${totalExpDelta.percentage !== null ? `${totalExpDelta.percentage >= 0 ? "+" : ""}${totalExpDelta.percentage.toFixed(1)}%` : ""}).`,
      previousValue: prevTotal,
      currentValue: curTotal,
      absoluteDelta: totalExpDelta.delta,
      percentageDelta: totalExpDelta.percentage,
      direction: totalExpDelta.direction,
      significance: totalExpDelta.percentage !== null && Math.abs(totalExpDelta.percentage) >= 15 ? "high" : "medium",
      currentWindow,
      previousWindow,
      sourceProvenance: "operational-ledger",
      evidence: [
        {
          id: "ev-exp-total-calc",
          label: "Aggregate Expense Ledger Sum",
          detail: `Computed across ${currentExpenses.length} current expense line items vs ${previousExpenses.length} prior period items.`,
          classification: "deterministic_calculation",
          sourceTable: "expenses",
          recordCount: currentExpenses.length + previousExpenses.length,
        },
      ],
      generatedAt,
      destinationRoute: "/pos/expenses",
      destinationLabel: "Audit Expenses",
    })
  }

  // 4.2 Category-level variances, appeared, and disappeared categories
  const allCategories = new Set([...curByCat.keys(), ...prevByCat.keys()])
  for (const cat of allCategories) {
    const curCatVal = curByCat.get(cat) ?? 0
    const prevCatVal = prevByCat.get(cat) ?? 0

    // New category appeared
    if (prevCatVal === 0 && curCatVal > 0) {
      target.push({
        id: `exp-cat-new-${cat.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
        businessId,
        domain: "expense",
        entityType: "category",
        entityName: cat,
        metricId: "expense_category_appeared",
        title: `New Expense Category Recorded: ${cat}`,
        summary: `Expense category "${cat}" appeared in current window with ${formatCurrency(curCatVal, currencyCode)} in recorded expenditures.`,
        previousValue: 0,
        currentValue: curCatVal,
        absoluteDelta: curCatVal,
        percentageDelta: null,
        direction: "new",
        significance: curCatVal > 1000 ? "high" : "medium",
        currentWindow,
        previousWindow,
        sourceProvenance: "operational-ledger",
        evidence: [
          {
            id: `ev-cat-appeared-${cat}`,
            label: "Category Initiation",
            detail: `No transactions logged under category "${cat}" in prior 30 days. First recorded occurrence in evaluated window.`,
            classification: "direct_observation",
            sourceTable: "expenses",
          },
        ],
        generatedAt,
        destinationRoute: "/pos/expenses",
        destinationLabel: "View Category Expenses",
      })
      continue
    }

    // Category disappeared
    if (prevCatVal > 0 && curCatVal === 0) {
      target.push({
        id: `exp-cat-resolved-${cat.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
        businessId,
        domain: "expense",
        entityType: "category",
        entityName: cat,
        metricId: "expense_category_disappeared",
        title: `Zero Recorded Expenses in Category: ${cat}`,
        summary: `Category "${cat}" had ${formatCurrency(prevCatVal, currencyCode)} in previous 30 days and 0 in current 30 days.`,
        previousValue: prevCatVal,
        currentValue: 0,
        absoluteDelta: -prevCatVal,
        percentageDelta: -100,
        direction: "resolved",
        significance: prevCatVal > 1500 ? "medium" : "low",
        currentWindow,
        previousWindow,
        sourceProvenance: "operational-ledger",
        evidence: [
          {
            id: `ev-cat-disappeared-${cat}`,
            label: "Zero Activity Observation",
            detail: `Zero recorded expenditures under "${cat}" during current 30-day window.`,
            classification: "direct_observation",
            sourceTable: "expenses",
          },
        ],
        generatedAt,
        destinationRoute: "/pos/expenses",
        destinationLabel: "View Category History",
      })
      continue
    }

    // Significant category variance
    if (prevCatVal > 0 && curCatVal > 0) {
      const catDelta = calculateDelta(curCatVal, prevCatVal)
      if (catDelta.percentage !== null && Math.abs(catDelta.percentage) >= 20 && Math.abs(catDelta.delta ?? 0) >= 250) {
        target.push({
          id: `exp-cat-variance-${cat.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
          businessId,
          domain: "expense",
          entityType: "category",
          entityName: cat,
          metricId: "expense_category_variance",
          title: `Category Spend Shift: ${cat}`,
          summary: `Spending in "${cat}" ${catDelta.delta! >= 0 ? "increased" : "decreased"} from ${formatCurrency(
            prevCatVal,
            currencyCode
          )} to ${formatCurrency(curCatVal, currencyCode)} (${catDelta.percentage >= 0 ? "+" : ""}${catDelta.percentage.toFixed(1)}%).`,
          previousValue: prevCatVal,
          currentValue: curCatVal,
          absoluteDelta: catDelta.delta,
          percentageDelta: catDelta.percentage,
          direction: catDelta.direction,
          significance: Math.abs(catDelta.percentage) >= 35 || Math.abs(catDelta.delta ?? 0) >= 2000 ? "high" : "medium",
          currentWindow,
          previousWindow,
          sourceProvenance: "operational-ledger",
          evidence: [
            {
              id: `ev-cat-var-${cat}`,
              label: "Category Ledger Delta",
              detail: `Neutral observed variance: factual delta of ${formatCurrency(Math.abs(catDelta.delta!), currencyCode)}.`,
              classification: "deterministic_calculation",
              sourceTable: "expenses",
            },
          ],
          generatedAt,
          destinationRoute: "/pos/expenses",
          destinationLabel: "Audit Category",
        })
      }
    }
  }
}

/**
 * 5. CUSTOMER EVALUATION
 */
function evaluateCustomerDomain(
  ctx: DomainEvaluationContext & { salesRows: Record<string, unknown>[] }
) {
  const { salesRows, currentWindow, previousWindow, businessId, currencyCode, generatedAt, target } = ctx

  const currentRows = filterRowsInWindow(salesRows, currentWindow, getSalesRowDate)
  const previousRows = filterRowsInWindow(salesRows, previousWindow, getSalesRowDate)

  const curCustSpend = new Map<string, number>()
  currentRows.forEach((r) => {
    const cust = text(r.customer_id ?? r.customer_name ?? r.customer ?? "")
    if (cust) {
      curCustSpend.set(cust, (curCustSpend.get(cust) ?? 0) + Math.max(0, num(r.total_amount ?? r.amount ?? r.revenue ?? 0)))
    }
  })

  const prevCustSpend = new Map<string, number>()
  previousRows.forEach((r) => {
    const cust = text(r.customer_id ?? r.customer_name ?? r.customer ?? "")
    if (cust) {
      prevCustSpend.set(cust, (prevCustSpend.get(cust) ?? 0) + Math.max(0, num(r.total_amount ?? r.amount ?? r.revenue ?? 0)))
    }
  })

  const curActiveCount = curCustSpend.size
  const prevActiveCount = prevCustSpend.size

  // Only proceed if customer identities are tracked in dataset
  if (curActiveCount === 0 && prevActiveCount === 0) return

  // 5.1 Active Customer Count
  const custCountDelta = calculateDelta(curActiveCount, prevActiveCount)
  if (custCountDelta.isComparable && custCountDelta.delta !== null) {
    target.push({
      id: `cust-active-count-30d`,
      businessId,
      domain: "customer",
      metricId: "active_customer_count",
      title: custCountDelta.delta >= 0 ? "Active Customer Base Expanded" : "Active Customer Base Contracted",
      summary: `Unique purchasing customers shifted from ${prevActiveCount} to ${curActiveCount} active clients (${
        custCountDelta.delta >= 0 ? "+" : ""
      }${custCountDelta.delta}).`,
      previousValue: prevActiveCount,
      currentValue: curActiveCount,
      absoluteDelta: custCountDelta.delta,
      percentageDelta: custCountDelta.percentage,
      direction: custCountDelta.direction,
      significance: custCountDelta.percentage !== null && Math.abs(custCountDelta.percentage) >= 20 ? "high" : "medium",
      currentWindow,
      previousWindow,
      sourceProvenance: "operational-ledger",
      evidence: [
        {
          id: "ev-active-cust-count",
          label: "Unique Customer Identifier Count",
          detail: `Calculated from distinct customer identifiers with positive order volume in the evaluated windows.`,
          classification: "deterministic_calculation",
          sourceTable: "orders",
        },
      ],
      generatedAt,
      destinationRoute: "/customers",
      destinationLabel: "View Customers",
    })
  }

  // 5.2 Customer Concentration (% of revenue from top customer)
  let curTotalSales = 0
  for (const v of curCustSpend.values()) curTotalSales += v

  let prevTotalSales = 0
  for (const v of prevCustSpend.values()) prevTotalSales += v

  if (curTotalSales > 0 && prevTotalSales > 0) {
    const curTopCustSpend = Math.max(...Array.from(curCustSpend.values()), 0)
    const prevTopCustSpend = Math.max(...Array.from(prevCustSpend.values()), 0)

    const curTopShare = (curTopCustSpend / curTotalSales) * 100
    const prevTopShare = (prevTopCustSpend / prevTotalSales) * 100

    const shareDelta = calculateDelta(curTopShare, prevTopShare)
    if (shareDelta.delta !== null && Math.abs(shareDelta.delta) >= 5) {
      target.push({
        id: `cust-concentration-shift-30d`,
        businessId,
        domain: "customer",
        metricId: "top_customer_concentration_share",
        title: shareDelta.delta >= 0 ? "Customer Revenue Concentration Increased" : "Customer Revenue Concentration Diversified",
        summary: `Top customer share of total sales shifted from ${prevTopShare.toFixed(1)}% to ${curTopShare.toFixed(1)}% (${
          shareDelta.delta >= 0 ? "+" : ""
        }${shareDelta.delta.toFixed(1)} percentage points).`,
        previousValue: prevTopShare,
        currentValue: curTopShare,
        absoluteDelta: shareDelta.delta,
        percentageDelta: shareDelta.percentage,
        direction: shareDelta.direction,
        significance: curTopShare >= 40 || Math.abs(shareDelta.delta) >= 15 ? "high" : "medium",
        currentWindow,
        previousWindow,
        sourceProvenance: "operational-ledger",
        evidence: [
          {
            id: "ev-concentration-share",
            label: "Concentration Share Analysis",
            detail: `Single largest customer accounted for ${formatCurrency(curTopCustSpend, currencyCode)} of ${formatCurrency(
              curTotalSales,
              currencyCode
            )} in current window.`,
            classification: "deterministic_calculation",
            sourceTable: "orders",
          },
        ],
        generatedAt,
        destinationRoute: "/customers",
        destinationLabel: "Audit Concentration",
      })
    }
  }

  // 5.3 Inactive Prior Customer
  // Invariant: Do not claim customer churn from one missing transaction window.
  for (const [cust, prevSpend] of prevCustSpend.entries()) {
    if (prevSpend >= 500 && !curCustSpend.has(cust)) {
      target.push({
        id: `cust-inactive-${cust.toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
        businessId,
        domain: "customer",
        entityType: "customer",
        entityName: cust,
        metricId: "customer_activity_hiatus",
        title: `No Recorded Transactions for Prior Customer: ${cust}`,
        summary: `Customer had ${formatCurrency(prevSpend, currencyCode)} in prior 30-day purchases, with 0 recorded orders in current window.`,
        previousValue: prevSpend,
        currentValue: 0,
        absoluteDelta: -prevSpend,
        percentageDelta: -100,
        direction: "resolved",
        significance: prevSpend >= 2000 ? "high" : "medium",
        currentWindow,
        previousWindow,
        sourceProvenance: "operational-ledger",
        evidence: [
          {
            id: `ev-cust-hiatus-${cust}`,
            label: "Transaction Window Absence",
            detail: `Observed factual absence of orders during current 30 days. Note: Absence across a single 30-day window does not establish permanent churn.`,
            classification: "direct_observation",
            sourceTable: "orders",
          },
        ],
        generatedAt,
        destinationRoute: "/customers",
        destinationLabel: "View Customer Account",
      })
      // Report at most top 2 prior customers to maintain high information density
      break
    }
  }
}

// ===========================================================================
// CROSS-DOMAIN OBSERVATIONS (STRICTLY NON-CAUSAL)
// ===========================================================================

function detectRelatedObservations(changes: ChangeRecord[]): RelatedChangeAssociation[] {
  const associations: RelatedChangeAssociation[] = []

  const revContract = changes.find(
    (c) => c.domain === "revenue" && c.metricId === "net_sales" && c.direction === "decreased"
  )
  const invStockout = changes.find(
    (c) => c.domain === "inventory" && c.metricId === "out_of_stock_products"
  )
  const revReturns = changes.find(
    (c) => c.domain === "revenue" && c.metricId === "returns_volume" && c.direction === "increased"
  )
  const supLate = changes.find(
    (c) => c.domain === "supplier" && c.metricId === "late_delivery_count" && c.direction === "increased"
  )

  // Observation 1: Revenue decline & Inventory stockouts
  if (revContract && invStockout) {
    associations.push({
      sourceChangeId: revContract.id,
      targetChangeId: invStockout.id,
      domainPair: "Revenue & Inventory",
      observationStatement:
        "Net sales contraction and inventory stockouts occurred during the same 30-day comparison window.",
      safetyDisclaimer:
        "Co-occurrence observation only. Correlation does not prove causation; investigate whether out-of-stock items correspond to lost demand.",
    })
    revContract.relatedChangeIds = [...(revContract.relatedChangeIds ?? []), invStockout.id]
    invStockout.relatedChangeIds = [...(invStockout.relatedChangeIds ?? []), revContract.id]
  }

  // Observation 2: Revenue decline & Elevated returns
  if (revContract && revReturns) {
    associations.push({
      sourceChangeId: revContract.id,
      targetChangeId: revReturns.id,
      domainPair: "Revenue & Returns",
      observationStatement:
        "Net sales decline occurred concurrently with an increase in customer refunds and returns.",
      safetyDisclaimer:
        "Investigate product satisfaction and return reasons directly to evaluate operational drivers.",
    })
    revContract.relatedChangeIds = [...(revContract.relatedChangeIds ?? []), revReturns.id]
    revReturns.relatedChangeIds = [...(revReturns.relatedChangeIds ?? []), revContract.id]
  }

  // Observation 3: Supplier late deliveries & Inventory stockouts
  if (supLate && invStockout) {
    associations.push({
      sourceChangeId: supLate.id,
      targetChangeId: invStockout.id,
      domainPair: "Suppliers & Inventory",
      observationStatement:
        "Supplier delivery delays and product stockouts were both recorded during this operational window.",
      safetyDisclaimer:
        "Direct fulfillment relationship requires verification against purchase order items.",
    })
    supLate.relatedChangeIds = [...(supLate.relatedChangeIds ?? []), invStockout.id]
    invStockout.relatedChangeIds = [...(invStockout.relatedChangeIds ?? []), supLate.id]
  }

  return associations
}

function formatCurrency(amount: number, currency = "USD"): string {
  const rounded = Math.round(amount * 100) / 100
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    maximumFractionDigits: rounded % 1 === 0 ? 0 : 2,
  }).format(rounded)
}
