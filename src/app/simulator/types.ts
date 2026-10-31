/**
 * types.ts
 *
 * Domain and persistence types for Nexora Decision Simulator (Phase 3D.3).
 */

import type {
  ScenarioBaselineInput,
  ScenarioAssumptions,
  ScenarioResult,
} from "@/lib/simulator-calc"

export type BaselinePeriod = "trailing_30d"

export interface StoredBaselineSnapshot {
  period: BaselinePeriod
  windowStart: string // YYYY-MM-DD
  windowEnd: string   // YYYY-MM-DD
  snapshotCreatedAt: string // ISO 8601
  currencyCode: string
  baseline: ScenarioBaselineInput
  sourceAvailability: {
    grossSales: "available" | "unavailable"
    returns: "available" | "unavailable"
    unitsSold: "available" | "unavailable"
    operatingExpenses: "available" | "unavailable"
    products: "available" | "partial" | "unavailable"
  }
}

export interface DecisionScenarioRecord {
  id: string
  business_id: string
  name: string
  description: string | null
  baseline_period: BaselinePeriod
  baseline_snapshot: StoredBaselineSnapshot
  assumptions: ScenarioAssumptions
  model_version: string
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface DecisionScenarioWithCalculations extends DecisionScenarioRecord {
  calculation: ScenarioResult
}

export interface CreateScenarioInput {
  name: string
  description?: string | null
  assumptions?: Partial<ScenarioAssumptions> | null
  businessId?: string | null
}

export interface UpdateScenarioInput {
  id: string
  name?: string
  description?: string | null
  assumptions?: Partial<ScenarioAssumptions> | null
  businessId?: string | null
}

export interface DuplicateScenarioInput {
  sourceScenarioId: string
  name?: string
  businessId?: string | null
}

export type ScenarioActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code?: string }
