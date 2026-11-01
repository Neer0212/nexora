/**
 * Nexora — Recommendations Context Collector (Phase 3E)
 *
 * Extracts verified operational snapshots and period metrics from unified
 * workspace data to construct the pure evaluation context for the recommendations engine.
 */

import type { WorkspaceData } from "@/lib/workspace-data"
import { rowsForDomain } from "@/lib/dataset-utils"
import { text, num } from "@/lib/data-utils"
import {
  computeOrderMetrics,
  computePeriodComparison,
  computeInventoryMetrics,
  computeSupplierMetrics,
  computeCustomerMetrics,
} from "@/lib/business-metrics"
import type {
  RecommendationEvaluationContext,
  OperationalProductSnapshot,
  OperationalSupplierSnapshot,
  OperationalExpenseSnapshot,
  OperationalCustomerSnapshot,
} from "./recommendations-types"

export function buildRecommendationContext(
  workspaceData: WorkspaceData
): RecommendationEvaluationContext {
  const { context, rows } = workspaceData

  const salesRows = rowsForDomain(rows, "sales")
  const inventoryRows = rowsForDomain(rows, "inventory")
  const supplierRows = rowsForDomain(rows, "suppliers")
  const financeRows = rowsForDomain(rows, "finance")

  // 1. Period metrics & revenue comparison
  const comparison = computePeriodComparison(salesRows)
  const orderMetrics = computeOrderMetrics(salesRows)
  const inventoryMetrics = computeInventoryMetrics(inventoryRows)
  const supplierMetrics = computeSupplierMetrics(supplierRows)
  const customerMetrics = computeCustomerMetrics(salesRows)

  // Calculate total monetary refunds from salesRows
  // 1) First check for negative refund transactions (e.g. from 0014_harden_returns.sql where return orders have total_amount < 0)
  let monetaryReturns = 0
  let hasNegativeReturns = false
  for (const r of salesRows) {
    const amt = num(r.revenue ?? r.total_amount ?? r.amount ?? 0)
    if (amt < 0) {
      monetaryReturns += Math.abs(amt)
      hasNegativeReturns = true
    }
  }
  // 2) If no negative transactions exist, check for rows flagged as returned to avoid double-counting
  if (!hasNegativeReturns) {
    for (const r of salesRows) {
      const st = text(r.status ?? "").toLowerCase()
      if (st === "returned" || st === "refunded") {
        monetaryReturns += Math.abs(num(r.revenue ?? r.total_amount ?? r.amount ?? 0))
      }
    }
  }

  const today = new Date().toISOString().slice(0, 10)
  const windowStart = comparison.currentStart || comparison.latestDate || today
  const windowEnd = comparison.latestDate || today

  // Map product sales demand from salesRows (30d)
  const productDemandMap = new Map<string, { unitsSold: number; revenue: number; name: string }>()
  for (const row of salesRows) {
    const rawProd = text(row.product ?? row.product_name ?? row.item_name ?? row.item ?? "")
    if (!rawProd) continue
    const key = rawProd.toLowerCase().trim()
    const qty = Math.max(0, num(row.quantity ?? row.qty ?? row.units ?? 1))
    const rev = Math.max(0, num(row.total_amount ?? row.amount ?? row.price ?? 0))

    const existing = productDemandMap.get(key) ?? { unitsSold: 0, revenue: 0, name: rawProd }
    existing.unitsSold += qty
    existing.revenue += rev
    productDemandMap.set(key, existing)
  }

  // 2. Build product snapshots
  const products: OperationalProductSnapshot[] = inventoryMetrics.items.map((item, idx) => {
    const nameKey = item.product.toLowerCase().trim()
    const demand = productDemandMap.get(nameKey)

    return {
      id: item.id || `prod-${idx + 1}`,
      name: item.product,
      sku: item.sku || null,
      currentStock: item.currentStock,
      reorderLevel: item.reorderLevel,
      unitCost: item.unitCost,
      sellingPrice: demand && demand.unitsSold > 0 ? demand.revenue / demand.unitsSold : null,
      unitsSold30d: demand ? demand.unitsSold : 0,
      revenue30d: demand ? demand.revenue : 0,
    }
  })

  // 3. Build supplier snapshots
  const suppliers: OperationalSupplierSnapshot[] = supplierMetrics.items.map((item, idx) => ({
    id: item.id || `supp-${idx + 1}`,
    name: item.name,
    reliability: item.reliability,
    leadTime: item.leadTime,
    totalSpend: item.totalSpend ?? null,
    procurementSharePercent: item.procurementSharePercent ?? null,
    lateDeliveryCount: item.lateDeliveryCount ?? 0,
    status: item.status,
  }))

  // 4. Build expense snapshots from finance rows
  const expenseMap = new Map<string, { current: number }>()
  for (const r of financeRows) {
    const amount = num(r.amount ?? r.expense ?? r.total ?? 0)
    const cat = text(r.expense_category ?? r.category ?? "General Overhead") || "General Overhead"
    const existing = expenseMap.get(cat) ?? { current: 0 }
    existing.current += amount
    expenseMap.set(cat, existing)
  }

  const expenses: OperationalExpenseSnapshot[] = [...expenseMap.entries()].map(([cat, val]) => ({
    category: cat,
    currentAmount: val.current,
    previousAmount: null,
    changePercent: null, // Default unless historical split is detected
  }))

  // 5. Build customer snapshots
  const totalRev = comparison.currentRevenue || orderMetrics.revenue || 1
  const customers: OperationalCustomerSnapshot[] = customerMetrics.topCustomers.map((c, idx) => ({
    id: c.id || `cust-${idx + 1}`,
    name: c.name,
    totalOrders: c.orders,
    totalSpend: c.revenue,
    percentOfRevenue: Math.round((c.revenue / totalRev) * 100),
  }))

  return {
    businessId: context.businessId,
    businessName: context.businessName,
    currencyCode: context.currencyCode || "INR",
    evaluationDate: today,
    observationWindowStart: windowStart,
    observationWindowEnd: windowEnd,
    currentRevenue: comparison.currentRevenue || orderMetrics.revenue || null,
    previousRevenue: comparison.previousRevenue || null,
    revenueChangePercent: comparison.revenueChange,
    currentOrdersCount: comparison.currentOrders || orderMetrics.orders || null,
    previousOrdersCount: comparison.previousOrders || null,
    averageOrderValue: comparison.currentAOV || orderMetrics.averageOrderValue || null,
    returnsAmount: monetaryReturns > 0 ? monetaryReturns : null,
    products,
    suppliers,
    expenses,
    customers,
  }
}
