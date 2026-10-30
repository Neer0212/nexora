/**
 * Nexora — Central business metrics computation.
 *
 * Single source of truth for all business metric calculations.
 * Every analytical page should use these functions rather than
 * independently reimplementing the same aggregations.
 */

import { text, num, parseDate, addDays, isCancelled, keyOf } from "./data-utils"
import { type RowSchema, detectRowSchema, type ClassifiedRow, type DatasetInfo, rowsForDomain } from "./dataset-utils"
import { type WorkspaceSourceComposition, detectWorkspaceSourceComposition } from "./provenance"

type Row = Record<string, unknown>

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type OrderMetrics = {
  revenue: number
  orders: number
  units: number
  averageOrderValue: number
  returns: number
  totalRows: number
}

export type PeriodComparison = {
  currentRevenue: number
  previousRevenue: number
  revenueChange: number | null
  currentOrders: number
  previousOrders: number
  ordersChange: number | null
  currentUnits: number
  previousUnits: number
  currentAOV: number
  previousAOV: number
  aovChange: number | null
  latestDate: string | null
  currentStart: string | null
  previousStart: string | null
}

export type InventoryMetrics = {
  totalValue: number | null
  isPartialValuation?: boolean
  valuationCoveragePercent?: number
  valuedItemCount?: number
  unvaluedItemCount?: number
  recordCount: number
  lowStockCount: number
  outOfStockCount: number
  criticalCount: number
  healthyCount: number
  unknownStockCount?: number
  hasReorderData: boolean
  items: InventoryItem[]
}

export type InventoryItem = {
  id?: string
  product: string
  sku: string
  unit?: string | null
  currentStock: number | null
  reorderLevel: number | null
  unitCost: number | null
  inventoryValue: number | null
  hasValuation?: boolean
  status: "Healthy" | "Low" | "Critical" | "Out of stock" | "Unavailable"
  warehouse: string
  source?: string
}

export type StockMovementItem = {
  id: string
  productId?: string | null
  product: string
  sku?: string | null
  unit?: string | null
  transactionType: string
  quantity: number
  unitCost: number | null
  reference: string | null
  supplier: string | null
  transactionDate: string | null
  source: string
}

export type MovementMetrics = {
  totalReceived: number
  totalIssued: number
  totalAdjusted: number
  totalReturned: number
  netMovement: number
  movementCount: number
  startDate: string | null
  endDate: string | null
  recentMovements: StockMovementItem[]
  hasMovements: boolean
}

export type ReplenishmentItem = {
  product: string
  sku: string | null
  unit: string | null
  currentStock: number | null
  dailyRunRate: number | null
  daysOfStock: number | null
  reorderLevel: number | null
  supplierLeadTime: number | null
  supplierName: string | null
  runwayStatus: "Stockout" | "Critical Runway" | "Low Runway" | "Healthy Runway" | "No Sales Velocity" | "Unknown Stock"
  recommendedReorderQty: number | null
  explanation: string
}

export type ReplenishmentMetrics = {
  items: ReplenishmentItem[]
  riskCount: number
  stockoutCount: number
  observationDays: number
}

export type SupplierMetrics = {
  count: number
  riskyCount: number
  averageLeadTime: number | null
  hasReliabilityData: boolean
  totalProcurementSpend?: number | null
  activeSupplierCount?: number
  leadTimeCoveragePercent?: number
  items: SupplierItem[]
}

export type SupplierItem = {
  id?: string
  name: string
  code?: string | null
  location?: string | null
  contactName?: string | null
  email?: string | null
  phone?: string | null
  leadTime: number | null
  leadTimeBasis?: "Provided" | "Observed" | "Unavailable"
  reliability: number | null
  reliabilityBasis?: "Score" | "Delivery Rate" | "Unavailable"
  status: string
  riskScore: number
  riskLevel: "High" | "Medium" | "Low" | "Insufficient Evidence"
  riskClassification?: "Verified Risk" | "Potential Risk" | "Low Risk" | "Insufficient Evidence"
  riskFactors?: string[]
  totalSpend?: number | null
  purchaseCount?: number
  lastPurchaseDate?: string | null
  productsSupplied?: string[]
  procurementSharePercent?: number | null
  lateDeliveryCount?: number
  source?: string
}

export type CustomerMetrics = {
  uniqueCount: number
  repeatCount: number
  topCustomers: CustomerItem[]
}

export type CustomerItem = {
  id: string
  name: string
  orders: number
  revenue: number
  units: number
  averageOrderValue: number
  share: number
}

export type ProductMetrics = {
  uniqueCount: number
  topProducts: ProductItem[]
}

export type ProductItem = {
  id: string
  name: string
  orders: number
  revenue: number
  units: number
  share: number
  category: string
}

export type ProjectExpenseItem = {
  id: string
  category: string
  amount: number
  date: string | null
  description?: string | null
  vendor?: string | null
}

export type ProjectItem = {
  id?: string
  name: string
  code?: string | null
  owner: string
  status: string
  progress: number | null
  deadline: string | null
  startDate: string | null
  actualEndDate?: string | null
  priority: string
  isOverdue: boolean
  daysRemaining: number | null
  healthStatus: "Completed" | "On track" | "At risk" | "Overdue" | "Stalled" | "Unknown"
  // Extended fields for evidence-backed intelligence
  budget: number | null
  contractValue?: number | null
  actualCost: number | null
  remainingBudget: number | null
  budgetUtilizationPercent: number | null
  isOverBudget: boolean
  riskLevel: "High" | "Medium" | "Low" | "Insufficient Evidence"
  riskClassification: "Verified Issue" | "Potential Risk" | "On Track" | "Insufficient Evidence"
  riskFactors: string[]
  expenses: ProjectExpenseItem[]
  hasExpenseTracking: boolean
  source?: string
}

export type ProjectIntelligenceMetrics = {
  projects: ProjectItem[]
  totalProjects: number
  activeCount: number
  completedCount: number
  overdueCount: number
  overBudgetCount: number
  insufficientEvidenceCount: number
  totalBudget: number | null
  totalActualSpend: number | null
  knownBudgetCount: number
  knownSpendCount: number
  hasFinancialBaselines: boolean
}

export type ChangeItem = {
  metric: string
  domain: string
  currentValue: number
  previousValue: number | null
  change: number | null
  changePercent: number | null
  direction: "up" | "down" | "unchanged" | "unknown"
  magnitude: "large" | "medium" | "small" | "unknown"
  evidence: string
  hasHistoricalBaseline?: boolean
  statusClassification?: "Verified Increase" | "Verified Decrease" | "No Material Change" | "Insufficient Historical Evidence"
  comparisonPeriod?: string
  sourceProvenance?: string
  explanation?: string
  potentialFactors?: string[]
  limitations?: string
  investigateUrl?: string
}

export type ChangesIntelligence = {
  changes: ChangeItem[]
  comparisonPeriod: {
    currentStart: string | null
    currentEnd: string | null
    previousStart: string | null
    previousEnd: string | null
    windowDays: number
    hasHistoricalBaseline: boolean
    isPartialCurrentWindow: boolean
  }
  summary: {
    totalChanges: number
    verifiedIncreases: number
    verifiedDecreases: number
    noMaterialChange: number
    baselineUnavailable: number
  }
  productShifts: {
    topRising: Array<{ name: string; currentRevenue: number; previousRevenue: number; diff: number; pctChange: number | null }>
    topDeclining: Array<{ name: string; currentRevenue: number; previousRevenue: number; diff: number; pctChange: number | null }>
    topProducts: ProductItem[]
    hasProductHistory: boolean
  }
  customerShifts: {
    topCustomers: CustomerItem[]
  }
  sourceComposition?: WorkspaceSourceComposition
}

// ---------------------------------------------------------------------------
// Order Metrics
// ---------------------------------------------------------------------------

/**
 * Compute aggregate order metrics from sales rows.
 */
export function computeOrderMetrics(rows: Row[], schema?: RowSchema): OrderMetrics {
  const s = schema ?? (rows[0] ? detectRowSchema(rows[0]) : null)
  if (!s) return { revenue: 0, orders: 0, units: 0, averageOrderValue: 0, returns: 0, totalRows: 0 }

  const activeRows = rows.filter((row) => {
    if (!s.status) return true
    return !isCancelled(text(row[s.status]))
  })

  const revenue = activeRows.reduce((sum, row) => sum + (s.revenue ? num(row[s.revenue]) : 0), 0)
  const units = activeRows.reduce((sum, row) => sum + (s.quantity ? num(row[s.quantity]) : 0), 0)
  const orders = activeRows.length
  const returns = rows.length - activeRows.length

  return {
    revenue,
    orders,
    units,
    averageOrderValue: orders > 0 ? revenue / orders : 0,
    returns,
    totalRows: rows.length,
  }
}

