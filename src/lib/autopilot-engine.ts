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
import { validateSimulationParameters } from "./autopilot-simulation"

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
function deriveActionTypeAndParameters(rec: RecommendationRecord): {
  actionType: AutopilotActionType; params: AutopilotSimulationParams | null
} {
  const types: Partial<Record<RecommendationRecord["category"], AutopilotActionType>> = {
    inventory: "inventory_reorder", supplier: "supplier_terms_adjustment",
    expense: "expense_budget_cap", revenue: "pricing_adjustment", pricing: "pricing_adjustment",
    customer: "customer_outreach",
  }
  const actionType = types[rec.category] || "general_investigation"
  // Baselines, targets and elasticities require explicit operator assumptions.
  // A recommendation's potential impact is not an observed financial baseline.
  return { actionType, params: actionType === "general_investigation" || actionType === "customer_outreach"
    ? { type: actionType, parameters: { ruleId: rec.ruleId } } : null }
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
    if (["completed", "dismissed", "expired"].includes(rec.status)) continue
    if (!wsData.context.businessId || rec.businessId !== wsData.context.businessId) {
      throw new Error("Recommendation does not belong to the active workspace.")
    }
    const { actionType, params } = deriveActionTypeAndParameters(rec)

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

    actions.push({
      id: `act-${rec.id}`,
      businessId: wsData.context.businessId,
      recommendationId: rec.id,
      ruleId: rec.ruleId,
      scenarioId: matchingScenario?.id || null,
      title: rec.title,
      description: rec.recommendedAction,
      domain: rec.category === "pricing" ? "revenue" : rec.category === "marketing" ? "customer" : rec.category === "staffing" ? "operations" : rec.category,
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
      legacyEvidence: rec.legacyEvidence,
      status: "pending_approval",
      approvalStatus: "pending",
      executionStatus: "not_started",
      approvedBy: null,
      approvedAt: null,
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
  customParams?: AutopilotSimulationParams,
  currencyCode = "USD"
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

  validateSimulationParameters(effectiveParams, action.actionType)

  const simulatedAt = new Date().toISOString()
  let result: AutopilotActionRecord["simulationResult"] = null

  switch (effectiveParams.type) {
    case "inventory_reorder": {
      result = calculateSimulatedInventoryReorder(
        effectiveParams,
        effectiveParams.currentStock!,
        effectiveParams.avgDailySales!,
        simulatedAt,
        currencyCode
      )
      break
    }

    case "supplier_terms_adjustment": {
      result = calculateSimulatedSupplierAdjustment(
        effectiveParams,
        effectiveParams.totalDeliveries!,
        effectiveParams.avgOrderValue!,
        simulatedAt,
        currencyCode
      )
      break
    }

    case "expense_budget_cap": {
      result = calculateSimulatedExpenseBudgetCap(effectiveParams, simulatedAt, currencyCode)
      break
    }

    case "pricing_adjustment": {
      result = calculateSimulatedPricingAdjustment(effectiveParams, effectiveParams.baselineMonthlyUnits!, simulatedAt, currencyCode)
      break
    }

    default: {
      result = {
        simulatedAt,
        isSimulated: true,
        disclaimer: "Simulated Projection — No Actual Business Data Modified",
        projectedMetrics: [],
        operationalSafeguard: "Qualitative review only. No quantified projection is available for this action.",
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
