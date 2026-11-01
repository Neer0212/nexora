/**
 * Nexora — Autopilot Server Actions (Phase 3G)
 *
 * Provides authenticated, multi-tenant Server Actions for:
 * - Fetching business-scoped Autopilot actions and overview metrics
 * - Explicit approval and rejection governance workflows
 * - Sandboxed simulated execution without live business mutations
 * - Immutable action audit trail retrieval
 */

"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getWorkspaceContext, getWorkspaceData } from "@/lib/workspace-data"
import { getRecommendations } from "@/app/recommendations/actions"
import { getScenarios } from "@/app/simulator/actions"
import {
  generateAutopilotActions,
  computeAutopilotOverview,
  filterAutopilotActions,
  executeSimulatedAction,
  type ScenarioSummary,
} from "@/lib/autopilot-engine"
import { isValidAutopilotTransition } from "@/lib/autopilot-calc"
import type {
  AutopilotActionRecord,
  AutopilotOverview,
  AutopilotFilters,
  AutopilotActionEvent,
  AutopilotSimulationParams,
} from "@/lib/autopilot-types"

export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code?: string }

// ---------------------------------------------------------------------------
// Helper: Map Database Row to AutopilotActionRecord
// ---------------------------------------------------------------------------

function mapDatabaseRowToActionRecord(r: Record<string, unknown>): AutopilotActionRecord {
  return {
    id: String(r.id),
    businessId: String(r.business_id),
    recommendationId: r.recommendation_id ? String(r.recommendation_id) : null,
    scenarioId: r.scenario_id ? String(r.scenario_id) : null,
    title: String(r.title),
    description: String(r.description),
    domain: r.domain as AutopilotActionRecord["domain"],
    actionType: r.action_type as AutopilotActionRecord["actionType"],
    entityType: r.entity_type as AutopilotActionRecord["entityType"],
    entityId: r.entity_id ? String(r.entity_id) : null,
    entityName: r.entity_name ? String(r.entity_name) : null,
    priority: r.priority as AutopilotActionRecord["priority"],
    priorityScore: Number(r.priority_score || 0),
    confidence: Number(r.confidence || 0),
    expectedImpact: String(r.expected_impact),
    impactValue: r.impact_value !== null && r.impact_value !== undefined ? Number(r.impact_value) : null,
    evidenceSummary: String(r.evidence_summary),
    evidence: Array.isArray(r.evidence) ? r.evidence : [],
    status: r.status as AutopilotActionRecord["status"],
    approvalStatus: r.approval_status as AutopilotActionRecord["approvalStatus"],
    executionStatus: r.execution_status as AutopilotActionRecord["executionStatus"],
    approvedBy: r.approved_by ? String(r.approved_by) : null,
    approvedAt: r.approved_at ? String(r.approved_at) : null,
    rejectionReason: r.rejection_reason ? String(r.rejection_reason) : null,
    simulationParameters: (r.simulation_parameters as AutopilotSimulationParams) || null,
    simulationResult: (r.simulation_result as AutopilotActionRecord["simulationResult"]) || null,
    simulatedAt: r.simulated_at ? String(r.simulated_at) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }
}

// ---------------------------------------------------------------------------
// In-Memory Fallback Stores (active when DB migration 0019 is unapplied)
// ---------------------------------------------------------------------------

const fallbackActionsByBiz = new Map<string, AutopilotActionRecord[]>()
const fallbackEventsByBiz = new Map<string, AutopilotActionEvent[]>()

export async function _resetFallbackStoreForTesting(): Promise<void> {
  fallbackActionsByBiz.clear()
  fallbackEventsByBiz.clear()
}

async function ensureFallbackStore(businessId: string): Promise<{
  actions: AutopilotActionRecord[]
  events: AutopilotActionEvent[]
}> {
  let actions = fallbackActionsByBiz.get(businessId)
  let events = fallbackEventsByBiz.get(businessId)

  if (!events) {
    events = []
    fallbackEventsByBiz.set(businessId, events)
  }

  if (!actions || actions.length === 0) {
    const wsData = await getWorkspaceData()
    const recsResult = await getRecommendations()
    const recommendations = recsResult.success ? recsResult.data.recommendations : []

    let scenarios: ScenarioSummary[] = []
    try {
      const scResult = await getScenarios(businessId)
      if (scResult.success) {
        scenarios = scResult.data
      }
    } catch {
      // Gracefully continue without linked scenarios
    }

    actions = generateAutopilotActions(wsData, recommendations, scenarios)
    fallbackActionsByBiz.set(businessId, actions)

    for (const act of actions) {
      events.push({
        id: `evt-prop-${act.id}`,
        actionId: act.id,
        businessId,
        eventType: "action_proposed",
        fromStatus: null,
        toStatus: act.status,
        actorId: null,
        notes: "Proposed action derived from verified operational evidence.",
        createdAt: act.createdAt,
      })
    }
  }

  return { actions, events }
}

