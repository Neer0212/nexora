/**
 * Nexora — Autopilot Pure Calculation Engine (Phase 3G)
 *
 * Deterministic mathematical models for simulated action execution.
 * Pure TypeScript: No React, Next.js, or database dependencies.
 *
 * INVARIANTS:
 * 1. Safe Simulation: Purely projects outcomes against input parameters.
 * 2. Immutable: Never mutates input records.
 * 3. Deterministic: Same input parameters produce identical simulated outputs.
 * 4. Transparent: Every projection explicitly provides a non-mutation disclaimer.
 */

import type {
  AutopilotActionStatus,
  AutopilotInventorySimulationParams,
  AutopilotSupplierSimulationParams,
  AutopilotExpenseSimulationParams,
  AutopilotPricingSimulationParams,
  AutopilotSimulationResult,
} from "./autopilot-types"

function formatAmount(value: number, currencyCode: string, useGrouping = false): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency: currencyCode, useGrouping,
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(value)
}

/**
 * Validates state transitions in the action governance state machine.
 */
export function isValidAutopilotTransition(
  from: AutopilotActionStatus,
  to: AutopilotActionStatus
): boolean {
  if (from === to) return false

  switch (from) {
    case "pending_approval":
      // Can be approved or rejected
      return to === "approved" || to === "rejected"

    case "approved":
      // Once approved, can enter simulation or be cancelled
      return to === "simulated" || to === "cancelled"

    case "simulated":
      // Once simulated, can be cancelled, re-approved, or reset back to pending_approval
      return to === "cancelled" || to === "approved" || to === "pending_approval"

    case "rejected":
      // A rejected action can be reopened back to pending_approval
      return to === "pending_approval"

    case "cancelled":
      // A cancelled action can be reopened back to pending_approval
      return to === "pending_approval"

    default:
      return false
  }
}

/**
 * Models simulated inventory replenishment purchase order.
 * Projects new inventory position, days of inventory, and potential retail value without mutating live stock.
 *
 * NOTE ON REVENUE TERMINOLOGY:
 * Reorder quantity multiplied by retail price represents the "Potential Retail Value"
 * of replenished inventory, NOT realized or guaranteed revenue.
 */
export function calculateSimulatedInventoryReorder(
  params: AutopilotInventorySimulationParams,
  currentStock: number,
  avgDailySales: number,
  simulatedAt: string = new Date().toISOString(),
  currencyCode = "USD"
): AutopilotSimulationResult {
  const safeCurrentStock = Math.max(0, Math.round(currentStock))
  const reorderQty = Math.max(0, Math.round(params.reorderQuantity || 0))
  const unitCost = Math.max(0, Number(params.unitCost) || 0)
  const retailPrice = Math.max(0, Number(params.retailPrice) || 0)

  const newProjectedStock = safeCurrentStock + reorderQty
  const hasDemand = avgDailySales > 0
  const baselineDaysOfStock = hasDemand
    ? Math.round((safeCurrentStock / avgDailySales) * 10) / 10
    : 0
  const projectedDaysOfStock = hasDemand
    ? Math.round((newProjectedStock / avgDailySales) * 10) / 10
    : 0
  const estimatedCapitalOutlay = Math.round(reorderQty * unitCost * 100) / 100
  const potentialRetailValue = Math.round(reorderQty * retailPrice * 100) / 100

  const daysAdded = hasDemand
    ? Math.max(0, Math.round((projectedDaysOfStock - baselineDaysOfStock) * 10) / 10)
    : 0

  return {
    simulatedAt,
    currencyCode,
    isSimulated: true,
    disclaimer: "Simulated Projection — No Actual Business Data Modified",
    projectedMetrics: [
      {
        metricName: "Available Units",
        baselineValue: safeCurrentStock,
        simulatedValue: newProjectedStock,
        delta: `+${reorderQty} units`,
        unit: "units",
      },
      {
        metricName: "Days of Inventory Buffer",
        baselineValue: hasDemand ? `${baselineDaysOfStock} days` : "No recorded demand",
        simulatedValue: hasDemand ? `${projectedDaysOfStock} days` : "No recorded demand",
        delta: hasDemand ? `+${daysAdded} days` : "0 days",
        unit: "days",
      },
      {
        metricName: "Capital Required",
        baselineValue: formatAmount(0, currencyCode),
        simulatedValue: formatAmount(estimatedCapitalOutlay, currencyCode, true),
        delta: `+${formatAmount(estimatedCapitalOutlay, currencyCode)}`,
        unit: "currency",
      },
      {
        metricName: "Potential Retail Value",
        baselineValue: formatAmount(0, currencyCode),
        simulatedValue: formatAmount(potentialRetailValue, currencyCode, true),
        delta: `+${formatAmount(potentialRetailValue, currencyCode)}`,
        unit: "currency",
      },
    ],
    operationalSafeguard: hasDemand
      ? `Safeguards an estimated ${projectedDaysOfStock} days of operational coverage, mitigating out-of-stock risk.`
      : `Replenishes stock by ${reorderQty} units. Days of coverage unavailable due to zero historical demand.`,
    financialImpact: {
      estimatedCapitalOutlay,
      projectedSavingsOrRevenuePreserved: potentialRetailValue,
    },
  }
}

