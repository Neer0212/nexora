/**
 * Nexora — Recommendations Module Types (Phase 3E)
 *
 * Domain contracts, rule definitions, evidence contracts, and lifecycle types
 * for the deterministic, evidence-driven Nexora recommendation engine.
 */

export type RecommendationCategory =
  | "revenue"
  | "inventory"
  | "supplier"
  | "expense"
  | "operations"
  | "customer"
  | "pricing"
  | "marketing"
  | "staffing"

export type RecommendationPriority =
  | "critical"
  | "high"
  | "medium"
  | "low"

export type RecommendationEffort =
  | "low"
  | "medium"
  | "high"

export type RecommendationStatus =
  | "new"
  | "reviewed"
  | "pending"
  | "accepted"
  | "in_progress"
  | "completed"
  | "dismissed"
  | "expired"

export type EvidenceSourceType =
  | "operational_record"
  | "historical_aggregate"
  | "calculated_metric"
  | "derived_finding"
  | "system_default"

export type EvidenceAvailability =
  | "available"
  | "partial"
  | "stale"
  | "unavailable"

export interface RecommendationEvidenceItem {
  id: string
  source: string // Table or module, e.g. "orders", "inventory", "suppliers", "expenses"
  type: EvidenceSourceType
  label: string
  value: string | number
  timeWindow?: string
  availability: EvidenceAvailability
  detail: string
}

export interface AffectedEntity {
  id: string
  name: string
  type: "product" | "supplier" | "customer" | "expense_category" | "general"
  detail?: string
}

export interface RecommendationRecord {
  id: string
  businessId: string
  ruleId: string
  ruleVersion: string
  dedupeKey: string
  title: string
  shortDescription: string
  category: RecommendationCategory
  recommendedAction: string
  reasoning: string
  priority: RecommendationPriority
  priorityScore: number // 0 - 100
  confidence: number | null // 0 - 100, or null if uncalculated/unknown
  potentialImpact: string
  impactValue: number | null
  estimatedEffort: RecommendationEffort
  affectedEntities: AffectedEntity[]
  evidence: RecommendationEvidenceItem[]
  legacyEvidence?: Record<string, unknown> | null
  status: RecommendationStatus
  dismissedReason?: string | null
  completedNotes?: string | null
  createdAt: string
  updatedAt: string
  lastEvaluatedAt: string
  expiresAt?: string | null
}

export interface RecommendationLifecycleEvent {
  id: string
  recommendationId: string
  businessId: string
  fromStatus: RecommendationStatus | null
  toStatus: RecommendationStatus
  actorId: string | null
  notes?: string | null
  createdAt: string
}

export interface RecommendationFilters {
  status?: RecommendationStatus | "all" | "active"
  category?: RecommendationCategory | "all"
  priority?: RecommendationPriority | "all"
  search?: string
}

export interface RecommendationOverviewMetrics {
  totalActive: number
  criticalCount: number
  highCount: number
  inProgressCount: number
  acceptedCount: number
  completedCount: number
  needsReviewCount: number
}

// ---------------------------------------------------------------------------
// Engine Input Contracts
// ---------------------------------------------------------------------------

export interface OperationalProductSnapshot {
  id: string
  name: string
  sku?: string | null
  category?: string | null
  currentStock: number | null
  reorderLevel?: number | null
  unitCost: number | null
  sellingPrice?: number | null
  unitsSold30d?: number | null
  revenue30d?: number | null
}

export interface OperationalSupplierSnapshot {
  id: string
  name: string
  reliability: number | null // 0 - 100
  leadTime: number | null // days
  totalSpend?: number | null
  procurementSharePercent?: number | null
  lateDeliveryCount?: number
  status?: string | null
}

export interface OperationalExpenseSnapshot {
  category: string
  currentAmount: number
  previousAmount?: number | null
  changePercent?: number | null
}

export interface OperationalCustomerSnapshot {
  id: string
  name: string
  totalOrders: number
  totalSpend: number
  percentOfRevenue?: number
}

export interface RecommendationEvaluationContext {
  businessId: string
  businessName: string
  currencyCode: string
  evaluationDate: string // YYYY-MM-DD
  observationWindowStart: string // YYYY-MM-DD
  observationWindowEnd: string // YYYY-MM-DD

  // Period sales & revenue aggregates
  currentRevenue: number | null
  previousRevenue: number | null
  revenueChangePercent: number | null
  currentOrdersCount: number | null
  previousOrdersCount: number | null
  averageOrderValue: number | null
  returnsAmount: number | null

  // Operational entity collections
  products: readonly OperationalProductSnapshot[]
  suppliers: readonly OperationalSupplierSnapshot[]
  expenses: readonly OperationalExpenseSnapshot[]
  customers: readonly OperationalCustomerSnapshot[]
}