// ---------------------------------------------------------------------------
// 1. Fetch Autopilot Data
// ---------------------------------------------------------------------------

export async function getAutopilotData(
  filters?: AutopilotFilters,
  explicitBusinessId?: string | null
): Promise<
  ActionResult<{
    actions: AutopilotActionRecord[]
    overview: AutopilotOverview
  }>
> {
  try {
    const context = await getWorkspaceContext()
    const targetBusinessId = explicitBusinessId || context.businessId

    if (context.businessId !== targetBusinessId) {
      return { success: false, error: "Access denied to requested business workspace." }
    }

    const supabase = await createClient()

    // Attempt database query on public.autopilot_actions
    const { data: storedRows, error } = await supabase
      .from("autopilot_actions")
      .select("*")
      .eq("business_id", targetBusinessId)
      .order("priority_score", { ascending: false })

    if (error || !storedRows || storedRows.length === 0) {
      // In-memory / deterministic evaluation fallback
      const store = await ensureFallbackStore(targetBusinessId)

      const filtered = filterAutopilotActions(store.actions, filters)
      const overview = computeAutopilotOverview(store.actions, store.events)

      return {
        success: true,
        data: {
          actions: filtered,
          overview,
        },
      }
    }

    // Map database rows to AutopilotActionRecord
    const actions: AutopilotActionRecord[] = storedRows.map((r: Record<string, unknown>) =>
      mapDatabaseRowToActionRecord(r)
    )

    // Fetch recent events
    const { data: eventRows } = await supabase
      .from("autopilot_action_events")
      .select("*")
      .eq("business_id", targetBusinessId)
      .order("created_at", { ascending: false })
      .limit(20)

    const recentEvents: AutopilotActionEvent[] = (eventRows || []).map((e: Record<string, unknown>) => ({
      id: String(e.id),
      actionId: String(e.action_id),
      businessId: String(e.business_id),
      eventType: e.event_type as AutopilotActionEvent["eventType"],
      fromStatus: e.from_status as AutopilotActionEvent["fromStatus"],
      toStatus: e.to_status as AutopilotActionEvent["toStatus"],
      actorId: e.actor_id ? String(e.actor_id) : null,
      notes: e.notes ? String(e.notes) : null,
      metadata: (e.metadata as Record<string, unknown>) || null,
      createdAt: String(e.created_at),
    }))

    const filtered = filterAutopilotActions(actions, filters)
    const overview = computeAutopilotOverview(actions, recentEvents)

    return {
      success: true,
      data: {
        actions: filtered,
        overview,
      },
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load Autopilot data"
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 2. Approve Action
// ---------------------------------------------------------------------------

export async function approveAction(
  actionId: string,
  notes?: string
): Promise<ActionResult<AutopilotActionRecord>> {
  try {
    const context = await getWorkspaceContext()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const isProduction = process.env.NODE_ENV === "production"

    // 1. Database authoritative RPC call
    if (typeof (supabase as unknown as { rpc?: unknown }).rpc === "function") {
      const { data: rpcData, error: rpcError } = await (supabase as unknown as {
        rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>
      }).rpc("transition_autopilot_action_status", {
        p_action_id: actionId,
        p_new_status: "approved",
        p_notes: notes || "Approved by workspace owner",
      })

      if (rpcError) {
        return { success: false, error: rpcError.message || "Failed to execute database transition procedure." }
      }

      if (rpcData) {
        revalidatePath("/autopilot")
        return { success: true, data: mapDatabaseRowToActionRecord(rpcData) }
      }

      return { success: false, error: "Database transition procedure returned no record." }
    }

    // In production or live environments, silent fallback to client-side updates is strictly prohibited
    if (isProduction) {
      return {
        success: false,
        error: "Database transition RPC is unavailable. Status transitions require authoritative transition_autopilot_action_status.",
      }
    }

    // 2. In-memory fallback (isolated to non-production dev/test environments)
    const store = await ensureFallbackStore(context.businessId)
    const actionIndex = store.actions.findIndex((a) => a.id === actionId)
    if (actionIndex === -1) {
      return { success: false, error: "Action not found." }
    }

    const action = store.actions[actionIndex]
    if (action.status === "approved") {
      return { success: false, error: "Action is already approved." }
    }

    if (!isValidAutopilotTransition(action.status, "approved")) {
      return {
        success: false,
        error: `Cannot approve action in "${action.status}" status.`,
      }
    }

    const now = new Date().toISOString()
    const updatedAction: AutopilotActionRecord = {
      ...action,
      status: "approved",
      approvalStatus: "approved",
      approvedBy: user?.id || "authenticated-member",
      approvedAt: now,
      rejectionReason: null,
      updatedAt: now,
    }

    store.actions[actionIndex] = updatedAction

    store.events.unshift({
      id: `evt-appr-${Date.now()}`,
      actionId,
      businessId: context.businessId,
      eventType: "approval_granted",
      fromStatus: action.status,
      toStatus: "approved",
      actorId: user?.id || null,
      notes: notes || "Approved by workspace owner",
      createdAt: now,
    })

    revalidatePath("/autopilot")
    return { success: true, data: updatedAction }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to approve action"
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 3. Reject Action
// ---------------------------------------------------------------------------

export async function rejectAction(
  actionId: string,
  reason?: string
): Promise<ActionResult<AutopilotActionRecord>> {
  try {
    const context = await getWorkspaceContext()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const isProduction = process.env.NODE_ENV === "production"

    // 1. Database authoritative RPC call
    if (typeof (supabase as unknown as { rpc?: unknown }).rpc === "function") {
      const { data: rpcData, error: rpcError } = await (supabase as unknown as {
        rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>
      }).rpc("transition_autopilot_action_status", {
        p_action_id: actionId,
        p_new_status: "rejected",
        p_notes: reason || "Rejected by authorized member",
      })

      if (rpcError) {
        return { success: false, error: rpcError.message || "Failed to execute database transition procedure." }
      }

      if (rpcData) {
        revalidatePath("/autopilot")
        return { success: true, data: mapDatabaseRowToActionRecord(rpcData) }
      }

      return { success: false, error: "Database transition procedure returned no record." }
    }

    if (isProduction) {
      return {
        success: false,
        error: "Database transition RPC is unavailable. Status transitions require authoritative transition_autopilot_action_status.",
      }
    }

    // 2. In-memory fallback
    const store = await ensureFallbackStore(context.businessId)
    const actionIndex = store.actions.findIndex((a) => a.id === actionId)
    if (actionIndex === -1) {
      return { success: false, error: "Action not found." }
    }

    const action = store.actions[actionIndex]
    if (!isValidAutopilotTransition(action.status, "rejected")) {
      return {
        success: false,
        error: `Cannot reject action in "${action.status}" status.`,
      }
    }

    const now = new Date().toISOString()
    const updatedAction: AutopilotActionRecord = {
      ...action,
      status: "rejected",
      approvalStatus: "rejected",
      rejectionReason: reason || "Rejected by authorized member",
      updatedAt: now,
    }

    store.actions[actionIndex] = updatedAction

    store.events.unshift({
      id: `evt-rej-${Date.now()}`,
      actionId,
      businessId: context.businessId,
      eventType: "action_rejected",
      fromStatus: action.status,
      toStatus: "rejected",
      actorId: user?.id || null,
      notes: reason || "Rejected by authorized member",
      createdAt: now,
    })

    revalidatePath("/autopilot")
    return { success: true, data: updatedAction }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reject action"
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 4. Run Simulated Execution
// ---------------------------------------------------------------------------

export async function runSimulatedExecution(
  actionId: string,
  customParams?: AutopilotSimulationParams
): Promise<ActionResult<AutopilotActionRecord>> {
  try {
    const context = await getWorkspaceContext()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const isProduction = process.env.NODE_ENV === "production"

    let action: AutopilotActionRecord | null = null
    let fallbackStore: { actions: AutopilotActionRecord[]; events: AutopilotActionEvent[] } | null = null
    let fallbackActionIndex = -1

    // 1. Fetch action from database if client supports table query
    try {
      if (typeof (supabase as unknown as { from?: unknown }).from === "function") {
        const query = supabase
          .from("autopilot_actions")
          .select("*")
          .eq("id", actionId)
          .eq("business_id", context.businessId)

        if (typeof (query as unknown as { maybeSingle?: unknown }).maybeSingle === "function") {
          const { data: dbAction, error: fetchErr } = await query.maybeSingle()
          if (dbAction) {
            action = mapDatabaseRowToActionRecord(dbAction as Record<string, unknown>)
          } else if (isProduction && !fetchErr) {
            return { success: false, error: "Action not found." }
          }
        }
      }
    } catch {
      if (isProduction) {
        return { success: false, error: "Failed to query action from database." }
      }
    }

    if (!action) {
      if (isProduction) {
        return { success: false, error: "Action not found." }
      }
      fallbackStore = await ensureFallbackStore(context.businessId)
      fallbackActionIndex = fallbackStore.actions.findIndex((a) => a.id === actionId)
      if (fallbackActionIndex !== -1) {
        action = fallbackStore.actions[fallbackActionIndex]
      }
    }

    if (!action) {
      return { success: false, error: "Action not found." }
    }

    // Strict invariant: Action must be in approved status to simulate!
    if (action.status !== "approved") {
      return {
        success: false,
        error: `Action must be approved before simulation can be executed. Current status: "${action.status}".`,
      }
    }

    // Execute safe simulation (pure function, does NOT mutate live business data)
    const { updatedAction, events } = executeSimulatedAction(action, customParams)

    // 2. Authoritative database RPC transition
    if (typeof (supabase as unknown as { rpc?: unknown }).rpc === "function") {
      const { data: rpcData, error: rpcError } = await (supabase as unknown as {
        rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>
      }).rpc("transition_autopilot_action_status", {
        p_action_id: actionId,
        p_new_status: "simulated",
        p_notes: "Simulated execution completed safely in sandbox.",
        p_simulation_params: updatedAction.simulationParameters,
        p_simulation_result: updatedAction.simulationResult,
      })

      if (rpcError) {
        return { success: false, error: rpcError.message || "Failed to execute database transition procedure." }
      }

      if (rpcData) {
        revalidatePath("/autopilot")
        return { success: true, data: mapDatabaseRowToActionRecord(rpcData) }
      }

      return { success: false, error: "Database transition procedure returned no record." }
    }

    if (isProduction) {
      return {
        success: false,
        error: "Database transition RPC is unavailable. Status transitions require authoritative transition_autopilot_action_status.",
      }
    }

    // 3. Fallback store update (test / non-production only)
    if (fallbackStore && fallbackActionIndex !== -1) {
      fallbackStore.actions[fallbackActionIndex] = updatedAction
      for (const evt of events) {
        evt.actorId = user?.id || null
        fallbackStore.events.unshift(evt)
      }
    }

    revalidatePath("/autopilot")
    return { success: true, data: updatedAction }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to run simulation"
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 5. Cancel Action
// ---------------------------------------------------------------------------

export async function cancelAction(
  actionId: string,
  notes?: string
): Promise<ActionResult<AutopilotActionRecord>> {
  try {
    const context = await getWorkspaceContext()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const isProduction = process.env.NODE_ENV === "production"

    // 1. Authoritative database RPC transition
    if (typeof (supabase as unknown as { rpc?: unknown }).rpc === "function") {
      const { data: rpcData, error: rpcError } = await (supabase as unknown as {
        rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>
      }).rpc("transition_autopilot_action_status", {
        p_action_id: actionId,
        p_new_status: "cancelled",
        p_notes: notes || "Cancelled by authorized member",
      })

      if (rpcError) {
        return { success: false, error: rpcError.message || "Failed to execute database transition procedure." }
      }

      if (rpcData) {
        revalidatePath("/autopilot")
        return { success: true, data: mapDatabaseRowToActionRecord(rpcData) }
      }

      return { success: false, error: "Database transition procedure returned no record." }
    }

    if (isProduction) {
      return {
        success: false,
        error: "Database transition RPC is unavailable. Status transitions require authoritative transition_autopilot_action_status.",
      }
    }

    // 2. In-memory fallback
    const store = await ensureFallbackStore(context.businessId)
    const actionIndex = store.actions.findIndex((a) => a.id === actionId)
    if (actionIndex === -1) {
      return { success: false, error: "Action not found." }
    }

    const action = store.actions[actionIndex]
    if (!isValidAutopilotTransition(action.status, "cancelled")) {
      return {
        success: false,
        error: `Cannot cancel action in "${action.status}" status.`,
      }
    }

    const now = new Date().toISOString()
    const updatedAction: AutopilotActionRecord = {
      ...action,
      status: "cancelled",
      approvalStatus: "cancelled",
      updatedAt: now,
    }

    store.actions[actionIndex] = updatedAction

    store.events.unshift({
      id: `evt-canc-${Date.now()}`,
      actionId,
      businessId: context.businessId,
      eventType: "action_cancelled",
      fromStatus: action.status,
      toStatus: "cancelled",
      actorId: user?.id || null,
      notes: notes || "Cancelled by authorized member",
      createdAt: now,
    })

    revalidatePath("/autopilot")
    return { success: true, data: updatedAction }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to cancel action"
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 6. Reopen Action
// ---------------------------------------------------------------------------

export async function reopenAction(
  actionId: string
): Promise<ActionResult<AutopilotActionRecord>> {
  try {
    const context = await getWorkspaceContext()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const isProduction = process.env.NODE_ENV === "production"

    // 1. Authoritative database RPC transition
    if (typeof (supabase as unknown as { rpc?: unknown }).rpc === "function") {
      const { data: rpcData, error: rpcError } = await (supabase as unknown as {
        rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>
      }).rpc("transition_autopilot_action_status", {
        p_action_id: actionId,
        p_new_status: "pending_approval",
        p_notes: "Action reopened to pending approval",
      })

      if (rpcError) {
        return { success: false, error: rpcError.message || "Failed to execute database transition procedure." }
      }

      if (rpcData) {
        revalidatePath("/autopilot")
        return { success: true, data: mapDatabaseRowToActionRecord(rpcData) }
      }

      return { success: false, error: "Database transition procedure returned no record." }
    }

    if (isProduction) {
      return {
        success: false,
        error: "Database transition RPC is unavailable. Status transitions require authoritative transition_autopilot_action_status.",
      }
    }

    // 2. In-memory fallback
    const store = await ensureFallbackStore(context.businessId)
    const actionIndex = store.actions.findIndex((a) => a.id === actionId)
    if (actionIndex === -1) {
      return { success: false, error: "Action not found." }
    }

    const action = store.actions[actionIndex]
    if (!isValidAutopilotTransition(action.status, "pending_approval")) {
      return {
        success: false,
        error: `Cannot reopen action in "${action.status}" status.`,
      }
    }

    const now = new Date().toISOString()
    const updatedAction: AutopilotActionRecord = {
      ...action,
      status: "pending_approval",
      approvalStatus: "pending",
      executionStatus: "not_started",
      approvedBy: null,
      approvedAt: null,
      rejectionReason: null,
      updatedAt: now,
    }

    store.actions[actionIndex] = updatedAction

    store.events.unshift({
      id: `evt-reop-${Date.now()}`,
      actionId,
      businessId: context.businessId,
      eventType: "action_reopened",
      fromStatus: action.status,
      toStatus: "pending_approval",
      actorId: user?.id || null,
      notes: "Action reopened to pending approval",
      createdAt: now,
    })

    revalidatePath("/autopilot")
    return { success: true, data: updatedAction }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reopen action"
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 7. Get Action Audit History
// ---------------------------------------------------------------------------

export async function getActionAuditHistory(
  actionId: string
): Promise<ActionResult<AutopilotActionEvent[]>> {
  try {
    const context = await getWorkspaceContext()
    const supabase = await createClient()
    const isProduction = process.env.NODE_ENV === "production"

    const { data: eventRows, error } = await supabase
      .from("autopilot_action_events")
      .select("*")
      .eq("action_id", actionId)
      .eq("business_id", context.businessId)
      .order("created_at", { ascending: false })

    if (error || !eventRows) {
      if (isProduction) {
        return { success: false, error: error?.message || "Failed to query audit history from database." }
      }
      const store = await ensureFallbackStore(context.businessId)
      const actionEvents = store.events.filter((e) => e.actionId === actionId)
      return { success: true, data: actionEvents }
    }

    const events: AutopilotActionEvent[] = eventRows.map((e: Record<string, unknown>) => ({
      id: String(e.id),
      actionId: String(e.action_id),
      businessId: String(e.business_id),
      eventType: e.event_type as AutopilotActionEvent["eventType"],
      fromStatus: e.from_status as AutopilotActionEvent["fromStatus"],
      toStatus: e.to_status as AutopilotActionEvent["toStatus"],
      actorId: e.actor_id ? String(e.actor_id) : null,
      notes: e.notes ? String(e.notes) : null,
      metadata: (e.metadata as Record<string, unknown>) || null,
      createdAt: String(e.created_at),
    }))

    return { success: true, data: events }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load audit history"
    return { success: false, error: message }
  }
}