// ---------------------------------------------------------------------------
// Period Comparison
// ---------------------------------------------------------------------------

/**
 * Compare current 30-day period vs previous 30-day period.
 */
export function computePeriodComparison(
  rows: Row[],
  schema?: RowSchema
): PeriodComparison {
  const s = schema ?? (rows[0] ? detectRowSchema(rows[0]) : null)

  const empty: PeriodComparison = {
    currentRevenue: 0, previousRevenue: 0, revenueChange: null,
    currentOrders: 0, previousOrders: 0, ordersChange: null,
    currentUnits: 0, previousUnits: 0,
    currentAOV: 0, previousAOV: 0, aovChange: null,
    latestDate: null, currentStart: null, previousStart: null,
  }

  if (!s || !s.date) return empty

  // Filter active orders with dates
  const dated = rows
    .map((row) => ({ row, date: parseDate(row[s.date!]), cancelled: s.status ? isCancelled(text(row[s.status])) : false }))
    .filter((item): item is typeof item & { date: string } => item.date !== null && !item.cancelled)

  if (dated.length === 0) return empty

  const latestDate = dated.reduce((max, item) => item.date > max ? item.date : max, dated[0].date)
  const currentStart = addDays(latestDate, -29)
  const previousEnd = addDays(currentStart, -1)
  const previousStart = addDays(previousEnd, -29)

  const current = dated.filter((item) => item.date >= currentStart && item.date <= latestDate)
  const previous = dated.filter((item) => item.date >= previousStart && item.date <= previousEnd)

  const sumRevenue = (items: typeof dated) =>
    items.reduce((sum, item) => sum + (s.revenue ? num(item.row[s.revenue]) : 0), 0)
  const sumUnits = (items: typeof dated) =>
    items.reduce((sum, item) => sum + (s.quantity ? num(item.row[s.quantity]) : 0), 0)

  const currentRevenue = sumRevenue(current)
  const previousRevenue = sumRevenue(previous)
  const currentOrders = current.length
  const previousOrders = previous.length
  const currentUnits = sumUnits(current)
  const previousUnits = sumUnits(previous)
  const currentAOV = currentOrders > 0 ? currentRevenue / currentOrders : 0
  const previousAOV = previousOrders > 0 ? previousRevenue / previousOrders : 0

  const pctChange = (curr: number, prev: number) =>
    prev === 0 ? (curr > 0 ? null : 0) : ((curr - prev) / prev) * 100

  return {
    currentRevenue,
    previousRevenue,
    revenueChange: pctChange(currentRevenue, previousRevenue),
    currentOrders,
    previousOrders,
    ordersChange: pctChange(currentOrders, previousOrders),
    currentUnits,
    previousUnits,
    currentAOV,
    previousAOV,
    aovChange: pctChange(currentAOV, previousAOV),
    latestDate,
    currentStart,
    previousStart,
  }
}

// ---------------------------------------------------------------------------
// Inventory Metrics
// ---------------------------------------------------------------------------

/**
 * Checks whether a row represents an inventory movement transaction
 * rather than a stock on hand balance snapshot.
 */
export function isInventoryMovementRow(row: Row): boolean {
  return Boolean(
    (row.transaction_type !== undefined && row.transaction_type !== null && row.transaction_type !== "") ||
    (row.movement_type !== undefined && row.movement_type !== null && row.movement_type !== "") ||
    (row.tx_type !== undefined && row.tx_type !== null && row.tx_type !== "") ||
    row.datasetId === "pos-inventory-movements"
  )
}

/**
 * Compute inventory metrics from inventory-classified rows.
 * Only processes stock balance rows — movement transactions are excluded.
 */
export function computeInventoryMetrics(rows: Row[], schema?: RowSchema): InventoryMetrics {
  // Exclude movement records so ledger entries don't masquerade as separate stock items
  const balanceRows = rows.filter((r) => !isInventoryMovementRow(r))
  const s = schema ?? (balanceRows[0] ? detectRowSchema(balanceRows[0]) : null)

  if (!s || balanceRows.length === 0) {
    return {
      totalValue: 0,
      isPartialValuation: false,
      valuationCoveragePercent: 0,
      valuedItemCount: 0,
      unvaluedItemCount: 0,
      recordCount: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
      criticalCount: 0,
      healthyCount: 0,
      unknownStockCount: 0,
      hasReorderData: false,
      items: [],
    }
  }

  const hasReorderData = s.reorderLevel !== null

  const items: InventoryItem[] = balanceRows.map((row) => {
    // Current stock: preserve null if key is missing or value is null/empty.
    // Do not fabricate zero for missing stock.
    const stockKey = s.stockQty
    let currentStock: number | null = null
    if (stockKey && row[stockKey] !== null && row[stockKey] !== undefined && row[stockKey] !== "") {
      const val = row[stockKey]
      if (typeof val === "number" && Number.isFinite(val)) {
        currentStock = val
      } else {
        const parsed = Number(text(val).replace(/[₹$€£,%\s]/g, ""))
        if (Number.isFinite(parsed)) currentStock = parsed
      }
    }

    const reorderLevel = s.reorderLevel && row[s.reorderLevel] !== null && row[s.reorderLevel] !== undefined && row[s.reorderLevel] !== ""
      ? num(row[s.reorderLevel])
      : null

    const costKey = s.unitCost
    let unitCost: number | null = null
    if (costKey && row[costKey] !== null && row[costKey] !== undefined && row[costKey] !== "") {
      const val = row[costKey]
      if (typeof val === "number" && Number.isFinite(val)) {
        unitCost = val
      } else {
        const parsed = Number(text(val).replace(/[₹$€£,%\s]/g, ""))
        if (Number.isFinite(parsed)) unitCost = parsed
      }
    }

    const nameKey = keyOf(row, ["product_name", "product", "item", "description"])
    const product = nameKey
      ? text(row[nameKey])
      : s.product
      ? text(row[s.product])
      : s.entityName
      ? text(row[s.entityName])
      : "Unknown product"
    const skuKey = keyOf(row, ["sku", "product_code", "item_code", "barcode"])
    const sku = skuKey ? text(row[skuKey]) : ""
    const unitKey = keyOf(row, ["unit", "uom", "unit_of_measure"])
    const unit = unitKey ? text(row[unitKey]) : null
    const warehouse = s.warehouse ? text(row[s.warehouse]) : ""

    let status: InventoryItem["status"] = "Healthy"
    if (currentStock === null) {
      status = "Unavailable"
    } else if (currentStock <= 0) {
      status = "Out of stock"
    } else if (reorderLevel !== null && currentStock <= reorderLevel * 0.5) {
      status = "Critical"
    } else if (reorderLevel !== null && currentStock <= reorderLevel) {
      status = "Low"
    } else if (reorderLevel === null && currentStock <= 5) {
      status = "Critical"
    } else if (reorderLevel === null && currentStock <= 10) {
      status = "Low"
    }

    const hasValuation = currentStock !== null && unitCost !== null && unitCost >= 0
    const inventoryValue =
      currentStock !== null && unitCost !== null && unitCost >= 0
        ? currentStock * unitCost
        : null

    return {
      id: row.id || row.product_id ? String(row.id || row.product_id) : undefined,
      product: product || "Unknown product",
      sku,
      unit,
      currentStock,
      reorderLevel,
      unitCost,
      inventoryValue,
      hasValuation,
      status,
      warehouse,
      source: row.source ? String(row.source) : undefined,
    }
  })

  const valuedItems = items.filter((i) => i.hasValuation)
  const valuedItemCount = valuedItems.length
  const unvaluedItemCount = items.length - valuedItemCount
  const isPartialValuation = valuedItemCount > 0 && unvaluedItemCount > 0
  const valuationCoveragePercent = items.length > 0 ? Math.round((valuedItemCount / items.length) * 100) : 0
  const totalValue = valuedItemCount > 0
    ? items.reduce((sum, item) => sum + (item.inventoryValue ?? 0), 0)
    : (items.length > 0 ? null : 0)

  return {
    totalValue,
    isPartialValuation,
    valuationCoveragePercent,
    valuedItemCount,
    unvaluedItemCount,
    recordCount: items.length,
    lowStockCount: items.filter((i) => i.status === "Low" || i.status === "Critical").length,
    outOfStockCount: items.filter((i) => i.status === "Out of stock").length,
    criticalCount: items.filter((i) => i.status === "Critical").length,
    healthyCount: items.filter((i) => i.status === "Healthy").length,
    unknownStockCount: items.filter((i) => i.status === "Unavailable").length,
    hasReorderData,
    items,
  }
}

