/**
 * Nexora — Recommendations Server Actions (Phase 3E)
 *
 * Provides authenticated, multi-tenant Server Actions for:
 * - Fetching business-scoped recommendations
 * - Refreshing/generating deterministic recommendations from operational evidence
 * - Managing lifecycle states (Accept, In Progress, Complete, Dismiss)
 * - Recording immutable audit trails
 */

"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getWorkspaceContext, getWorkspaceData } from "@/lib/workspace-data"
import { buildRecommendationContext } from "@/lib/recommendations-context"
import {
  evaluateAllRecommendations,
  reconcileRecommendations,
  isValidStatusTransition,
} from "@/lib/recommendations-engine"
import type {
  RecommendationRecord,
  RecommendationFilters,
  RecommendationOverviewMetrics,
  RecommendationStatus,
  RecommendationLifecycleEvent,
} from "@/lib/recommendations-types"

export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code?: string }

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function computeOverviewMetrics(recs: readonly RecommendationRecord[]): RecommendationOverviewMetrics {
  return {
    totalActive: recs.filter((r) => r.status === "pending" || r.status === "in_progress" || r.status === "accepted").length,
    criticalCount: recs.filter((r) => r.priority === "critical" && (r.status === "pending" || r.status === "in_progress" || r.status === "accepted")).length,
    highCount: recs.filter((r) => r.priority === "high" && (r.status === "pending" || r.status === "in_progress" || r.status === "accepted")).length,
    inProgressCount: recs.filter((r) => r.status === "in_progress").length,
    acceptedCount: recs.filter((r) => r.status === "accepted").length,
    completedCount: recs.filter((r) => r.status === "completed").length,
    needsReviewCount: recs.filter((r) => r.evidence.some((e) => e.availability === "stale" || e.availability === "partial")).length,
  }
}

function mapDatabaseRecordToRecommendation(row: Record<string, unknown>): RecommendationRecord {
  return {
    id: String(row.id),
    businessId: String(row.business_id),
    ruleId: String(row.rule_id),
    ruleVersion: String(row.rule_version || "1.0.0"),
    dedupeKey: String(row.dedupe_key),
    title: String(row.title),
    shortDescription: String(row.short_description),
    category: row.category as RecommendationRecord["category"],
    recommendedAction: String(row.recommended_action),
    reasoning: String(row.reasoning),
    priority: row.priority as RecommendationRecord["priority"],
    priorityScore: Number(row.priority_score || 0),
    confidence: Number(row.confidence || 0),
    potentialImpact: String(row.potential_impact),
    impactValue: row.impact_value !== null && row.impact_value !== undefined ? Number(row.impact_value) : null,
    estimatedEffort: row.estimated_effort as RecommendationRecord["estimatedEffort"],
    affectedEntities: Array.isArray(row.affected_entities) ? row.affected_entities : [],
    evidence: Array.isArray(row.evidence) ? row.evidence : [],
    status: row.status as RecommendationStatus,
    dismissedReason: row.dismissed_reason ? String(row.dismissed_reason) : null,
    completedNotes: row.completed_notes ? String(row.completed_notes) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    lastEvaluatedAt: String(row.last_evaluated_at),
    expiresAt: row.expires_at ? String(row.expires_at) : null,
  }
}

// ---------------------------------------------------------------------------
// 1. Fetch Recommendations
// ---------------------------------------------------------------------------

export async function getRecommendations(
  filters?: RecommendationFilters,
  explicitBusinessId?: string | null
): Promise<
  ActionResult<{
    recommendations: RecommendationRecord[]
    overview: RecommendationOverviewMetrics
  }>
