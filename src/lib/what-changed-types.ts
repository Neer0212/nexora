/**
 * Nexora — What Changed Intelligence Module Types (Phase 3F)
 *
 * Evidence-first, deterministic change detection types across:
 * Revenue, Inventory, Suppliers, Expenses, and Customers.
 */

export type ChangeDomain = "revenue" | "inventory" | "supplier" | "expense" | "customer"

export type ChangeDirection =
  | "increased"
  | "decreased"
  | "unchanged"
  | "new"
  | "resolved"
  | "unavailable"

export type ChangeSignificance = "high" | "medium" | "low"

export type ChangeEntityType = "product" | "supplier" | "customer" | "category"

export type EvidenceClassification =
  | "direct_observation"
  | "deterministic_calculation"
  | "contextual_association"

export interface ChangeEvidenceItem {
  id: string
  label: string
  detail: string
  classification: EvidenceClassification
  sourceTable?: string
  sourceDataset?: string
  recordCount?: number
  value?: number | string | null
}

export interface ComparisonDateWindow {
  start: string // YYYY-MM-DD
  end: string   // YYYY-MM-DD
  days: number
}

export interface ChangeRecord {
  id: string
  businessId: string
  domain: ChangeDomain
  metricId: string
  entityType?: ChangeEntityType | null
  entityId?: string | null
  entityName?: string | null
  title: string
  summary: string
  previousValue: number | null
  currentValue: number | null
  absoluteDelta: number | null
  percentageDelta: number | null
  direction: ChangeDirection
  significance: ChangeSignificance
  currentWindow: ComparisonDateWindow
  previousWindow: ComparisonDateWindow
  sourceProvenance: string
  evidence: ChangeEvidenceItem[]
  generatedAt: string
  destinationRoute?: string | null
  destinationLabel?: string | null
  relatedChangeIds?: string[]
  notes?: string
}

export interface WhatChangedOverview {
  totalChanges: number
  highSignificanceCount: number
  increasesCount: number
  decreasesCount: number
  unchangedCount: number
  unavailableCount: number
  currentWindow: ComparisonDateWindow
  previousWindow: ComparisonDateWindow
  generatedAt: string
  hasSufficientData: boolean
}

export interface WhatChangedFilterState {
  domain?: ChangeDomain | "all"
  direction?: ChangeDirection | "all"
  significance?: ChangeSignificance | "all"
  searchQuery?: string
}

export interface RelatedChangeAssociation {
  sourceChangeId: string
  targetChangeId: string
  domainPair: string
  observationStatement: string
  safetyDisclaimer: string
}
