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
 * Projects new inventory position, days of inventory, and preserved revenue without mutating live stock.
 */
export function calculateSimulatedInventoryReorder(
  params: AutopilotInventorySimulationParams,
  currentStock: number,
  avgDailySales: number,
  simulatedAt: string = new Date().toISOString()
): AutopilotSimulationResult {
  const safeDailySales = avgDailySales > 0 ? avgDailySales : 1
  const reorderQty = Math.max(0, Math.round(params.reorderQuantity))
  const newProjectedStock = currentStock + reorderQty
  const baselineDaysOfStock = Math.round((currentStock / safeDailySales) * 10) / 10
  const projectedDaysOfStock = Math.round((newProjectedStock / safeDailySales) * 10) / 10
  const estimatedCapitalOutlay = Math.round(reorderQty * params.unitCost * 100) / 100
  const projectedRevenuePreserved = Math.round(reorderQty * params.retailPrice * 100) / 100

  const daysAdded = Math.max(0, Math.round((projectedDaysOfStock - baselineDaysOfStock) * 10) / 10)

  return {
    simulatedAt,
    isSimulated: true,
    disclaimer: "Simulated Projection — No Actual Business Data Modified",
    projectedMetrics: [
      {
        metricName: "Available Units",
        baselineValue: currentStock,
        simulatedValue: newProjectedStock,
        delta: `+${reorderQty} units`,
        unit: "units",
      },
      {
        metricName: "Days of Inventory Buffer",
        baselineValue: `${baselineDaysOfStock} days`,
        simulatedValue: `${projectedDaysOfStock} days`,
        delta: `+${daysAdded} days`,
        unit: "days",
      },
      {
        metricName: "Capital Required",
        baselineValue: "$0.00",
        simulatedValue: `$${estimatedCapitalOutlay.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
        delta: `+$${estimatedCapitalOutlay.toFixed(2)}`,
        unit: "currency",
      },
      {
        metricName: "Revenue Safeguarded",
        baselineValue: "$0.00",
        simulatedValue: `$${projectedRevenuePreserved.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
        delta: `+$${projectedRevenuePreserved.toFixed(2)}`,
        unit: "currency",
      },
    ],
    operationalSafeguard: `Safeguards ${projectedDaysOfStock} days of operational coverage, mitigating out-of-stock risk.`,
    financialImpact: {
      estimatedCapitalOutlay,
      projectedSavingsOrRevenuePreserved: projectedRevenuePreserved,
    },
  }
}

/**
 * Models simulated supplier lead time / buffer adjustment.
 * Projects improved on-time delivery resilience without modifying vendor agreements.
 */
export function calculateSimulatedSupplierAdjustment(
  params: AutopilotSupplierSimulationParams,
  totalDeliveries: number,
  avgOrderValue: number,
  simulatedAt: string = new Date().toISOString()
): AutopilotSimulationResult {
  const currentRate = Math.min(100, Math.max(0, params.currentOnTimeRate))
  const targetRate = Math.min(100, Math.max(currentRate, params.targetOnTimeRate))
  const lateDeliveriesAvoided = Math.max(
    1,
    Math.round((totalDeliveries * (targetRate - currentRate)) / 100)
  )
  const estimatedOrderValueSafeguarded = Math.round(lateDeliveriesAvoided * avgOrderValue * 100) / 100

  return {
    simulatedAt,
    isSimulated: true,
    disclaimer: "Simulated Projection — No Actual Business Data Modified",
    projectedMetrics: [
      {
        metricName: "On-Time Delivery Target",
        baselineValue: `${currentRate.toFixed(1)}%`,
        simulatedValue: `${targetRate.toFixed(1)}%`,
        delta: `+${(targetRate - currentRate).toFixed(1)}%`,
        unit: "%",
      },
      {
        metricName: "Reorder Buffer",
        baselineValue: "0 days",
        simulatedValue: `${params.reorderBufferDays} days`,
        delta: `+${params.reorderBufferDays} days`,
        unit: "days",
      },
      {
        metricName: "Late Deliveries Prevented",
        baselineValue: "0",
        simulatedValue: `${lateDeliveriesAvoided} orders`,
        delta: `-${lateDeliveriesAvoided} delayed`,
        unit: "orders",
      },
      {
        metricName: "Order Value Protected",
        baselineValue: "$0.00",
        simulatedValue: `$${estimatedOrderValueSafeguarded.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
        delta: `+$${estimatedOrderValueSafeguarded.toFixed(2)}`,
        unit: "currency",
      },
    ],
    operationalSafeguard: `Incorporates a ${params.reorderBufferDays}-day buffer window to insulate inventory against supplier delivery variance.`,
    financialImpact: {
      projectedSavingsOrRevenuePreserved: estimatedOrderValueSafeguarded,
    },
  }
}

/**
 * Models simulated monthly expense category budget capping.
 * Projects annualized savings without modifying expense transaction histories.
 */
export function calculateSimulatedExpenseBudgetCap(
  params: AutopilotExpenseSimulationParams,
  simulatedAt: string = new Date().toISOString()
): AutopilotSimulationResult {
  const currentSpend = params.currentMonthlyRunRate
  const cap = Math.min(currentSpend, params.monthlyCap)
  const monthlySavings = Math.max(0, currentSpend - cap)
  const annualSavings = Math.round(monthlySavings * 12 * 100) / 100
  const reductionPct = currentSpend > 0 ? Math.round((monthlySavings / currentSpend) * 1000) / 10 : 0

  return {
    simulatedAt,
    isSimulated: true,
    disclaimer: "Simulated Projection — No Actual Business Data Modified",
    projectedMetrics: [
      {
        metricName: "Monthly Run Rate",
        baselineValue: `$${currentSpend.toFixed(2)}`,
        simulatedValue: `$${cap.toFixed(2)}`,
        delta: `-$${monthlySavings.toFixed(2)} / mo`,
        unit: "currency",
      },
      {
        metricName: "Expenditure Reduction",
        baselineValue: "0%",
        simulatedValue: `${reductionPct.toFixed(1)}%`,
        delta: `-${reductionPct.toFixed(1)}%`,
        unit: "%",
      },
      {
        metricName: "Projected Annual Savings",
        baselineValue: "$0.00",
        simulatedValue: `$${annualSavings.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
        delta: `+$${annualSavings.toFixed(2)} / yr`,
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
 */
export function calculateSimulatedPricingAdjustment(
  params: AutopilotPricingSimulationParams,
  baselineMonthlyUnits: number,
  simulatedAt: string = new Date().toISOString()
): AutopilotSimulationResult {
  const baselineRevenue = baselineMonthlyUnits * params.currentPrice
  const priceChangeFraction = params.priceChangePct / 100
  const unitChangeFraction = priceChangeFraction * params.estimatedElasticity
  const projectedUnits = Math.max(0, Math.round(baselineMonthlyUnits * (1 + unitChangeFraction)))
  const projectedRevenue = projectedUnits * params.proposedPrice
  const revenueVariance = projectedRevenue - baselineRevenue

  return {
    simulatedAt,
    isSimulated: true,
    disclaimer: "Simulated Projection — No Actual Business Data Modified",
    projectedMetrics: [
      {
        metricName: "Unit Price",
        baselineValue: `$${params.currentPrice.toFixed(2)}`,
        simulatedValue: `$${params.proposedPrice.toFixed(2)}`,
        delta: `${params.priceChangePct >= 0 ? "+" : ""}${params.priceChangePct.toFixed(1)}%`,
        unit: "currency",
      },
      {
        metricName: "Projected Sales Volume",
        baselineValue: `${baselineMonthlyUnits} units`,
        simulatedValue: `${projectedUnits} units`,
        delta: `${projectedUnits - baselineMonthlyUnits >= 0 ? "+" : ""}${projectedUnits - baselineMonthlyUnits} units`,
        unit: "units",
      },
      {
        metricName: "Projected Monthly Revenue",
        baselineValue: `$${baselineRevenue.toFixed(2)}`,
        simulatedValue: `$${projectedRevenue.toFixed(2)}`,
        delta: `${revenueVariance >= 0 ? "+" : ""}$${revenueVariance.toFixed(2)}`,
        unit: "currency",
      },
    ],
    operationalSafeguard: `Simulates price elasticity (${params.estimatedElasticity}) to test margin resilience prior to commercial rollout.`,
    financialImpact: {
      projectedSavingsOrRevenuePreserved: revenueVariance > 0 ? revenueVariance * 12 : undefined,
    },
  }
}
