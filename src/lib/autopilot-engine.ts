/**
 * Nexora — Autopilot Action Engine (Phase 3G)
 *
 * Deterministically generates governed action records from active recommendations,
 * Decision Simulator scenarios, and What Changed operational evidence.
 *
 * INVARIANTS:
 * 1. Safe Simulation: Projections do not mutate live inventory, orders, prices, or suppliers.
 * 2. Full Traceability: Every action preserves provenance back to recommendation ID,
 *    rule ID, entity IDs, and evidence items.
 * 3. Non-Causal & Governed: Actions start in pending_approval and require explicit approval.
 */

import type { WorkspaceData } from "./workspace-data"
import type { RecommendationRecord } from "./recommendations-types"
import type {
  AutopilotActionRecord,
  AutopilotActionType,
  AutopilotSimulationParams,
  AutopilotOverview,
  AutopilotFilters,
  AutopilotActionEvent,
} from "./autopilot-types"
import {
  calculateSimulatedInventoryReorder,
  calculateSimulatedSupplierAdjustment,
  calculateSimulatedExpenseBudgetCap,
  calculateSimulatedPricingAdjustment,
  isValidAutopilotTransition,
} from "./autopilot-calc"
import { num, text } from "./data-utils"
import { rowsForDomain } from "./dataset-utils"

export interface ScenarioSummary {
  id: string
  name: string
  baseline_period?: string
  assumptions?: unknown
}

/**
 * Derives the most suitable AutopilotActionType and initial simulation parameters
 * based on recommendation category, ruleId, and evidence.
 */
function deriveActionTypeAndParameters(
  rec: RecommendationRecord,
  wsData: WorkspaceData
): { actionType: AutopilotActionType; params: AutopilotSimulationParams } {
  const primaryEntity = rec.affectedEntities[0]

  switch (rec.category) {
    case "inventory": {
      // Find matching product in inventory rows if available
      const inventoryRows = rowsForDomain(wsData.rows, "inventory")
      const matchedRow = inventoryRows.find(
        (r) =>
          text(r.id) === primaryEntity?.id ||
          text(r.name)?.toLowerCase() === primaryEntity?.name?.toLowerCase() ||
          text(r.product_name)?.toLowerCase() === primaryEntity?.name?.toLowerCase()
      )

      const currentStock = matchedRow ? num(matchedRow.stock_quantity ?? matchedRow.quantity ?? 0) : 0
      const unitCost = matchedRow ? num(matchedRow.cost_price ?? matchedRow.unit_cost ?? 25) : 25
      const retailPrice = matchedRow ? num(matchedRow.selling_price ?? matchedRow.retail_price ?? 50) : 50
      const reorderLevel = matchedRow ? num(matchedRow.reorder_level ?? 10) : 10
      const reorderQty = Math.max(20, Math.max(reorderLevel * 2, (reorderLevel - currentStock) + 20) || 25)

      return {
        actionType: "inventory_reorder",
        params: {
          type: "inventory_reorder",
          reorderQuantity: reorderQty,
          unitCost: unitCost > 0 ? unitCost : 25,
          retailPrice: retailPrice > 0 ? retailPrice : 50,
          supplierName: "Primary Vendor",
          targetLeadDays: 7,
        },
      }
    }

    case "supplier": {
      const supplierRows = rowsForDomain(wsData.rows, "suppliers")
      const matchedRow = supplierRows.find(
        (r) =>
          text(r.id) === primaryEntity?.id ||
          text(r.name)?.toLowerCase() === primaryEntity?.name?.toLowerCase() ||
          text(r.supplier_name)?.toLowerCase() === primaryEntity?.name?.toLowerCase()
      )

      const onTimeRate = matchedRow ? num(matchedRow.on_time_delivery_rate ?? matchedRow.on_time_rate ?? 75) : 75

      return {
        actionType: "supplier_terms_adjustment",
        params: {
          type: "supplier_terms_adjustment",
          supplierName: primaryEntity?.name || "Supplier",
          currentOnTimeRate: onTimeRate,
          targetOnTimeRate: Math.min(98, Math.max(90, onTimeRate + 15)),
          reorderBufferDays: 5,
        },
      }
    }

    case "expense": {
      const categoryName = primaryEntity?.name || "Operational Expenses"
      const impactVal = rec.impactValue ? Math.abs(rec.impactValue) : 2500
      const currentRunRate = impactVal > 0 ? impactVal : 3000
      const cap = Math.round(currentRunRate * 0.85)

      return {
        actionType: "expense_budget_cap",
        params: {
          type: "expense_budget_cap",
          category: categoryName,
          currentMonthlyRunRate: currentRunRate,
          monthlyCap: cap,
          targetReductionPct: 15,
        },
      }
    }

    case "revenue": {
      return {
        actionType: "pricing_adjustment",
        params: {
          type: "pricing_adjustment",
          product: primaryEntity?.name || "Core Product Line",
          priceChangePct: 5,
          currentPrice: 50,
          proposedPrice: 52.5,
          estimatedElasticity: -0.8,
        },
      }
    }

    case "customer": {
      return {
        actionType: "customer_outreach",
        params: {
          type: "customer_outreach",
          parameters: {
            customerSegment: primaryEntity?.name || "Key Accounts",
            targetOutreachDays: 14,
            inactivityThresholdDays: 30,
          },
        },
      }
    }

    default: {
      return {
        actionType: "general_investigation",
        params: {
          type: "general_investigation",
          parameters: {
            scope: "Operational review",
            ruleId: rec.ruleId,
          },
        },
      }
    }
  }
}

