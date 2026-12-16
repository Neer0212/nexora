import type { RecommendationRecord, RecommendationOverviewMetrics } from "./recommendations-types"

export const ACTIVE_RECOMMENDATION_STATUSES = ["new", "reviewed", "pending", "accepted", "in_progress"] as const

export function computeRecommendationOverview(recs: readonly RecommendationRecord[]): RecommendationOverviewMetrics {
  const active = recs.filter((r) => ACTIVE_RECOMMENDATION_STATUSES.some((status) => status === r.status))
  return {
    totalActive: active.length,
    criticalCount: active.filter((r) => r.priority === "critical").length,
    highCount: active.filter((r) => r.priority === "high").length,
    inProgressCount: recs.filter((r) => r.status === "in_progress").length,
    acceptedCount: recs.filter((r) => r.status === "accepted").length,
    completedCount: recs.filter((r) => r.status === "completed").length,
    needsReviewCount: recs.filter((r) => r.legacyEvidence != null || r.evidence.some((e) => e.availability === "stale" || e.availability === "partial")).length,
  }
}

export function mapRecommendationRow(row: Record<string, unknown>): RecommendationRecord {
  return {
    id: String(row.id), businessId: String(row.business_id), ruleId: String(row.rule_id),
    ruleVersion: String(row.rule_version || "1.0.0"), dedupeKey: String(row.dedupe_key),
    title: String(row.title), shortDescription: String(row.short_description),
    category: row.category as RecommendationRecord["category"], recommendedAction: String(row.recommended_action),
    reasoning: String(row.reasoning), priority: row.priority as RecommendationRecord["priority"],
    priorityScore: Number(row.priority_score ?? 0),
    confidence: row.confidence == null ? null : Number(row.confidence),
    potentialImpact: String(row.potential_impact), impactValue: row.impact_value == null ? null : Number(row.impact_value),
    estimatedEffort: row.estimated_effort as RecommendationRecord["estimatedEffort"],
    affectedEntities: Array.isArray(row.affected_entities) ? row.affected_entities : [],
    evidence: Array.isArray(row.evidence) ? row.evidence : [],
    legacyEvidence: !Array.isArray(row.evidence) && row.evidence != null && typeof row.evidence === "object"
      ? row.evidence as Record<string, unknown> : null,
    status: row.status as RecommendationRecord["status"],
    dismissedReason: row.dismissed_reason == null ? null : String(row.dismissed_reason),
    completedNotes: row.completed_notes == null ? null : String(row.completed_notes),
    createdAt: String(row.created_at), updatedAt: String(row.updated_at), lastEvaluatedAt: String(row.last_evaluated_at),
    expiresAt: row.expires_at ? String(row.expires_at) : null,
  }
}

/** Generated content only. Lifecycle, tenant, identity and audit fields belong to the database. */
export function serializeRecommendationEvaluation(rec: RecommendationRecord) {
  if ([rec.priorityScore, rec.confidence, rec.impactValue].some((value) => value != null && !Number.isFinite(value))) {
    throw new Error("Recommendation contains invalid numeric data.")
  }
  return {
    rule_id: rec.ruleId, rule_version: rec.ruleVersion, dedupe_key: rec.dedupeKey,
    title: rec.title, short_description: rec.shortDescription, category: rec.category,
    recommended_action: rec.recommendedAction, reasoning: rec.reasoning, priority: rec.priority,
    priority_score: rec.priorityScore, confidence: rec.confidence, potential_impact: rec.potentialImpact,
    impact_value: rec.impactValue == null ? null : Number(rec.impactValue.toFixed(2)), estimated_effort: rec.estimatedEffort,
    affected_entities: rec.affectedEntities, evidence: rec.legacyEvidence ?? rec.evidence,
  }
}