/**
 * Computes stock movement metrics (inbound, outbound, adjustments, net movement)
 * from inventory transaction records.
 */
export function computeMovementMetrics(rows: Row[]): MovementMetrics {
  const movementRows = rows.filter(isInventoryMovementRow)

  if (movementRows.length === 0) {
    return {
      totalReceived: 0,
      totalIssued: 0,
      totalAdjusted: 0,
      totalReturned: 0,
      netMovement: 0,
      movementCount: 0,
      startDate: null,
      endDate: null,
      recentMovements: [],
      hasMovements: false,
    }
  }

  let totalReceived = 0
  let totalIssued = 0
  let totalAdjusted = 0
  let totalReturned = 0
  const dates: string[] = []

  const recentMovements: StockMovementItem[] = movementRows.map((r, i) => {
    const rawType = String(r.transaction_type || r.movement_type || r.tx_type || "adjustment").toLowerCase()
    const rawQty = num(r.quantity ?? r.qty ?? r.delta ?? 0)
    const cost = r.unit_cost !== null && r.unit_cost !== undefined ? num(r.unit_cost) : null
    const dateStr = r.transaction_date ? String(r.transaction_date) : (r.date ? String(r.date) : (r.created_at ? String(r.created_at).slice(0, 10) : null))
    if (dateStr) dates.push(dateStr)

    let normalizedType = rawType
    if (rawType.includes("purchase") || rawType.includes("inbound") || rawType.includes("receipt") || rawType.includes("receive")) {
      normalizedType = "purchase"
      totalReceived += Math.abs(rawQty)
    } else if (rawType.includes("sale") || rawType.includes("outbound") || rawType.includes("issue")) {
      normalizedType = "sale"
      totalIssued += Math.abs(rawQty)
    } else if (rawType.includes("return")) {
      normalizedType = "return"
      totalReturned += Math.abs(rawQty)
    } else if (rawType.includes("transfer")) {
      normalizedType = "transfer"
      totalAdjusted += rawQty
    } else {
      normalizedType = "adjustment"
      totalAdjusted += rawQty
    }

    return {
      id: String(r.transaction_id || r.id || `tx-${i}`),
      productId: r.product_id ? String(r.product_id) : null,
      product: String(r.product || r.product_name || "Unknown Product"),
      sku: r.sku ? String(r.sku) : null,
      unit: r.unit ? String(r.unit) : null,
      transactionType: normalizedType,
      quantity: rawQty,
      unitCost: cost,
      reference: r.reference ? String(r.reference) : null,
      supplier: r.supplier ? String(r.supplier) : (r.supplier_name ? String(r.supplier_name) : null),
      transactionDate: dateStr,
      source: String(r.source || "operational-ledger"),
    }
  })

  recentMovements.sort((a, b) => {
    if (!a.transactionDate) return 1
    if (!b.transactionDate) return -1
    return new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime()
  })

  dates.sort()
  const startDate = dates.length > 0 ? dates[0] : null
  const endDate = dates.length > 0 ? dates[dates.length - 1] : null
  const netMovement = totalReceived - totalIssued + totalReturned + totalAdjusted

  return {
    totalReceived,
    totalIssued,
    totalAdjusted,
    totalReturned,
    netMovement,
    movementCount: recentMovements.length,
    startDate,
    endDate,
    recentMovements: recentMovements.slice(0, 50),
    hasMovements: true,
  }
}

/**
 * Computes stockout runway and replenishment intelligence based on
 * available stock quantities and recent sales consumption velocity.
 */
export function computeReplenishmentIntelligence(
  items: InventoryItem[],
  salesRows: Row[],
  supplierMetrics?: SupplierMetrics
): ReplenishmentMetrics {
  const salesByProduct = new Map<string, number>()
  const orderDates: string[] = []

  for (const s of salesRows) {
    const status = String(s.status || "").toLowerCase()
    if (["cancelled", "canceled", "void", "voided"].includes(status)) continue

    const name = String(s.product || s.product_name || s.item || "").trim().toLowerCase()
    const id = String(s.product_id || "").trim().toLowerCase()
    const qty = num(s.quantity ?? s.qty ?? 1)
    const dateStr = s.order_date ? String(s.order_date) : (s.date ? String(s.date) : null)
    if (dateStr) orderDates.push(dateStr)

    if (name) {
      salesByProduct.set(name, (salesByProduct.get(name) || 0) + Math.abs(qty))
    }
    if (id && id !== name) {
      salesByProduct.set(id, (salesByProduct.get(id) || 0) + Math.abs(qty))
    }
  }

  let observationDays = 30
  if (orderDates.length >= 2) {
    orderDates.sort()
    const start = new Date(orderDates[0]).getTime()
    const end = new Date(orderDates[orderDates.length - 1]).getTime()
    const diffDays = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1
    if (diffDays > 0) observationDays = Math.min(diffDays, 90)
  }

  const supplierLeadTimeMap = new Map<string, { leadTime: number | null; name: string }>()
  if (supplierMetrics && supplierMetrics.items) {
    for (const sup of supplierMetrics.items) {
      supplierLeadTimeMap.set(sup.name.toLowerCase().trim(), {
        leadTime: sup.leadTime,
        name: sup.name,
      })
    }
  }

  const replenishmentItems: ReplenishmentItem[] = items.map((item) => {
    const normName = item.product.trim().toLowerCase()
    const normSku = (item.sku || "").trim().toLowerCase()
    const unitsSold = salesByProduct.get(normName) || (normSku ? salesByProduct.get(normSku) : 0) || 0
    const dailyRunRate = unitsSold > 0 ? unitsSold / observationDays : 0

    let daysOfStock: number | null = null
    let runwayStatus: ReplenishmentItem["runwayStatus"] = "Healthy Runway"
    let recommendedReorderQty: number | null = null
    let explanation = ""

    if (item.currentStock === null) {
      daysOfStock = null
      runwayStatus = "Unknown Stock"
      explanation = "Stock quantity is unavailable on record."
    } else if (item.currentStock <= 0) {
      daysOfStock = 0
      runwayStatus = "Stockout"
      explanation = "Stockout: 0 units on hand."
      if (item.reorderLevel !== null && item.reorderLevel > 0) {
        recommendedReorderQty = item.reorderLevel
      }
    } else if (dailyRunRate <= 0) {
      daysOfStock = null
      runwayStatus = "No Sales Velocity"
      explanation = `No sales recorded in the ${observationDays}-day period; runway cannot be calculated.`
      if (item.reorderLevel !== null && item.currentStock < item.reorderLevel) {
        recommendedReorderQty = item.reorderLevel - item.currentStock
      }
    } else {
      daysOfStock = Math.round(item.currentStock / dailyRunRate)

      if (daysOfStock <= 7) {
        runwayStatus = "Critical Runway"
        explanation = `Critical: approximately ${daysOfStock} days of stock remaining at current rate.`
      } else if (daysOfStock <= 14) {
        runwayStatus = "Low Runway"
        explanation = `Low runway: approximately ${daysOfStock} days of stock remaining.`
      } else {
        runwayStatus = "Healthy Runway"
        explanation = `Healthy runway: approximately ${daysOfStock} days of stock remaining.`
      }

      if (item.reorderLevel !== null && item.currentStock < item.reorderLevel) {
        recommendedReorderQty = item.reorderLevel - item.currentStock
      } else if (daysOfStock <= 14) {
        const target = Math.ceil(dailyRunRate * 14)
        if (target > item.currentStock) {
          recommendedReorderQty = target - item.currentStock
        }
      }
    }

    return {
      product: item.product,
      sku: item.sku || null,
      unit: item.unit || null,
      currentStock: item.currentStock,
      dailyRunRate: dailyRunRate > 0 ? Number(dailyRunRate.toFixed(2)) : null,
      daysOfStock,
      reorderLevel: item.reorderLevel,
      supplierLeadTime: null,
      supplierName: null,
      runwayStatus,
      recommendedReorderQty,
      explanation,
    }
  })

  const riskCount = replenishmentItems.filter(
    (i) => i.runwayStatus === "Stockout" || i.runwayStatus === "Critical Runway" || i.runwayStatus === "Low Runway"
  ).length
  const stockoutCount = replenishmentItems.filter((i) => i.runwayStatus === "Stockout").length

  return {
    items: replenishmentItems,
    riskCount,
    stockoutCount,
    observationDays,
  }
}

// ---------------------------------------------------------------------------
// Supplier Metrics
// ---------------------------------------------------------------------------