/**
 * Models simulated supplier lead time / buffer adjustment.
 * Projects improved on-time delivery resilience without modifying vendor agreements.
 *
 * NOTE ON PERCENTAGE POINT (pp) SEMANTICS:
 * Shift from e.g. 70% to 90% is an improvement of 20.0 percentage points (pp).
 * Avoided delays are strictly bounded >= 0 and require positive historical deliveries.
 */
export function calculateSimulatedSupplierAdjustment(
  params: AutopilotSupplierSimulationParams,
  totalDeliveries: number,
  avgOrderValue: number,
  simulatedAt: string = new Date().toISOString(),
  currencyCode = "USD"
): AutopilotSimulationResult {
  const safeDeliveries = Math.max(0, Math.round(totalDeliveries || 0))
  const safeAvgOrderValue = Math.max(0, Number(avgOrderValue) || 0)
  const currentRate = Math.min(100, Math.max(0, Number(params.currentOnTimeRate) || 0))
  const targetRate = Math.min(100, Math.max(currentRate, Number(params.targetOnTimeRate) || currentRate))
  const rateDeltaPP = Math.round((targetRate - currentRate) * 10) / 10

  const lateDeliveriesAvoided = safeDeliveries > 0 && rateDeltaPP > 0
    ? Math.max(0, Math.round((safeDeliveries * rateDeltaPP) / 100))
    : 0

  const estimatedOrderValueProtected = Math.round(lateDeliveriesAvoided * safeAvgOrderValue * 100) / 100
  const bufferDays = Math.max(0, Math.round(params.reorderBufferDays || 0))

  return {
    simulatedAt,
    currencyCode,
    isSimulated: true,
    disclaimer: "Simulated Projection — No Actual Business Data Modified",
    projectedMetrics: [
      {
        metricName: "On-Time Delivery Target",
        baselineValue: `${currentRate.toFixed(1)}%`,
        simulatedValue: `${targetRate.toFixed(1)}%`,
        delta: `+${rateDeltaPP.toFixed(1)} pp`,
        unit: "%",
      },
      {
        metricName: "Reorder Buffer",
        baselineValue: "0 days",
        simulatedValue: `${bufferDays} days`,
        delta: `+${bufferDays} days`,
        unit: "days",
      },
      {
        metricName: "Estimated Late Deliveries Prevented",
        baselineValue: "0",
        simulatedValue: `${lateDeliveriesAvoided} orders`,
        delta: `-${lateDeliveriesAvoided} delayed`,
        unit: "orders",
      },
      {
        metricName: "Estimated Protected Order Value",
        baselineValue: formatAmount(0, currencyCode),
        simulatedValue: formatAmount(estimatedOrderValueProtected, currencyCode, true),
        delta: `+${formatAmount(estimatedOrderValueProtected, currencyCode)}`,
        unit: "currency",
      },
    ],
    operationalSafeguard: `Incorporates a ${bufferDays}-day buffer window to insulate inventory against supplier delivery variance (modeled from ${safeDeliveries} historical shipments).`,
    financialImpact: {
      projectedSavingsOrRevenuePreserved: estimatedOrderValueProtected,
    },
  }
}

/**
 * Models simulated monthly expense category budget capping.
 * Projects annualized savings without modifying expense transaction histories.
 *
 * NOTE: Modeled savings reflect theoretical run-rate limitations and cannot guarantee realized cost cuts.
 */