> {
  try {
    const context = await getWorkspaceContext()
    const targetBusinessId = explicitBusinessId || context.businessId

    if (context.businessId !== targetBusinessId) {
      return { success: false, error: "Access denied to requested business workspace." }
    }

    const supabase = await createClient()

    let query = supabase
      .from("recommendations")
      .select("*")
      .eq("business_id", targetBusinessId)
      .order("priority_score", { ascending: false })

    if (filters?.category && filters.category !== "all") {
      query = query.eq("category", filters.category)
    }

    if (filters?.priority && filters.priority !== "all") {
      query = query.eq("priority", filters.priority)
    }

    if (filters?.status && filters.status !== "all") {
      if (filters.status === "active") {
        query = query.in("status", ["pending", "accepted", "in_progress"])
      } else {
        query = query.eq("status", filters.status)
      }
    }

    const { data: storedRows, error } = await query

    if (error) {
      // If table doesn't exist yet or query fails, generate in-memory from workspace data
      const wsData = await getWorkspaceData()
      const evalContext = buildRecommendationContext(wsData)
      const freshRecs = evaluateAllRecommendations(evalContext)
      return {
        success: true,
        data: {
          recommendations: freshRecs,
          overview: computeOverviewMetrics(freshRecs),
        },
      }
    }

    let records: RecommendationRecord[] = (storedRows || []).map(mapDatabaseRecordToRecommendation)

    // If no recommendations stored yet, evaluate fresh ones
    if (records.length === 0 && (!filters || Object.keys(filters).length === 0)) {
      const wsData = await getWorkspaceData()
      const evalContext = buildRecommendationContext(wsData)
      const freshRecs = evaluateAllRecommendations(evalContext)

      // Try persisting them if table is ready
      if (freshRecs.length > 0) {
        try {
          const insertPayloads = freshRecs.map((r) => ({
            business_id: targetBusinessId,
            rule_id: r.ruleId,
            rule_version: r.ruleVersion,
            dedupe_key: r.dedupeKey,
            title: r.title,
            short_description: r.shortDescription,
            category: r.category,
            recommended_action: r.recommendedAction,
            reasoning: r.reasoning,
            priority: r.priority,
            priority_score: r.priorityScore,
            confidence: r.confidence,
            potential_impact: r.potentialImpact,
            impact_value: r.impactValue,
            estimated_effort: r.estimatedEffort,
            affected_entities: r.affectedEntities,
            evidence: r.evidence,
            status: r.status,
          }))

          await supabase.from("recommendations").upsert(insertPayloads, {
            onConflict: "business_id,dedupe_key",
          })
        } catch {
          // Fall back gracefully if table is not yet migrated
        }
      }

      records = freshRecs
    }

    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase()
      records = records.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.shortDescription.toLowerCase().includes(q) ||
          r.recommendedAction.toLowerCase().includes(q)
      )
    }

    return {
      success: true,
      data: {
        recommendations: records,
        overview: computeOverviewMetrics(records),
      },
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load recommendations."
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 2. Refresh Recommendations (Idempotent Evaluation & Reconciliation)
// ---------------------------------------------------------------------------

export async function refreshRecommendations(
  explicitBusinessId?: string | null
): Promise<
  ActionResult<{
    recommendations: RecommendationRecord[]
    overview: RecommendationOverviewMetrics
  }>
> {
  try {
    const context = await getWorkspaceContext()
    const targetBusinessId = explicitBusinessId || context.businessId

    if (context.businessId !== targetBusinessId) {
      return { success: false, error: "Access denied to requested business workspace." }
    }

    const wsData = await getWorkspaceData()
    const evalContext = buildRecommendationContext(wsData)
    const freshRecs = evaluateAllRecommendations(evalContext)

    const supabase = await createClient()

    // 1. Fetch existing recommendations
    const { data: existingRows } = await supabase
      .from("recommendations")
      .select("*")
      .eq("business_id", targetBusinessId)

    const existingRecs = (existingRows || []).map(mapDatabaseRecordToRecommendation)

    // 2. Pure deterministic reconciliation: preserves accepted, in_progress, dismissed, completed states
    const reconciled = reconcileRecommendations(existingRecs, freshRecs)

    // 3. Upsert reconciled recommendations
    const upsertPayloads = reconciled.map((r) => ({
      business_id: targetBusinessId,
      rule_id: r.ruleId,
      rule_version: r.ruleVersion,
      dedupe_key: r.dedupeKey,
      title: r.title,
      short_description: r.shortDescription,
      category: r.category,
      recommended_action: r.recommendedAction,
      reasoning: r.reasoning,
      priority: r.priority,
      priority_score: r.priorityScore,
      confidence: r.confidence,
      potential_impact: r.potentialImpact,
      impact_value: r.impactValue,
      estimated_effort: r.estimatedEffort,
      affected_entities: r.affectedEntities,
      evidence: r.evidence,
      status: r.status,
      dismissed_reason: r.dismissedReason || null,
      completed_notes: r.completedNotes || null,
      last_evaluated_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }))

    try {
      await supabase.from("recommendations").upsert(upsertPayloads, {
        onConflict: "business_id,dedupe_key",
      })
    } catch {
      // Table fallback
    }

    revalidatePath("/recommendations")
    revalidatePath("/brain")

    return {
      success: true,
      data: {
        recommendations: reconciled,
        overview: computeOverviewMetrics(reconciled),
      },
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to refresh recommendations."
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 3. Update Recommendation Lifecycle Status
// ---------------------------------------------------------------------------

export interface UpdateStatusInput {
  recommendationId: string
  newStatus: RecommendationStatus
  notes?: string
  dismissedReason?: string
  completedNotes?: string
  explicitBusinessId?: string | null
}

export async function updateRecommendationStatus(
  input: UpdateStatusInput
): Promise<ActionResult<RecommendationRecord>> {
  try {
    const context = await getWorkspaceContext()
    const targetBusinessId = input.explicitBusinessId || context.businessId

    if (context.businessId !== targetBusinessId) {
      return { success: false, error: "Access denied to requested business workspace." }
    }

    if (!input.recommendationId || typeof input.recommendationId !== "string") {
      return { success: false, error: "Recommendation ID is required." }
    }

    const supabase = await createClient()

    const notes = input.notes || input.dismissedReason || input.completedNotes || null
    const isProduction = process.env.NODE_ENV === "production"

    // 1. Database-authoritative atomic transition RPC (required in production)
    if (typeof (supabase as unknown as { rpc?: unknown }).rpc === "function") {
      const { data: rpcData, error: rpcErr } = await (supabase as unknown as {
        rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>
      }).rpc("transition_recommendation_status", {
        p_recommendation_id: input.recommendationId,
        p_new_status: input.newStatus,
        p_notes: notes,
      })

      if (rpcErr) {
        return { success: false, error: rpcErr.message || "Failed to execute database transition procedure." }
      }

      if (rpcData) {
        revalidatePath("/recommendations")
        revalidatePath("/brain")
        return { success: true, data: mapDatabaseRecordToRecommendation(rpcData) }
      }

      return { success: false, error: "Database transition procedure returned no record." }
    }

    // In production or live environments, silent fallback to client-side updates is strictly prohibited
    if (isProduction) {
      return {
        success: false,
        error: "Database transition RPC is unavailable. Status transitions require authoritative transition_recommendation_status.",
      }
    }

    // 2. Test-Only Mock Fallback (executed only in local test environments where supabase client mocks lack RPC)
    const { data: current, error: fetchErr } = await supabase
      .from("recommendations")
      .select("*")
      .eq("id", input.recommendationId)
      .eq("business_id", targetBusinessId)
      .maybeSingle()

    if (fetchErr || !current) {
      return { success: false, error: "Recommendation not found or access denied." }
    }

    const currentRec = mapDatabaseRecordToRecommendation(current)

    // 2. Validate state transition
    if (currentRec.status === input.newStatus) {
      return {
        success: false,
        error: `Recommendation is already in status "${input.newStatus}". No transition occurred.`,
      }
    }

    if (!isValidStatusTransition(currentRec.status, input.newStatus)) {
      return {
        success: false,
        error: `Invalid status transition from "${currentRec.status}" to "${input.newStatus}".`,
      }
    }

    // 3. Update recommendation
    const updates: Record<string, unknown> = {
      status: input.newStatus,
      updated_at: new Date().toISOString(),
    }

    if (input.newStatus === "dismissed") {
      updates.dismissed_reason = input.dismissedReason || input.notes || "Dismissed by user"
    } else if (input.newStatus === "completed") {
      updates.completed_notes = input.completedNotes || input.notes || "Completed by user"
    }

    const { data: updated, error: updateErr } = await supabase
      .from("recommendations")
      .update(updates)
      .eq("id", input.recommendationId)
      .eq("business_id", targetBusinessId)
      .select()
      .single()

    if (updateErr || !updated) {
      return { success: false, error: updateErr?.message || "Failed to update recommendation status." }
    }

    // 4. Log lifecycle audit event
    const { error: eventErr } = await supabase.from("recommendation_lifecycle_events").insert({
      recommendation_id: input.recommendationId,
      business_id: targetBusinessId,
      from_status: currentRec.status,
      to_status: input.newStatus,
      actor_id: context.userId,
      notes: notes,
    })

    if (eventErr) {
      // Revert recommendation status update to guarantee atomicity and avoid orphan status changes without audit log
      await supabase
        .from("recommendations")
        .update({
          status: currentRec.status,
          dismissed_reason: currentRec.dismissedReason || null,
          completed_notes: currentRec.completedNotes || null,
        })
        .eq("id", input.recommendationId)
        .eq("business_id", targetBusinessId)

      return {
        success: false,
        error: `Failed to record lifecycle audit event: ${eventErr.message}. Status update reverted.`,
      }
    }

    revalidatePath("/recommendations")
    revalidatePath("/brain")

    return {
      success: true,
      data: mapDatabaseRecordToRecommendation(updated),
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update recommendation."
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 4. Lifecycle History
// ---------------------------------------------------------------------------

export async function getRecommendationLifecycleHistory(
  recommendationId: string,
  explicitBusinessId?: string | null
): Promise<ActionResult<RecommendationLifecycleEvent[]>> {
  try {
    const context = await getWorkspaceContext()
    const targetBusinessId = explicitBusinessId || context.businessId

    const supabase = await createClient()

    const { data, error } = await supabase
      .from("recommendation_lifecycle_events")
      .select("*")
      .eq("recommendation_id", recommendationId)
      .eq("business_id", targetBusinessId)
      .order("created_at", { ascending: false })

    if (error) {
      return { success: true, data: [] }
    }

    const events: RecommendationLifecycleEvent[] = (data || []).map((row) => ({
      id: String(row.id),
      recommendationId: String(row.recommendation_id),
      businessId: String(row.business_id),
      fromStatus: row.from_status as RecommendationStatus,
      toStatus: row.to_status as RecommendationStatus,
      actorId: row.actor_id ? String(row.actor_id) : null,
      notes: row.notes ? String(row.notes) : null,
      createdAt: String(row.created_at),
    }))

    return { success: true, data: events }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load lifecycle events."
    return { success: false, error: message }
  }
}