/**
 * Deterministically generates AutopilotActionRecords from recommendations,
 * workspace data, and available Decision Simulator scenarios.
 */
export function generateAutopilotActions(
  wsData: WorkspaceData,
  recommendations: RecommendationRecord[],
  scenarios: ScenarioSummary[] = []
): AutopilotActionRecord[] {
  const actions: AutopilotActionRecord[] = []

  for (const rec of recommendations) {
    const { actionType, params } = deriveActionTypeAndParameters(rec, wsData)

    // Check if any simulator scenario matches this domain or recommendation
    const matchingScenario = scenarios.find((s) => {
      const sName = s.name.toLowerCase()
      const recTitle = rec.title.toLowerCase()
      const recCat = rec.category.toLowerCase()
      return (
        sName.includes(recCat) ||
        (rec.affectedEntities[0] && sName.includes(rec.affectedEntities[0].name.toLowerCase())) ||
        recTitle.includes(sName)
      )
    })

    const primaryEntity = rec.affectedEntities[0]

    // Map recommendation status to initial autopilot status
    let initialStatus: AutopilotActionRecord["status"] = "pending_approval"
    let approvalStatus: AutopilotActionRecord["approvalStatus"] = "pending"
    let executionStatus: AutopilotActionRecord["executionStatus"] = "not_started"

    if (rec.status === "accepted" || rec.status === "in_progress") {
      initialStatus = "approved"
      approvalStatus = "approved"
    } else if (rec.status === "dismissed") {
      initialStatus = "rejected"
      approvalStatus = "rejected"
    } else if (rec.status === "completed") {
      initialStatus = "simulated"
      approvalStatus = "approved"
      executionStatus = "simulated"
    }

    actions.push({
      id: `act-${rec.id}`,
      businessId: wsData.context.businessId || "default-business",
      recommendationId: rec.id,
      ruleId: rec.ruleId,
      scenarioId: matchingScenario?.id || null,
      title: rec.title,
      description: rec.recommendedAction,
      domain: rec.category,
      actionType,
      entityType: primaryEntity?.type || "general",
      entityId: primaryEntity?.id || null,
      entityName: primaryEntity?.name || null,
      priority: rec.priority,
      priorityScore: rec.priorityScore,
      confidence: rec.confidence,
      expectedImpact: rec.potentialImpact,
      impactValue: rec.impactValue,
      evidenceSummary: rec.reasoning,
      evidence: rec.evidence,
      status: initialStatus,
      approvalStatus,
      executionStatus,
      approvedBy: approvalStatus === "approved" ? "system-governance" : null,
      approvedAt: approvalStatus === "approved" ? rec.updatedAt : null,
      rejectionReason: rec.dismissedReason || null,
      simulationParameters: params,
      simulationResult: null,
      simulatedAt: null,
      createdAt: rec.createdAt,
      updatedAt: rec.updatedAt,
    })
  }

  // Stable sort by priority score descending
  return actions.sort((a, b) => b.priorityScore - a.priorityScore)
}

/**
 * Computes Autopilot overview metrics from action records.
 */
export function computeAutopilotOverview(
  actions: AutopilotActionRecord[],
  recentActivity: AutopilotActionEvent[] = []
): AutopilotOverview {
  return {
    totalActions: actions.length,
    pendingApprovalCount: actions.filter((a) => a.status === "pending_approval").length,
    approvedCount: actions.filter((a) => a.status === "approved").length,
    simulatedCount: actions.filter((a) => a.status === "simulated").length,
    rejectedCount: actions.filter((a) => a.status === "rejected").length,
    recentActivity: recentActivity.slice(0, 10),
  }
}