export function calculateSimulatedExpenseBudgetCap(
  params: AutopilotExpenseSimulationParams,
  simulatedAt: string = new Date().toISOString(),
  currencyCode = "USD"
): AutopilotSimulationResult {
  const currentSpend = Math.max(0, Number(params.currentMonthlyRunRate) || 0)
  const cap = Math.min(currentSpend, Math.max(0, Number(params.monthlyCap) || 0))
  const monthlySavings = Math.max(0, currentSpend - cap)
  const annualSavings = Math.round(monthlySavings * 12 * 100) / 100
  const reductionPct = currentSpend > 0 ? Math.round((monthlySavings / currentSpend) * 1000) / 10 : 0

  return {
    simulatedAt,
    currencyCode,
    isSimulated: true,
    disclaimer: "Simulated Projection — No Actual Business Data Modified",
    projectedMetrics: [
      {
        metricName: "Monthly Run Rate",
        baselineValue: formatAmount(currentSpend, currencyCode),
        simulatedValue: formatAmount(cap, currencyCode),
        delta: `-${formatAmount(monthlySavings, currencyCode)} / mo`,
        unit: "currency",
      },
      {
        metricName: "Modeled Expenditure Reduction",
        baselineValue: "0.0%",
        simulatedValue: `${reductionPct.toFixed(1)}%`,
        delta: `-${reductionPct.toFixed(1)}%`,
        unit: "%",
      },
      {
        metricName: "Estimated Modeled Annual Savings",
        baselineValue: formatAmount(0, currencyCode),
        simulatedValue: formatAmount(annualSavings, currencyCode, true),
        delta: `+${formatAmount(annualSavings, currencyCode)} / yr`,
        unit: "currency",
      },
    ],
    operationalSafeguard: `Implements policy-based budget ceiling on category "${params.category}", constraining unexpected run-rate surges.`,
    financialImpact: {
      projectedSavingsOrRevenuePreserved: annualSavings,
    },
  }
}

/**
 * Models simulated pricing adjustments and elasticity.
 *
 * ELASTICITY SIGN CONVENTION:
 * Standard economics price elasticity of demand (Ed) is negative: Ed = (%ΔQ) / (%ΔP).
 * A negative elasticity (e.g. -0.5) implies that a price increase reduces unit demand.
 * If user passes an absolute positive elasticity (e.g. 0.5), it is automatically treated as -0.5
 * unless explicitly zero. Projected units are strictly clamped to >= 0.
 */
export function calculateSimulatedPricingAdjustment(
  params: AutopilotPricingSimulationParams,
  baselineMonthlyUnits: number,
  simulatedAt: string = new Date().toISOString(),
  currencyCode = "USD"
): AutopilotSimulationResult {
  const safeUnits = Math.max(0, Math.round(baselineMonthlyUnits || 0))
  const currentPrice = Math.max(0.01, Number(params.currentPrice) || 0.01)
  const proposedPrice = Math.max(0.01, Number(params.proposedPrice) || currentPrice)

  // Derive percent price change if not directly aligned
  const priceChangeFraction = currentPrice > 0 ? (proposedPrice - currentPrice) / currentPrice : 0
  const priceChangePct = Math.round(priceChangeFraction * 1000) / 10

  // Enforce negative elasticity convention for standard downward-sloping demand
  const rawElasticity = Number(params.estimatedElasticity) || 0
  const signedElasticity = rawElasticity > 0 ? -rawElasticity : rawElasticity

  const unitChangeFraction = priceChangeFraction * signedElasticity
  const projectedUnits = Math.max(0, Math.round(safeUnits * (1 + unitChangeFraction)))

  const baselineRevenue = Math.round(safeUnits * currentPrice * 100) / 100
  const projectedRevenue = Math.round(projectedUnits * proposedPrice * 100) / 100
  const revenueVariance = Math.round((projectedRevenue - baselineRevenue) * 100) / 100

  return {
    simulatedAt,
    currencyCode,
    isSimulated: true,
    disclaimer: "Simulated Projection — No Actual Business Data Modified",
    projectedMetrics: [
      {
        metricName: "Unit Price",
        baselineValue: formatAmount(currentPrice, currencyCode),
        simulatedValue: formatAmount(proposedPrice, currencyCode),
        delta: `${priceChangePct >= 0 ? "+" : ""}${priceChangePct.toFixed(1)}%`,
        unit: "currency",
      },
      {
        metricName: "Projected Sales Volume",
        baselineValue: `${safeUnits} units`,
        simulatedValue: `${projectedUnits} units`,
        delta: `${projectedUnits - safeUnits >= 0 ? "+" : ""}${projectedUnits - safeUnits} units`,
        unit: "units",
      },
      {
        metricName: "Estimated Modeled Monthly Revenue",
        baselineValue: formatAmount(baselineRevenue, currencyCode),
        simulatedValue: formatAmount(projectedRevenue, currencyCode),
        delta: `${revenueVariance >= 0 ? "+" : ""}${formatAmount(revenueVariance, currencyCode)}`,
        unit: "currency",
      },
    ],
    operationalSafeguard: `Simulates price elasticity (${signedElasticity.toFixed(2)}) to model revenue resilience prior to commercial rollout.`,
    financialImpact: {
      projectedSavingsOrRevenuePreserved: revenueVariance > 0 ? revenueVariance * 12 : undefined,
    },
  }
}
