/**
 * Nexora — Autopilot & Action Governance Types (Phase 3G)
 *
 * Types for the action governance, simulated execution, and audit trail engine.
 * Connects Recommendations, Decision Simulator, Autopsy, and What Changed
 * into a coherent, governed decision-to-action workflow.
 */

import type { RecommendationEvidenceItem } from "./recommendations-types"

export type AutopilotActionDomain =
  | "revenue"
  | "inventory"
  | "supplier"
  | "expense"
  | "operations"
  | "customer"

export type AutopilotActionPriority = "critical" | "high" | "medium" | "low"

export type AutopilotApprovalStatus = "pending" | "approved" | "rejected" | "cancelled"

export type AutopilotExecutionStatus = "not_started" | "simulated" | "failed"

export type AutopilotActionStatus =
  | "pending_approval"
  | "approved"
  | "simulated"
  | "rejected"
  | "cancelled"

export type AutopilotActionType =
  | "inventory_reorder"
  | "supplier_terms_adjustment"
  | "expense_budget_cap"
  | "pricing_adjustment"
  | "customer_outreach"
  | "general_investigation"

export interface AutopilotInventorySimulationParams {
  type: "inventory_reorder"
  reorderQuantity: number
  unitCost: number
  retailPrice: number
  currentStock?: number
  avgDailySales?: number
  supplierName?: string
  targetLeadDays?: number
}

export interface AutopilotSupplierSimulationParams {
  type: "supplier_terms_adjustment"
  supplierName: string
  targetOnTimeRate: number
  reorderBufferDays: number
  currentOnTimeRate: number
  totalDeliveries?: number
  avgOrderValue?: number
}

export interface AutopilotExpenseSimulationParams {
  type: "expense_budget_cap"
  category: string
  currentMonthlyRunRate: number
  monthlyCap: number
  targetReductionPct: number
}

export interface AutopilotPricingSimulationParams {
  type: "pricing_adjustment"
  product: string
  priceChangePct: number
  currentPrice: number
  proposedPrice: number
  estimatedElasticity: number
  baselineMonthlyUnits?: number
}

export interface AutopilotGeneralSimulationParams {
  type: "general_investigation" | "customer_outreach"
  parameters: Record<string, string | number | boolean>
}

export type AutopilotSimulationParams =
  | AutopilotInventorySimulationParams
  | AutopilotSupplierSimulationParams
  | AutopilotExpenseSimulationParams
  | AutopilotPricingSimulationParams
  | AutopilotGeneralSimulationParams

export interface SimulatedMetricVariance {
  metricName: string
  baselineValue: number | string
  simulatedValue: number | string
  delta: string
  unit?: string
}

export interface AutopilotSimulationResult {
  currencyCode?: string
  simulatedAt: string
  isSimulated: true
  disclaimer: "Simulated Projection — No Actual Business Data Modified"
  projectedMetrics: SimulatedMetricVariance[]
  operationalSafeguard: string
  financialImpact: {
    estimatedCapitalOutlay?: number
    projectedSavingsOrRevenuePreserved?: number
    paybackDays?: number
  }
}

export type AutopilotActionEventType =
  | "action_proposed"
  | "approval_granted"
  | "action_rejected"
  | "simulation_started"
  | "simulation_completed"
  | "action_cancelled"
  | "action_reopened"

export interface AutopilotActionEvent {
  id: string
  actionId: string
  businessId: string
  eventType: AutopilotActionEventType
  fromStatus: AutopilotActionStatus | null
  toStatus: AutopilotActionStatus
  actorId: string | null
  actorEmail?: string | null
  notes?: string | null
  metadata?: Record<string, unknown> | null
  createdAt: string
}

export interface AutopilotActionRecord {
  id: string
  businessId: string
  recommendationId?: string | null
  ruleId?: string | null
  scenarioId?: string | null
  title: string
  description: string
  domain: AutopilotActionDomain
  actionType: AutopilotActionType
  entityType: "product" | "supplier" | "customer" | "expense_category" | "general"
  entityId?: string | null
  entityName?: string | null
  priority: AutopilotActionPriority
  priorityScore: number
  confidence: number | null
  expectedImpact: string
  impactValue: number | null
  evidenceSummary: string
  evidence: RecommendationEvidenceItem[]
  legacyEvidence?: Record<string, unknown> | null
  status: AutopilotActionStatus
  approvalStatus: AutopilotApprovalStatus
  executionStatus: AutopilotExecutionStatus
  approvedBy?: string | null
  approvedAt?: string | null
  rejectionReason?: string | null
  simulationParameters?: AutopilotSimulationParams | null
  simulationResult?: AutopilotSimulationResult | null
  simulatedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface AutopilotOverview {
  totalActions: number
  pendingApprovalCount: number
  approvedCount: number
  simulatedCount: number
  rejectedCount: number
  recentActivity: AutopilotActionEvent[]
}

export interface AutopilotFilters {
  status?: string
  priority?: string
  domain?: string
  searchQuery?: string
}