/**
 * Checks whether a row represents a purchase order or inventory purchase movement
 * rather than a supplier master directory entry.
 */
export function isPurchaseRow(row: Row): boolean {
  return Boolean(
    row.purchase_number ||
    row.purchase_id ||
    row.datasetId === "pos-purchases" ||
    (row.transaction_type === "purchase" && (row.supplier_id || row.supplier || row.supplier_name))
  )
}

/**
 * Compute supplier metrics from supplier-classified rows and purchase records.
 */
export function computeSupplierMetrics(
  rows: Row[],
  schema?: RowSchema,
  purchasesOrTransactions?: Row[]
): SupplierMetrics {
  if (rows.length === 0 && (!purchasesOrTransactions || purchasesOrTransactions.length === 0)) {
    return {
      count: 0,
      riskyCount: 0,
      averageLeadTime: null,
      hasReliabilityData: false,
      totalProcurementSpend: 0,
      activeSupplierCount: 0,
      leadTimeCoveragePercent: 0,
      items: [],
    }
  }

  // 1. Collect all purchase-related records
  const allPurchases: Row[] = []
  if (purchasesOrTransactions && purchasesOrTransactions.length > 0) {
    for (const r of purchasesOrTransactions) {
      if (isPurchaseRow(r)) {
        allPurchases.push(r)
      }
    }
  }
  for (const r of rows) {
    if (isPurchaseRow(r)) {
      allPurchases.push(r)
    }
  }

  // 2. Group purchases by supplier id and supplier name
  type SupplierPurchaseSummary = {
    totalSpend: number
    purchaseCount: number
    lastPurchaseDate: string | null
    products: Set<string>
    lateDeliveries: number
    observedLeadTimes: number[]
  }
  const purchaseMap = new Map<string, SupplierPurchaseSummary>()

  for (const p of allPurchases) {
    const suppId = p.supplier_id ? String(p.supplier_id).trim().toLowerCase() : ""
    const suppName = String(p.supplier || p.supplier_name || p.vendor || p.vendor_name || "").trim().toLowerCase()
    const key = suppId || suppName
    if (!key) continue

    const existing = purchaseMap.get(key) || {
      totalSpend: 0,
      purchaseCount: 0,
      lastPurchaseDate: null,
      products: new Set<string>(),
      lateDeliveries: 0,
      observedLeadTimes: [],
    }

    const spend = num(p.total_amount ?? p.amount ?? (p.quantity && p.unit_cost ? num(p.quantity) * num(p.unit_cost) : 0))
    existing.totalSpend += spend
    existing.purchaseCount += 1

    const dateStr = p.order_date
      ? String(p.order_date)
      : p.date
      ? String(p.date)
      : p.transaction_date
      ? String(p.transaction_date)
      : null
    if (dateStr && (!existing.lastPurchaseDate || new Date(dateStr) > new Date(existing.lastPurchaseDate))) {
      existing.lastPurchaseDate = dateStr
    }

    if (Array.isArray(p.products)) {
      p.products.forEach((prod: unknown) => {
        if (prod) existing.products.add(String(prod))
      })
    } else if (p.product || p.product_name) {
      existing.products.add(String(p.product || p.product_name))
    }

    // Check delivery lateness if expected and received dates are available
    if (p.expected_date && p.received_date) {
      const exp = new Date(String(p.expected_date))
      const rec = new Date(String(p.received_date))
      if (!isNaN(exp.getTime()) && !isNaN(rec.getTime()) && rec > exp) {
        existing.lateDeliveries += 1
      }
      if (p.order_date) {
        const ord = new Date(String(p.order_date))
        if (!isNaN(ord.getTime()) && !isNaN(rec.getTime())) {
          const days = Math.round((rec.getTime() - ord.getTime()) / (1000 * 60 * 60 * 24))
          if (days >= 0 && days < 365) existing.observedLeadTimes.push(days)
        }
      }
    }

    purchaseMap.set(key, existing)
    if (suppId && suppName && suppId !== suppName) {
      purchaseMap.set(suppName, existing)
    }
  }

  // 3. Process supplier master rows (exclude purchase transactions so POs don't masquerade as suppliers)
  const masterRows = rows.filter((r) => !isPurchaseRow(r))
  const rowsToProcess = masterRows.length > 0 ? masterRows : rows
  const s = schema ?? (rowsToProcess[0] ? detectRowSchema(rowsToProcess[0]) : null)

  const hasReliabilityData = Boolean(s && s.reliability !== null)

  // Calculate total procurement spend across all purchases
  let totalProcurementSpend = 0
  for (const val of new Set(purchaseMap.values())) {
    totalProcurementSpend += val.totalSpend
  }

  const items: SupplierItem[] = rowsToProcess.map((row) => {
    const nameKey = keyOf(row, ["supplier_name", "supplier", "vendor_name", "vendor", "name"])
    const name = nameKey
      ? text(row[nameKey])
      : s?.supplierName
      ? text(row[s.supplierName])
      : "Unknown supplier"

    const id = row.id || row.supplier_id ? String(row.id || row.supplier_id) : undefined
    const lookupKey = (id ? String(id).trim().toLowerCase() : "") || name.trim().toLowerCase()
    const purchases = purchaseMap.get(lookupKey)

    // Lead time: prefer provided, fall back to observed from deliveries
    const providedLeadTime = s?.leadTime && row[s.leadTime] !== null && row[s.leadTime] !== undefined && row[s.leadTime] !== ""
      ? num(row[s.leadTime])
      : null

    let observedLeadTime: number | null = null
    if (purchases && purchases.observedLeadTimes.length > 0) {
      observedLeadTime = Math.round(
        purchases.observedLeadTimes.reduce((a, b) => a + b, 0) / purchases.observedLeadTimes.length
      )
    }

    const leadTime = providedLeadTime !== null ? providedLeadTime : observedLeadTime
    const leadTimeBasis: SupplierItem["leadTimeBasis"] =
      providedLeadTime !== null ? "Provided" : observedLeadTime !== null ? "Observed" : "Unavailable"

    // Reliability: provided score
    const reliability = s?.reliability && row[s.reliability] !== null && row[s.reliability] !== undefined && row[s.reliability] !== ""
      ? num(row[s.reliability])
      : null
    const reliabilityBasis: SupplierItem["reliabilityBasis"] =
      reliability !== null ? "Score" : "Unavailable"

    const statusKey = keyOf(row, ["status", "supplier_status"])
    const status = statusKey ? text(row[statusKey]) : "Active"

    const purchaseCount = purchases ? purchases.purchaseCount : 0
    const totalSpend = purchases && purchases.totalSpend > 0 ? purchases.totalSpend : null
    const lastPurchaseDate = purchases ? purchases.lastPurchaseDate : null
    const productsSupplied = purchases ? Array.from(purchases.products) : []
    const lateDeliveryCount = purchases ? purchases.lateDeliveries : 0

    const procurementSharePercent =
      totalSpend !== null && totalProcurementSpend > 0
        ? Number(((totalSpend / totalProcurementSpend) * 100).toFixed(1))
        : null

    // Deterministic risk scoring & transparent factor audit
    const riskFactors: string[] = []
    let riskScore = 0
    const statusLower = status.toLowerCase()

    if (["watch", "at risk", "risk", "delayed", "poor", "inactive"].some((term) => statusLower.includes(term))) {
      riskScore += 2
      riskFactors.push(`Registry status is marked as "${status}".`)
    }

    if (lateDeliveryCount > 0) {
      riskScore += 2
      riskFactors.push(`${lateDeliveryCount} deliveries arrived after expected delivery date.`)
    }

    if (leadTime !== null && leadTime >= 10) {
      riskScore += 1
      riskFactors.push(`Lead time (${leadTime}d) meets or exceeds standard 10-day benchmark.`)
    }

    if (reliability !== null && reliability < 80) {
      riskScore += 1
      riskFactors.push(`Reliability score (${reliability}%) falls below 80% benchmark.`)
    }

    if (procurementSharePercent !== null && procurementSharePercent >= 40) {
      riskScore += 1
      riskFactors.push(`Concentration risk: accounts for ${procurementSharePercent}% of total procurement spend.`)
    }

    // Risk Classification & Level (honest evidence distinction)
    let riskClassification: SupplierItem["riskClassification"] = "Low Risk"
    let riskLevel: SupplierItem["riskLevel"] = "Low"

    if (leadTime === null && reliability === null && purchaseCount === 0) {
      riskClassification = "Insufficient Evidence"
      riskLevel = "Insufficient Evidence"
      if (riskFactors.length === 0) {
        riskFactors.push("No lead time, reliability ratings, or purchase orders recorded yet.")
      }
    } else if (
      statusLower.includes("risk") ||
      statusLower.includes("watch") ||
      statusLower.includes("delayed") ||
      lateDeliveryCount > 0
    ) {
      riskClassification = "Verified Risk"
      riskLevel = riskScore >= 3 ? "High" : "Medium"
    } else if (riskScore >= 1) {
      riskClassification = "Potential Risk"
      riskLevel = riskScore >= 3 ? "High" : "Medium"
    } else {
      riskClassification = "Low Risk"
      riskLevel = "Low"
    }

    return {
      id,
      name: name || "Unknown supplier",
      code: row.code ? text(row.code) : null,
      location: row.location ? text(row.location) : null,
      contactName: row.contact_name ? text(row.contact_name) : null,
      email: row.email ? text(row.email) : null,
      phone: row.phone ? text(row.phone) : null,
      leadTime,
      leadTimeBasis,
      reliability,
      reliabilityBasis,
      status,
      riskScore,
      riskLevel,
      riskClassification,
      riskFactors,
      totalSpend,
      purchaseCount,
      lastPurchaseDate,
      productsSupplied,
      procurementSharePercent,
      lateDeliveryCount,
      source: row.source ? String(row.source) : undefined,
    }
  })

  const leadTimes = items.filter((i) => i.leadTime !== null).map((i) => i.leadTime!)
  const averageLeadTime =
    leadTimes.length > 0 ? leadTimes.reduce((sum, lt) => sum + lt, 0) / leadTimes.length : null

  const leadTimeCoveragePercent =
    items.length > 0 ? Math.round((leadTimes.length / items.length) * 100) : 0
  const activeSupplierCount = items.filter((i) => i.status.toLowerCase() === "active").length

  return {
    count: items.length,
    riskyCount: items.filter((i) => i.riskLevel === "High" || i.riskLevel === "Medium").length,
    averageLeadTime,
    hasReliabilityData,
    totalProcurementSpend: totalProcurementSpend > 0 ? totalProcurementSpend : null,
    activeSupplierCount,
    leadTimeCoveragePercent,
    items: items.sort((a, b) => b.riskScore - a.riskScore),
  }
}

