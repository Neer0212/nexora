"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getWorkspaceContext, getWorkspaceData } from "@/lib/workspace-data"
import { assertPermission } from "@/lib/permissions"
import { buildRecommendationContext } from "@/lib/recommendations-context"
import { evaluateAllRecommendations } from "@/lib/recommendations-engine"
import {
  ACTIVE_RECOMMENDATION_STATUSES, computeRecommendationOverview,
  mapRecommendationRow, serializeRecommendationEvaluation,
} from "@/lib/recommendations-persistence"
import type {
  RecommendationRecord, RecommendationFilters, RecommendationOverviewMetrics,
  RecommendationStatus, RecommendationLifecycleEvent,
} from "@/lib/recommendations-types"

export type ActionResult<T> = { success: true; data: T } | { success: false; error: string; code?: string }
type RecommendationData = { recommendations: RecommendationRecord[]; overview: RecommendationOverviewMetrics }

/** Reading an empty or unavailable table must never generate or write recommendations. */
export async function getRecommendations(
  filters?: RecommendationFilters, explicitBusinessId?: string | null
): Promise<ActionResult<RecommendationData>> {
  try {
    const context = await getWorkspaceContext()
    assertPermission(context.role, "read")
    const businessId = explicitBusinessId || context.businessId
    if (businessId !== context.businessId) return { success: false, error: "Access denied to requested business workspace." }
    const supabase = await createClient()
    let query = supabase.from("recommendations").select("*").eq("business_id", businessId).order("priority_score", { ascending: false })
    if (filters?.category && filters.category !== "all") query = query.eq("category", filters.category)
    if (filters?.priority && filters.priority !== "all") query = query.eq("priority", filters.priority)
    if (filters?.status && filters.status !== "all") {
      query = filters.status === "active" ? query.in("status", [...ACTIVE_RECOMMENDATION_STATUSES]) : query.eq("status", filters.status)
    }
    const { data, error } = await query
    if (error) return { success: false, error: error.message, code: error.code }
    let recommendations = (data || []).map(mapRecommendationRow)
    const search = filters?.search?.trim().toLowerCase()
    if (search) recommendations = recommendations.filter((r) =>
      [r.title, r.shortDescription, r.recommendedAction].some((value) => value.toLowerCase().includes(search)))
    return { success: true, data: { recommendations, overview: computeRecommendationOverview(recommendations) } }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to load recommendations." }
  }
}

/** Only fresh generated fields cross this boundary. The RPC locks/preserves existing user decisions. */
export async function refreshRecommendations(explicitBusinessId?: string | null): Promise<ActionResult<RecommendationData>> {
  try {
    const context = await getWorkspaceContext()
    const businessId = explicitBusinessId || context.businessId
    if (businessId !== context.businessId) return { success: false, error: "Access denied to requested business workspace." }
    assertPermission(context.role, "governance.manage")
    const workspace = await getWorkspaceData({ strict: true })
    if (workspace.context.businessId !== businessId) return { success: false, error: "Workspace changed during evaluation. Please retry." }
    const fresh = evaluateAllRecommendations(buildRecommendationContext(workspace))
    const supabase = await createClient()
    if (typeof supabase.rpc !== "function") return { success: false, error: "Database refresh RPC is unavailable." }
    const { data, error } = await supabase.rpc("refresh_recommendations", {
      p_business_id: businessId,
      p_recommendations: fresh.map(serializeRecommendationEvaluation),
    })
    if (error) return { success: false, error: error.message, code: error.code }
    if (!Array.isArray(data)) return { success: false, error: "Database refresh procedure returned no records." }
    const recommendations = data.map(mapRecommendationRow)
    if (recommendations.some((r) => r.businessId !== businessId)) return { success: false, error: "Database returned an unexpected workspace." }
    revalidatePath("/recommendations")
    revalidatePath("/brain")
    return { success: true, data: { recommendations, overview: computeRecommendationOverview(recommendations) } }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to refresh recommendations." }
  }
}

export interface UpdateStatusInput {
  recommendationId: string
  newStatus: RecommendationStatus
  notes?: string
  dismissedReason?: string
  completedNotes?: string
  explicitBusinessId?: string | null
}

export async function updateRecommendationStatus(input: UpdateStatusInput): Promise<ActionResult<RecommendationRecord>> {
  try {
    const context = await getWorkspaceContext()
    const businessId = input.explicitBusinessId || context.businessId
    if (businessId !== context.businessId) return { success: false, error: "Access denied to requested business workspace." }
    assertPermission(context.role, "governance.manage")
    if (!input.recommendationId || typeof input.recommendationId !== "string") return { success: false, error: "Recommendation ID is required." }
    const supabase = await createClient()
    if (typeof supabase.rpc !== "function") return { success: false, error: "Database transition RPC is unavailable. Status transitions require authoritative transition_recommendation_status." }
    const { data: target, error: targetError } = await supabase.from("recommendations").select("id")
      .eq("id", input.recommendationId).eq("business_id", businessId).maybeSingle()
    if (targetError) return { success: false, error: targetError.message, code: targetError.code }
    if (!target) return { success: false, error: "Recommendation not found or access denied." }
    const { data, error } = await supabase.rpc("transition_recommendation_status", {
      p_recommendation_id: input.recommendationId,
      p_new_status: input.newStatus,
      p_notes: input.notes || input.dismissedReason || input.completedNotes || null,
    })
    if (error) return { success: false, error: error.message, code: error.code }
    if (!data) return { success: false, error: "Database transition procedure returned no record." }
    const recommendation = mapRecommendationRow(data)
    if (recommendation.businessId !== businessId) return { success: false, error: "Database returned an unexpected workspace." }
    revalidatePath("/recommendations")
    revalidatePath("/brain")
    return { success: true, data: recommendation }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to update recommendation." }
  }
}

export async function getRecommendationLifecycleHistory(
  recommendationId: string, explicitBusinessId?: string | null
): Promise<ActionResult<RecommendationLifecycleEvent[]>> {
  try {
    const context = await getWorkspaceContext()
    assertPermission(context.role, "read")
    const businessId = explicitBusinessId || context.businessId
    if (businessId !== context.businessId) return { success: false, error: "Access denied to requested business workspace." }
    const supabase = await createClient()
    const { data, error } = await supabase.from("recommendation_lifecycle_events").select("*")
      .eq("recommendation_id", recommendationId).eq("business_id", businessId).order("created_at", { ascending: false })
    if (error) return { success: false, error: error.message, code: error.code }
    return { success: true, data: (data || []).map((row) => ({
      id: String(row.id), recommendationId: String(row.recommendation_id), businessId: String(row.business_id),
      fromStatus: row.from_status as RecommendationStatus, toStatus: row.to_status as RecommendationStatus,
      actorId: row.actor_id ? String(row.actor_id) : null, notes: row.notes == null ? null : String(row.notes),
      createdAt: String(row.created_at),
    })) }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to load lifecycle events." }
  }
}