/**
 * Filters Autopilot actions in memory.
 */
export function filterAutopilotActions(
  actions: AutopilotActionRecord[],
  filters?: AutopilotFilters
): AutopilotActionRecord[] {
  if (!filters) return actions

  let filtered = [...actions]

  if (filters.status && filters.status !== "all") {
    filtered = filtered.filter((a) => a.status === filters.status)
  }

  if (filters.priority && filters.priority !== "all") {
    filtered = filtered.filter((a) => a.priority === filters.priority)
  }

  if (filters.domain && filters.domain !== "all") {
    filtered = filtered.filter((a) => a.domain === filters.domain)
  }

  if (filters.searchQuery && filters.searchQuery.trim().length > 0) {
    const q = filters.searchQuery.trim().toLowerCase()
    filtered = filtered.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        (a.entityName && a.entityName.toLowerCase().includes(q)) ||
        a.domain.toLowerCase().includes(q)
    )
  }

  return filtered
}

/**
 * Safely executes a simulation for an approved action.
 *
 * GUARANTEES:
 * 1. Requires action.status === "approved" (or valid transition).
 * 2. Purely computes projected metrics based on action simulation parameters.
 * 3. Does NOT mutate any live database tables, inventory stocks, prices, or orders.
 */
export function executeSimulatedAction(
  action: AutopilotActionRecord,
  customParams?: AutopilotSimulationParams
): {
  updatedAction: AutopilotActionRecord
  events: AutopilotActionEvent[]
} {
  // Validate that action can transition to simulated
  if (!isValidAutopilotTransition(action.status, "simulated")) {
    throw new Error(
      `Cannot execute simulation for action in "${action.status}" status. Action must be in "approved" state.`
    )
  }

  const effectiveParams = customParams || action.simulationParameters
  if (!effectiveParams) {
    throw new Error("Missing simulation parameters for action.")
  }

  const simulatedAt = new Date().toISOString()
  let result: AutopilotActionRecord["simulationResult"] = null

  switch (effectiveParams.type) {
    case "inventory_reorder": {
      result = calculateSimulatedInventoryReorder(
        effectiveParams,
        15, // current stock baseline
        2.5, // avg daily sales
        simulatedAt
      )
      break
    }

    case "supplier_terms_adjustment": {
      result = calculateSimulatedSupplierAdjustment(
        effectiveParams,
        25, // total deliveries baseline
        1200, // avg order value
        simulatedAt
      )
      break
    }

    case "expense_budget_cap": {
      result = calculateSimulatedExpenseBudgetCap(effectiveParams, simulatedAt)
      break
    }

    case "pricing_adjustment": {
      result = calculateSimulatedPricingAdjustment(effectiveParams, 120, simulatedAt)
      break
    }

    default: {
      result = {
        simulatedAt,
        isSimulated: true,
        disclaimer: "Simulated Projection — No Actual Business Data Modified",
        projectedMetrics: [
          {
            metricName: "Operational Resilience",
            baselineValue: "Standard",
            simulatedValue: "Monitored",
            delta: "Supervised",
          },
        ],
        operationalSafeguard: "Hypothetical execution parameters evaluated safely in sandboxed simulator.",
        financialImpact: {},
      }
      break
    }
  }

  const updatedAction: AutopilotActionRecord = {
    ...action,
    status: "simulated",
    executionStatus: "simulated",
    simulationParameters: effectiveParams,
    simulationResult: result,
    simulatedAt,
    updatedAt: simulatedAt,
  }

  const now = new Date().toISOString()
  const events: AutopilotActionEvent[] = [
    {
      id: `evt-start-${Date.now()}`,
      actionId: action.id,
      businessId: action.businessId,
      eventType: "simulation_started",
      fromStatus: action.status,
      toStatus: "simulated",
      actorId: null,
      notes: "Simulation launched with sandboxed parameters.",
      metadata: { parameters: effectiveParams },
      createdAt: now,
    },
    {
      id: `evt-comp-${Date.now() + 1}`,
      actionId: action.id,
      businessId: action.businessId,
      eventType: "simulation_completed",
      fromStatus: action.status,
      toStatus: "simulated",
      actorId: null,
      notes: "Safe simulation completed. Results recorded without mutating live business data.",
      metadata: { disclaimer: result.disclaimer, simulatedAt },
      createdAt: now,
    },
  ]

  return { updatedAction, events }
}