// ---------------------------------------------------------------------------
// Customer Metrics
// ---------------------------------------------------------------------------

/**
 * Compute customer metrics from order rows.
 */
export function computeCustomerMetrics(
  orderRows: Row[],
  schema?: RowSchema
): CustomerMetrics {
  const s = schema ?? (orderRows[0] ? detectRowSchema(orderRows[0]) : null)

  if (!s || !s.customer) {
    return { uniqueCount: 0, repeatCount: 0, topCustomers: [] }
  }

  const customerMap = new Map<string, { orders: number; revenue: number; units: number }>()
  const activeRows = orderRows.filter((row) => !s.status || !isCancelled(text(row[s.status])))

  for (const row of activeRows) {
    const id = text(row[s.customer!])
    if (!id) continue
    const current = customerMap.get(id) ?? { orders: 0, revenue: 0, units: 0 }
    current.orders += 1
    current.revenue += s.revenue ? num(row[s.revenue]) : 0
    current.units += s.quantity ? num(row[s.quantity]) : 0
    customerMap.set(id, current)
  }

  const totalRevenue = [...customerMap.values()].reduce((sum, c) => sum + c.revenue, 0)

  const topCustomers: CustomerItem[] = [...customerMap.entries()]
    .map(([id, data]) => ({
      id,
      name: id,
      orders: data.orders,
      revenue: data.revenue,
      units: data.units,
      averageOrderValue: data.orders > 0 ? data.revenue / data.orders : 0,
      share: totalRevenue > 0 ? (data.revenue / totalRevenue) * 100 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 25)

  const repeatCount = [...customerMap.values()].filter((c) => c.orders > 1).length

  return {
    uniqueCount: customerMap.size,
    repeatCount,
    topCustomers,
  }
}

// ---------------------------------------------------------------------------
// Product Metrics
// ---------------------------------------------------------------------------

/**
 * Compute product metrics from order rows.
 */
export function computeProductMetrics(
  orderRows: Row[],
  schema?: RowSchema
): ProductMetrics {
  const s = schema ?? (orderRows[0] ? detectRowSchema(orderRows[0]) : null)

  if (!s || !s.product) {
    return { uniqueCount: 0, topProducts: [] }
  }

  const productMap = new Map<string, { orders: number; revenue: number; units: number; category: string }>()
  const activeRows = orderRows.filter((row) => !s.status || !isCancelled(text(row[s.status])))

  for (const row of activeRows) {
    const id = text(row[s.product!])
    if (!id) continue
    const current = productMap.get(id) ?? { orders: 0, revenue: 0, units: 0, category: "" }
    current.orders += 1
    current.revenue += s.revenue ? num(row[s.revenue]) : 0
    current.units += s.quantity ? num(row[s.quantity]) : 0
    if (!current.category && s.category) {
      current.category = text(row[s.category])
    }
    productMap.set(id, current)
  }

  const totalRevenue = [...productMap.values()].reduce((sum, p) => sum + p.revenue, 0)

  const topProducts: ProductItem[] = [...productMap.entries()]
    .map(([id, data]) => ({
      id,
      name: id,
      orders: data.orders,
      revenue: data.revenue,
      units: data.units,
      share: totalRevenue > 0 ? (data.revenue / totalRevenue) * 100 : 0,
      category: data.category,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 25)

  return {
    uniqueCount: productMap.size,
    topProducts,
  }
}

// ---------------------------------------------------------------------------
// Project Metrics
// ---------------------------------------------------------------------------

/**
 * Compute project health from project-classified rows.
  */
function parseNumeric(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null
  if (typeof val === "number") return Number.isFinite(val) ? val : null
  const cleaned = text(val).replace(/[₹$€£,%\s]/g, "")
  if (cleaned === "") return null
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : null
}

export function computeProjectIntelligence(
  rows: Row[],
  expenseRows?: Row[],
  schema?: RowSchema
): ProjectIntelligenceMetrics {
  const s = schema ?? (rows[0] ? detectRowSchema(rows[0]) : null)
  if (!s || rows.length === 0) {
    return {
      projects: [],
      totalProjects: 0,
      activeCount: 0,
      completedCount: 0,
      overdueCount: 0,
      overBudgetCount: 0,
      insufficientEvidenceCount: 0,
      totalBudget: null,
      totalActualSpend: null,
      knownBudgetCount: 0,
      knownSpendCount: 0,
      hasFinancialBaselines: false,
    }
  }

  const today = new Date().toISOString().slice(0, 10)

  // Map and group expenses that have an explicit project relationship
  // CRITICAL: Only expenses with explicit project_id are attributed to projects!
  const expensesByProject = new Map<string, ProjectExpenseItem[]>()
  if (expenseRows && expenseRows.length > 0) {
    expenseRows.forEach((eRow, idx) => {
      const rawProjId = eRow.project_id ?? eRow.projectId ?? eRow.project
      if (!rawProjId || (typeof rawProjId !== "string" && typeof rawProjId !== "number")) {
        return // Exclude general business expenses!
      }
      const projIdStr = String(rawProjId).trim()
      if (!projIdStr) return

      const rawAmount = eRow.amount ?? eRow.expense ?? eRow.cost
      const amount = typeof rawAmount === "number" ? rawAmount : (num(rawAmount) ?? 0)

      const expItem: ProjectExpenseItem = {
        id: text(eRow.id ?? eRow.expense_id ?? `exp-${idx}`),
        category: text(eRow.category ?? eRow.expense_category ?? "General"),
        amount,
        date: parseDate(eRow.date ?? eRow.expense_date ?? eRow.created_at),
        description: text(eRow.description ?? eRow.notes ?? ""),
        vendor: text(eRow.vendor ?? eRow.supplier_name ?? eRow.supplier ?? ""),
      }

      const existing = expensesByProject.get(projIdStr) ?? []
      existing.push(expItem)
      expensesByProject.set(projIdStr, existing)
    })
  }

  const projects: ProjectItem[] = rows.map((row, idx) => {
    const rowSchema = detectRowSchema(row)
    const name = rowSchema.projectName ? text(row[rowSchema.projectName]) : (text(row.name) || `Project ${idx + 1}`)
    const code = rowSchema.projectCode ? text(row[rowSchema.projectCode]) : (text(row.code) || null)
    const id = text(row.id ?? row.project_id ?? row.projectId ?? code ?? `proj-${idx + 1}`)
    const owner = rowSchema.owner ? text(row[rowSchema.owner]) : (text(row.owner) || "—")
    const status = rowSchema.status ? text(row[rowSchema.status]) : (text(row.status) || "planning")
    const priority = rowSchema.priority ? text(row[rowSchema.priority]) : (text(row.priority) || "—")
    const source = text(row.source) || undefined

    const progressVal = rowSchema.progress
      ? parseNumeric(row[rowSchema.progress])
      : parseNumeric(row.progress)
    const deadline = rowSchema.deadline
      ? parseDate(row[rowSchema.deadline])
      : parseDate(row.deadline ?? row.due_date ?? row.expected_end_date)
    const startDate = rowSchema.startDate ? parseDate(row[rowSchema.startDate]) : parseDate(row.start_date)
    const actualEndDate = rowSchema.actualEndDate
      ? parseDate(row[rowSchema.actualEndDate])
      : parseDate(row.actual_end_date)

    // Budget handling: estimated_cost is the project cost budget.
    // Do NOT silently substitute contract_value, which represents contract revenue.
    const rawBudget = rowSchema.budget
      ? row[rowSchema.budget]
      : (row.budget ?? row.estimated_cost ?? row.planned_cost ?? row.estimated_budget)
    const budget = parseNumeric(rawBudget)

    const rawContractValue = rowSchema.contractValue
      ? row[rowSchema.contractValue]
      : (row.contract_value ?? row.contractValue)
    const contractValue = parseNumeric(rawContractValue)

    // Direct cost on row
    const rawCost = rowSchema.actualCost
      ? row[rowSchema.actualCost]
      : (row.actual_cost ?? row.actualCost ?? row.spend)
    const rowCost = parseNumeric(rawCost)

    // Match attributed expenses strictly by explicit project_id (row.id or row.project_id)
    // Do NOT match by project name or code.
    const explicitProjectId = text(row.id ?? row.project_id ?? row.projectId)
    const matchedExpenses: ProjectExpenseItem[] = explicitProjectId
      ? (expensesByProject.get(explicitProjectId) ?? [])
      : []
    const uniqueExpenses = matchedExpenses

    const hasLinkedExpenses = uniqueExpenses.length > 0
    const expensesTotal = hasLinkedExpenses ? uniqueExpenses.reduce((sum, e) => sum + e.amount, 0) : 0

    let actualCost: number | null = null
    let hasExpenseTracking = false
    if (hasLinkedExpenses) {
      hasExpenseTracking = true
      actualCost = rowCost !== null ? Math.max(rowCost, expensesTotal) : expensesTotal
    } else if (rowCost !== null) {
      hasExpenseTracking = true
      actualCost = rowCost
    }

    // Remaining budget and utilization
    let remainingBudget: number | null = null
    let budgetUtilizationPercent: number | null = null
    let isOverBudget = false

    if (budget !== null && actualCost !== null) {
      remainingBudget = budget - actualCost
      if (budget > 0) {
        budgetUtilizationPercent = Math.round((actualCost / budget) * 100)
        isOverBudget = actualCost > budget
      } else {
        // Budget is genuine 0
        budgetUtilizationPercent = actualCost > 0 ? 100 : 0
        isOverBudget = actualCost > 0
      }
    }

    // Progress must use an actual supported progress field. Never infer a percentage from spend, project age, or status.
    const progress = progressVal

    // Timeline analysis
    const statusLower = status.toLowerCase()
    const isCompleted =
      statusLower === "completed" ||
      statusLower === "done" ||
      statusLower === "finished" ||
      actualEndDate !== null
    let isOverdue = false
    let daysRemaining: number | null = null

    if (deadline !== null) {
      const todayTime = new Date(today).getTime()
      const deadlineTime = new Date(deadline).getTime()
      if (!isNaN(deadlineTime)) {
        const diffMs = deadlineTime - todayTime
        daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
        isOverdue = deadline < today && !isCompleted
      }
    }

    // Risk classification & factors
    const riskFactors: string[] = []
    const hasEvidence =
      budget !== null || hasExpenseTracking || deadline !== null || (progress !== null && progress > 0)

    let riskLevel: ProjectItem["riskLevel"] = "Low"
    let riskClassification: ProjectItem["riskClassification"] = "On Track"

    if (!hasEvidence) {
      riskLevel = "Insufficient Evidence"
      riskClassification = "Insufficient Evidence"
      riskFactors.push("Insufficient baseline data: no budget, deadline, or costs on record")
    } else {
      if (isOverBudget) {
        const excess = (actualCost ?? 0) - (budget ?? 0)
        riskFactors.push(`Over budget by ${excess.toLocaleString()}`)
      }
      if (isOverdue) {
        const overdueDays = daysRemaining !== null ? Math.abs(daysRemaining) : 0
        riskFactors.push(`Deadline passed ${overdueDays} day(s) ago`)
      }

      if (riskFactors.length > 0) {
        riskLevel = "High"
        riskClassification = "Verified Issue"
      } else {
        // Potential risks
        if (daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 7 && !isCompleted) {
          riskFactors.push(`Approaching deadline (${daysRemaining} day${daysRemaining === 1 ? "" : "s"} remaining)`)
        }
        if (budgetUtilizationPercent !== null && budgetUtilizationPercent >= 90 && !isOverBudget && !isCompleted) {
          riskFactors.push(`High budget utilization (${budgetUtilizationPercent}%)`)
        }
        if (progress !== null && progress < 25 && startDate !== null && startDate < addDays(today, -14) && !isCompleted) {
          riskFactors.push("Stalled progress (<25% complete after 14 days)")
        }
        if (statusLower.includes("risk") || statusLower.includes("blocked") || statusLower.includes("hold")) {
          riskFactors.push(`Status flagged: ${status}`)
        }

        if (riskFactors.length > 0) {
          riskLevel = "Medium"
          riskClassification = "Potential Risk"
        } else {
          riskLevel = "Low"
          riskClassification = "On Track"
          if (isCompleted) {
            riskFactors.push("Project completed")
          } else {
            riskFactors.push("Project timeline and budget within parameters")
          }
        }
      }
    }

    // Health status for backward compatibility
    let healthStatus: ProjectItem["healthStatus"] = "Unknown"
    if (isCompleted) {
      healthStatus = "Completed"
    } else if (isOverdue) {
      healthStatus = "Overdue"
    } else if (riskLevel === "High" || riskLevel === "Medium") {
      healthStatus = "At risk"
    } else if (riskLevel === "Insufficient Evidence") {
      healthStatus = "Unknown"
    } else if (statusLower !== "—") {
      healthStatus = "On track"
    }

    return {
      id,
      name,
      code,
      owner,
      status,
      progress,
      deadline,
      startDate,
      actualEndDate,
      priority,
      isOverdue,
      daysRemaining,
      healthStatus,
      budget,
      contractValue,
      actualCost,
      remainingBudget,
      budgetUtilizationPercent,
      isOverBudget,
      riskLevel,
      riskClassification,
      riskFactors,
      expenses: uniqueExpenses,
      hasExpenseTracking,
      source,
    }
  })

  const totalProjects = projects.length
  const activeCount = projects.filter(
    (p) =>
      !["completed", "done", "finished", "cancelled"].includes(p.status.toLowerCase()) &&
      p.healthStatus !== "Completed"
  ).length
  const completedCount = projects.filter(
    (p) =>
      ["completed", "done", "finished"].includes(p.status.toLowerCase()) ||
      p.healthStatus === "Completed"
  ).length
  const overdueCount = projects.filter((p) => p.isOverdue).length
  const overBudgetCount = projects.filter((p) => p.isOverBudget).length
  const insufficientEvidenceCount = projects.filter(
    (p) => p.riskClassification === "Insufficient Evidence"
  ).length

  const projectsWithBudget = projects.filter((p) => p.budget !== null)
  const totalBudget =
    projectsWithBudget.length > 0
      ? projectsWithBudget.reduce((sum, p) => sum + (p.budget ?? 0), 0)
      : null
  const knownBudgetCount = projectsWithBudget.length

  const projectsWithCost = projects.filter((p) => p.actualCost !== null)
  const totalActualSpend =
    projectsWithCost.length > 0
      ? projectsWithCost.reduce((sum, p) => sum + (p.actualCost ?? 0), 0)
      : null
  const knownSpendCount = projectsWithCost.length

  const hasFinancialBaselines = totalBudget !== null || totalActualSpend !== null

  return {
    projects,
    totalProjects,
    activeCount,
    completedCount,
    overdueCount,
    overBudgetCount,
    insufficientEvidenceCount,
    totalBudget,
    totalActualSpend,
    knownBudgetCount,
    knownSpendCount,
    hasFinancialBaselines,
  }
}

/**
 * Compute project health from project-classified rows.
 */
export function computeProjectMetrics(
  rows: Row[],
  schema?: RowSchema,
  expenseRows?: Row[]
): ProjectItem[] {
  return computeProjectIntelligence(rows, expenseRows, schema).projects
}

// ---------------------------------------------------------------------------
// What Changed Comparison
// ---------------------------------------------------------------------------

/**
 * Compare current vs previous period across multiple dimensions.
 *
 * CRITICAL RULE: When a previous historical baseline is unavailable,
 * do NOT assume previousValue = 0. Instead, set previousValue = null,
 * change = null, changePercent = null, and hasHistoricalBaseline = false.
 * Preserve legitimate zero baselines when historical data exists and was actually 0.
 */
export function computeChanges(
  comparison: PeriodComparison,
  inventoryCurrent: InventoryMetrics,
  orderMetrics: OrderMetrics,
  previousPeriodReturns?: number | null,
  options?: {
    sourceProvenance?: string
    comparisonPeriod?: string
    expenses?: {
      current: number
      previous: number | null
      hasBaseline: boolean
      currentCount?: number
      previousCount?: number
    }
  }
): ChangeItem[] {
  const changes: ChangeItem[] = []

  const hasSalesBaseline = comparison.previousOrders > 0

  const getInvestigateUrl = (domain: string) => {
    if (domain === "inventory") return "/inventory"
    if (domain === "suppliers") return "/suppliers"
    if (domain === "projects") return "/projects"
    return "/autopsy"
  }

  const addChange = (
    metric: string,
    domain: string,
    currentValue: number,
    previousValue: number | null,
    hasBaseline: boolean,
    evidence: string
  ) => {
    if (!hasBaseline || previousValue === null) {
      changes.push({
        metric,
        domain,
        currentValue,
        previousValue: null,
        change: null,
        changePercent: null,
        direction: "unknown",
        magnitude: "unknown",
        evidence: `${evidence} (prior period baseline unavailable)`,
        hasHistoricalBaseline: false,
        statusClassification: "Insufficient Historical Evidence",
        comparisonPeriod: options?.comparisonPeriod,
        sourceProvenance: options?.sourceProvenance,
        explanation: "Historical baseline is unavailable for the prior comparison window in connected datasets.",
        limitations: "Requires contiguous records spanning both comparison periods.",
        investigateUrl: getInvestigateUrl(domain),
      })
      return
    }

    const diff = currentValue - previousValue
    let changePercent: number | null = null
    let direction: ChangeItem["direction"] = "unchanged"
    let magnitude: ChangeItem["magnitude"] = "small"

    if (previousValue === 0) {
      if (currentValue === 0) {
        changePercent = 0
        direction = "unchanged"
        magnitude = "small"
      } else {
        // Genuine zero baseline: percentage change is mathematically undefined (x / 0)
        changePercent = null
        direction = currentValue > 0 ? "up" : "down"
        magnitude = "large"
      }
    } else {
      changePercent = ((currentValue - previousValue) / Math.abs(previousValue)) * 100
      direction = diff > 0 ? "up" : diff < 0 ? "down" : "unchanged"
      const absPct = Math.abs(changePercent)
      magnitude = absPct >= 15 ? "large" : absPct >= 5 ? "medium" : "small"
    }

    const statusClassification =
      diff > 0
        ? "Verified Increase"
        : diff < 0
        ? "Verified Decrease"
        : "No Material Change"

    const explanation =
      diff > 0
        ? `Associated with an expansion in ${metric.toLowerCase()}; potential contributing factor to ${domain} trajectory in the current window.`
        : diff < 0
        ? `Coincided with a contraction in ${metric.toLowerCase()}; potential contributing factor to ${domain} variance in the current window.`
        : `Metric remained unchanged across the evaluated comparison window.`

    changes.push({
      metric,
      domain,
      currentValue,
      previousValue,
      change: diff,
      changePercent,
      direction,
      magnitude,
      evidence,
      hasHistoricalBaseline: true,
      statusClassification,
      comparisonPeriod: options?.comparisonPeriod,
      sourceProvenance: options?.sourceProvenance,
      explanation,
      investigateUrl: getInvestigateUrl(domain),
    })
  }

  // 1. Sales metrics (30-day period comparison)
  addChange(
    "Revenue",
    "sales",
    comparison.currentRevenue,
    hasSalesBaseline ? comparison.previousRevenue : null,
    hasSalesBaseline,
    "30-day period comparison"
  )
  addChange(
    "Orders",
    "sales",
    comparison.currentOrders,
    hasSalesBaseline ? comparison.previousOrders : null,
    hasSalesBaseline,
    "30-day period comparison"
  )
  addChange(
    "Average Order Value",
    "sales",
    comparison.currentAOV,
    hasSalesBaseline ? comparison.previousAOV : null,
    hasSalesBaseline,
    "30-day period comparison"
  )

  // 2. Returns (checked against prior period if order history exists)
  if (orderMetrics.returns > 0 || (previousPeriodReturns !== undefined && previousPeriodReturns !== null)) {
    const prevReturns =
      previousPeriodReturns !== undefined && previousPeriodReturns !== null
        ? previousPeriodReturns
        : (hasSalesBaseline ? 0 : null)

    addChange(
      "Returns",
      "sales",
      orderMetrics.returns,
      prevReturns,
      prevReturns !== null,
      hasSalesBaseline ? "Connected order returns comparison" : "Connected order data"
    )
  }

  // 3. Operating expenses (if provided)
  if (options?.expenses) {
    const exp = options.expenses
    addChange(
      "Operating Expenses",
      "finance",
      exp.current,
      exp.hasBaseline ? exp.previous : null,
      exp.hasBaseline,
      exp.hasBaseline
        ? `Operating expenses comparison (${exp.currentCount ?? 0} current vs ${exp.previousCount ?? 0} prior records)`
        : "Operational expenses data"
    )

    if (hasSalesBaseline && exp.hasBaseline && exp.previous !== null) {
      const currentNet = comparison.currentRevenue - exp.current
      const previousNet = comparison.previousRevenue - exp.previous
      addChange(
        "Net Operating Margin",
        "finance",
        currentNet,
        previousNet,
        true,
        "Correlated sales revenue minus operating expenses"
      )
    }
  }

  // 4. Inventory snapshot metrics (explicitly snapshot-only; historical baseline is not fabricated)
  if (inventoryCurrent.recordCount > 0) {
    addChange(
      "Inventory Records",
      "inventory",
      inventoryCurrent.recordCount,
      null,
      false,
      "Current inventory snapshot"
    )
    addChange(
      "Low Stock Items",
      "inventory",
      inventoryCurrent.lowStockCount,
      null,
      false,
      "Current inventory stock status"
    )
  }

  return changes.sort((a, b) => {
    const aVal = a.changePercent !== null ? Math.abs(a.changePercent) : (a.hasHistoricalBaseline ? 0 : -1)
    const bVal = b.changePercent !== null ? Math.abs(b.changePercent) : (b.hasHistoricalBaseline ? 0 : -1)
    return bVal - aVal
  })
}

/**
 * Compute comprehensive change intelligence across sales, expenses, and inventory.
 */
export function computeChangesIntelligence(
  resultRows: ClassifiedRow[],
  datasets: DatasetInfo[],
  options?: { windowDays?: number }
): ChangesIntelligence {
  const salesRows = rowsForDomain(resultRows, "sales")
  const financeRows = rowsForDomain(resultRows, "finance")
  const inventoryRows = rowsForDomain(resultRows, "inventory")

  const sourceComp = detectWorkspaceSourceComposition(datasets, resultRows)

  const salesSchema = salesRows[0] ? detectRowSchema(salesRows[0]) : null
  const datedSales = salesRows
    .map((row) => ({
      row,
      date: salesSchema?.date
        ? parseDate(row[salesSchema.date])
        : parseDate(row.date ?? row.order_date ?? row.created_at),
      cancelled: salesSchema?.status
        ? isCancelled(text(row[salesSchema.status]))
        : isCancelled(text(row.status ?? row.order_status)),
    }))
    .filter((item): item is typeof item & { date: string } => item.date !== null && !item.cancelled)

  const datedExpenses = financeRows
    .map((row) => ({
      row,
      date: parseDate(row.expense_date ?? row.date ?? row.created_at),
      amount: num(row.amount ?? row.expense ?? row.cost),
    }))
    .filter((item): item is typeof item & { date: string } => item.date !== null && item.amount > 0)

  const allDates: string[] = [
    ...datedSales.map((s) => s.date),
    ...datedExpenses.map((e) => e.date),
  ]

  const windowDays = options?.windowDays ?? 30

  if (allDates.length === 0) {
    const emptyComp = computePeriodComparison(salesRows)
    const invMetrics = computeInventoryMetrics(inventoryRows)
    const ordMetrics = computeOrderMetrics(salesRows)
    const changes = computeChanges(emptyComp, invMetrics, ordMetrics, null, {
      sourceProvenance: sourceComp.label,
    })

    return {
      changes,
      comparisonPeriod: {
        currentStart: null,
        currentEnd: null,
        previousStart: null,
        previousEnd: null,
        windowDays,
        hasHistoricalBaseline: false,
        isPartialCurrentWindow: false,
      },
      summary: {
        totalChanges: changes.length,
        verifiedIncreases: 0,
        verifiedDecreases: 0,
        noMaterialChange: 0,
        baselineUnavailable: changes.length,
      },
      productShifts: {
        topRising: [],
        topDeclining: [],
        topProducts: computeProductMetrics(salesRows).topProducts.slice(0, 5),
        hasProductHistory: false,
      },
      customerShifts: {
        topCustomers: computeCustomerMetrics(salesRows).topCustomers.slice(0, 5),
      },
      sourceComposition: sourceComp,
    }
  }

  allDates.sort()
  const earliestDate = allDates[0]
  const latestDate = allDates[allDates.length - 1]

  const currentEnd = latestDate
  const currentStart = addDays(latestDate, -(windowDays - 1))
  const previousEnd = addDays(currentStart, -1)
  const previousStart = addDays(previousEnd, -(windowDays - 1))

  const hasHistoricalData = allDates.some((d) => d <= previousEnd)
  const isPartialCurrentWindow = earliestDate > currentStart

  // Sales in current & previous equivalent windows
  const currentSalesItems = datedSales.filter(
    (item) => item.date >= currentStart && item.date <= currentEnd
  )
  const previousSalesItems = datedSales.filter(
    (item) => item.date >= previousStart && item.date <= previousEnd
  )

  const hasSalesBaseline = previousSalesItems.length > 0 || (hasHistoricalData && currentSalesItems.length > 0)

  const currentRevenue = currentSalesItems.reduce(
    (sum, item) =>
      sum + (salesSchema?.revenue ? num(item.row[salesSchema.revenue]) : num(item.row.revenue ?? item.row.amount ?? 0)),
    0
  )
  const previousRevenue = previousSalesItems.reduce(
    (sum, item) =>
      sum + (salesSchema?.revenue ? num(item.row[salesSchema.revenue]) : num(item.row.revenue ?? item.row.amount ?? 0)),
    0
  )
  const currentOrders = currentSalesItems.length
  const previousOrders = previousSalesItems.length
  const currentUnits = currentSalesItems.reduce(
    (sum, item) =>
      sum + (salesSchema?.quantity ? num(item.row[salesSchema.quantity]) : num(item.row.quantity ?? item.row.qty ?? 0)),
    0
  )
  const previousUnits = previousSalesItems.reduce(
    (sum, item) =>
      sum + (salesSchema?.quantity ? num(item.row[salesSchema.quantity]) : num(item.row.quantity ?? item.row.qty ?? 0)),
    0
  )
  const currentAOV = currentOrders > 0 ? currentRevenue / currentOrders : 0
  const previousAOV = previousOrders > 0 ? previousRevenue / previousOrders : 0

  const periodComparison: PeriodComparison = {
    currentRevenue,
    previousRevenue,
    revenueChange:
      previousRevenue === 0
        ? null
        : ((currentRevenue - previousRevenue) / previousRevenue) * 100,
    currentOrders,
    previousOrders,
    ordersChange:
      previousOrders === 0
        ? null
        : ((currentOrders - previousOrders) / previousOrders) * 100,
    currentUnits,
    previousUnits,
    currentAOV,
    previousAOV,
    aovChange:
      previousAOV === 0 ? null : ((currentAOV - previousAOV) / previousAOV) * 100,
    latestDate,
    currentStart,
    previousStart,
  }

  // Returns in current & previous windows
  const previousReturns = hasSalesBaseline
    ? datedSales.filter(
        (item) => item.cancelled && item.date >= previousStart && item.date <= previousEnd
      ).length
    : null

  // Expenses in current & previous windows
  const currentExpItems = datedExpenses.filter(
    (e) => e.date >= currentStart && e.date <= currentEnd
  )
  const previousExpItems = datedExpenses.filter(
    (e) => e.date >= previousStart && e.date <= previousEnd
  )
  const hasExpenseBaseline = previousExpItems.length > 0 || (hasHistoricalData && currentExpItems.length > 0)
  const currentExpTotal = currentExpItems.reduce((sum, e) => sum + e.amount, 0)
  const previousExpTotal = previousExpItems.reduce((sum, e) => sum + e.amount, 0)

  const compPeriodStr = `Current: ${currentStart} to ${currentEnd} · Prior: ${previousStart} to ${previousEnd}`

  const inventoryMetrics = computeInventoryMetrics(inventoryRows)
  const orderMetrics = computeOrderMetrics(salesRows)

  const changes = computeChanges(
    periodComparison,
    inventoryMetrics,
    orderMetrics,
    previousReturns,
    {
      sourceProvenance: sourceComp.label,
      comparisonPeriod: compPeriodStr,
      expenses:
        datedExpenses.length > 0
          ? {
              current: currentExpTotal,
              previous: hasExpenseBaseline ? previousExpTotal : null,
              hasBaseline: hasExpenseBaseline,
              currentCount: currentExpItems.length,
              previousCount: previousExpItems.length,
            }
          : undefined,
    }
  )

  // Product revenue shifts
  const currentProdSales = new Map<string, number>()
  const previousProdSales = new Map<string, number>()

  currentSalesItems.forEach((item) => {
    const pName = salesSchema?.product
      ? text(item.row[salesSchema.product])
      : text(item.row.product ?? item.row.name ?? "Unknown Product")
    const rev = salesSchema?.revenue
      ? num(item.row[salesSchema.revenue])
      : num(item.row.revenue ?? item.row.amount ?? 0)
    currentProdSales.set(pName, (currentProdSales.get(pName) ?? 0) + rev)
  })

  if (hasSalesBaseline) {
    previousSalesItems.forEach((item) => {
      const pName = salesSchema?.product
        ? text(item.row[salesSchema.product])
        : text(item.row.product ?? item.row.name ?? "Unknown Product")
      const rev = salesSchema?.revenue
        ? num(item.row[salesSchema.revenue])
        : num(item.row.revenue ?? item.row.amount ?? 0)
      previousProdSales.set(pName, (previousProdSales.get(pName) ?? 0) + rev)
    })
  }

  const allProdNames = Array.from(
    new Set([...currentProdSales.keys(), ...previousProdSales.keys()])
  )
  const prodDiffs = allProdNames.map((name) => {
    const cRev = currentProdSales.get(name) ?? 0
    const pRev = previousProdSales.get(name) ?? 0
    const diff = cRev - pRev
    const pct = pRev > 0 ? ((cRev - pRev) / pRev) * 100 : null
    return { name, currentRevenue: cRev, previousRevenue: pRev, diff, pctChange: pct }
  })

  const topRising = hasSalesBaseline
    ? prodDiffs
        .filter((p) => p.diff > 0)
        .sort((a, b) => b.diff - a.diff)
        .slice(0, 5)
    : []

  const topDeclining = hasSalesBaseline
    ? prodDiffs
        .filter((p) => p.diff < 0)
        .sort((a, b) => a.diff - b.diff)
        .slice(0, 5)
    : []

  const topProducts = computeProductMetrics(salesRows).topProducts.slice(0, 5)
  const topCustomers = computeCustomerMetrics(salesRows).topCustomers.slice(0, 5)

  const summary = {
    totalChanges: changes.length,
    verifiedIncreases: changes.filter((c) => c.statusClassification === "Verified Increase").length,
    verifiedDecreases: changes.filter((c) => c.statusClassification === "Verified Decrease").length,
    noMaterialChange: changes.filter((c) => c.statusClassification === "No Material Change").length,
    baselineUnavailable: changes.filter((c) => c.statusClassification === "Insufficient Historical Evidence").length,
  }

  return {
    changes,
    comparisonPeriod: {
      currentStart,
      currentEnd,
      previousStart,
      previousEnd,
      windowDays,
      hasHistoricalBaseline: hasHistoricalData,
      isPartialCurrentWindow,
    },
    summary,
    productShifts: {
      topRising,
      topDeclining,
      topProducts,
      hasProductHistory: hasSalesBaseline,
    },
    customerShifts: {
      topCustomers,
    },
    sourceComposition: sourceComp,
  }
}
