/**
 * Nexora — Autopilot Server Actions (Phase 3G / Phase 2 Security Remediation)
 *
 * Provides authenticated, multi-tenant Server Actions for:
 * - Fetching business-scoped Autopilot actions and overview metrics
 * - Explicit approval and rejection governance workflows
 * - Sandboxed simulated execution without live business mutations
 * - Immutable action audit trail retrieval
 *
 * SECURITY: All operations are strictly fail-closed. Database or RPC failures
 * must NEVER fall back to in-memory state or bypass Row Level Security.
 */

"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { getWorkspaceContext, getWorkspaceData } from "@/lib/workspace-data"
import { assertPermission } from "@/lib/permissions"
import { refreshRecommendations } from "@/app/recommendations/actions"
import {
  computeAutopilotOverview,
  filterAutopilotActions,
  executeSimulatedAction,
  generateAutopilotActions,
} from "@/lib/autopilot-engine"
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
    confidence: r.confidence == null ? null : Number(r.confidence),
    expectedImpact: String(r.expected_impact),
    impactValue: r.impact_value !== null && r.impact_value !== undefined ? Number(r.impact_value) : null,
    evidenceSummary: String(r.evidence_summary),
    evidence: Array.isArray(r.evidence) ? r.evidence : [],
    legacyEvidence: !Array.isArray(r.evidence) && r.evidence != null && typeof r.evidence === "object"
      ? r.evidence as Record<string, unknown> : null,
    ruleId: r.rule_id ? String(r.rule_id) : null,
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
// 1. Fetch Autopilot Data (Fail-Closed)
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
    assertPermission(context.role, "read")
    const targetBusinessId = explicitBusinessId || context.businessId

    if (context.businessId !== targetBusinessId) {
      return { success: false, error: "Access denied to requested business workspace." }
    }

    const supabase = await createClient()

    // Authoritative database query on public.autopilot_actions
    const { data: storedRows, error } = await supabase
      .from("autopilot_actions")
      .select("*")
      .eq("business_id", targetBusinessId)
      .order("priority_score", { ascending: false })

    if (error) {
      return {
        success: false,
        error: `Database error querying autopilot actions: ${error.message}`,
        code: error.code,
      }
    }

    // Map database rows to AutopilotActionRecord
    const actions: AutopilotActionRecord[] = (storedRows || []).map((r: Record<string, unknown>) =>
      mapDatabaseRowToActionRecord(r)
    )

    // Fetch recent events from authoritative audit table
    const { data: eventRows, error: eventError } = await supabase
      .from("autopilot_action_events")
      .select("*")
      .eq("business_id", targetBusinessId)
      .order("created_at", { ascending: false })
      .limit(20)

    if (eventError) {
      return {
        success: false,
        error: `Database error querying autopilot action events: ${eventError.message}`,
        code: eventError.code,
      }
    }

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
// 2. Approve Action (Fail-Closed, Database Authoritative)
// ---------------------------------------------------------------------------

export async function approveAction(
  actionId: string,
  notes?: string
): Promise<ActionResult<AutopilotActionRecord>> {
  try {
    const context = await getWorkspaceContext()
    assertPermission(context.role, "governance.manage")
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "Authentication required." }
    }

    if (typeof (supabase as unknown as { rpc?: unknown }).rpc !== "function") {
      return {
        success: false,
        error: "Database transition RPC is unavailable. Status transitions require authoritative transition_autopilot_action_status.",
      }
    }

    const { data: scopedAction, error: scopeError } = await supabase.from("autopilot_actions").select("id")
      .eq("id", actionId).eq("business_id", context.businessId).maybeSingle()
    if (scopeError) return { success: false, error: scopeError.message, code: scopeError.code }
    if (!scopedAction) return { success: false, error: "Action not found or access denied." }

    const { data: rpcData, error: rpcError } = await (supabase as unknown as {
      rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: Record<string, unknown> | null; error: { message: string; code?: string } | null }>
    }).rpc("transition_autopilot_action_status", {
      p_action_id: actionId,
      p_new_status: "approved",
      p_notes: notes || "Approved by authorized workspace administrator",
    })

    if (rpcError) {
      return {
        success: false,
        error: rpcError.message || "Failed to execute database transition procedure.",
        code: rpcError.code,
      }
    }

    if (!rpcData) {
      return { success: false, error: "Database transition procedure returned no record." }
    }

    revalidatePath("/autopilot")
    return { success: true, data: mapDatabaseRowToActionRecord(rpcData) }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to approve action"
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 3. Reject Action (Fail-Closed, Database Authoritative)
// ---------------------------------------------------------------------------

export async function rejectAction(
  actionId: string,
  reason?: string
): Promise<ActionResult<AutopilotActionRecord>> {
  try {
    const context = await getWorkspaceContext()
    assertPermission(context.role, "governance.manage")
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "Authentication required." }
    }

    if (typeof (supabase as unknown as { rpc?: unknown }).rpc !== "function") {
      return {
        success: false,
        error: "Database transition RPC is unavailable. Status transitions require authoritative transition_autopilot_action_status.",
      }
    }

    const { data: scopedAction, error: scopeError } = await supabase.from("autopilot_actions").select("id")
      .eq("id", actionId).eq("business_id", context.businessId).maybeSingle()
    if (scopeError) return { success: false, error: scopeError.message, code: scopeError.code }
    if (!scopedAction) return { success: false, error: "Action not found or access denied." }

    const { data: rpcData, error: rpcError } = await (supabase as unknown as {
      rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: Record<string, unknown> | null; error: { message: string; code?: string } | null }>
    }).rpc("transition_autopilot_action_status", {
      p_action_id: actionId,
      p_new_status: "rejected",
      p_notes: reason || "Rejected by authorized member",
    })

    if (rpcError) {
      return {
        success: false,
        error: rpcError.message || "Failed to execute database transition procedure.",
        code: rpcError.code,
      }
    }

    if (!rpcData) {
      return { success: false, error: "Database transition procedure returned no record." }
    }

    revalidatePath("/autopilot")
    return { success: true, data: mapDatabaseRowToActionRecord(rpcData) }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reject action"
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 4. Run Simulated Execution (Fail-Closed, Database Authoritative)
// ---------------------------------------------------------------------------

export async function runSimulatedExecution(
  actionId: string,
  customParams?: AutopilotSimulationParams
): Promise<ActionResult<AutopilotActionRecord>> {
  try {
    const context = await getWorkspaceContext()
    assertPermission(context.role, "governance.manage")
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "Authentication required." }
    }

    // 1. Fetch action from database
    const { data: dbAction, error: fetchErr } = await supabase
      .from("autopilot_actions")
      .select("*")
      .eq("id", actionId)
      .eq("business_id", context.businessId)
      .maybeSingle()

    if (fetchErr) {
      return {
        success: false,
        error: `Database error querying action: ${fetchErr.message}`,
        code: fetchErr.code,
      }
    }

    if (!dbAction) {
      return { success: false, error: "Action not found." }
    }

    const action = mapDatabaseRowToActionRecord(dbAction as Record<string, unknown>)

    // Strict invariant: Action must be in approved status to simulate
    if (action.status !== "approved") {
      return {
        success: false,
        error: `Action must be approved before simulation can be executed. Current status: "${action.status}".`,
      }
    }

    // Execute safe simulation (pure function, does NOT mutate live business data)
    const { updatedAction } = executeSimulatedAction(action, customParams, context.currencyCode)

    // 2. Authoritative database RPC transition
    if (typeof (supabase as unknown as { rpc?: unknown }).rpc !== "function") {
      return {
        success: false,
        error: "Database transition RPC is unavailable. Status transitions require authoritative transition_autopilot_action_status.",
      }
    }

    const { data: rpcData, error: rpcError } = await (supabase as unknown as {
      rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: Record<string, unknown> | null; error: { message: string; code?: string } | null }>
    }).rpc("transition_autopilot_action_status", {
      p_action_id: actionId,
      p_new_status: "simulated",
      p_notes: "Simulated execution completed safely in sandbox.",
      p_simulation_params: updatedAction.simulationParameters,
      p_simulation_result: updatedAction.simulationResult,
    })

    if (rpcError) {
      return {
        success: false,
        error: rpcError.message || "Failed to execute database transition procedure.",
        code: rpcError.code,
      }
    }

    if (!rpcData) {
      return { success: false, error: "Database transition procedure returned no record." }
    }

    revalidatePath("/autopilot")
    return { success: true, data: mapDatabaseRowToActionRecord(rpcData) }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to run simulation"
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 5. Cancel Action (Fail-Closed, Database Authoritative)
// ---------------------------------------------------------------------------

export async function cancelAction(
  actionId: string,
  notes?: string
): Promise<ActionResult<AutopilotActionRecord>> {
  try {
    const context = await getWorkspaceContext()
    assertPermission(context.role, "governance.manage")
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "Authentication required." }
    }

    if (typeof (supabase as unknown as { rpc?: unknown }).rpc !== "function") {
      return {
        success: false,
        error: "Database transition RPC is unavailable. Status transitions require authoritative transition_autopilot_action_status.",
      }
    }

    const { data: scopedAction, error: scopeError } = await supabase.from("autopilot_actions").select("id")
      .eq("id", actionId).eq("business_id", context.businessId).maybeSingle()
    if (scopeError) return { success: false, error: scopeError.message, code: scopeError.code }
    if (!scopedAction) return { success: false, error: "Action not found or access denied." }

    const { data: rpcData, error: rpcError } = await (supabase as unknown as {
      rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: Record<string, unknown> | null; error: { message: string; code?: string } | null }>
    }).rpc("transition_autopilot_action_status", {
      p_action_id: actionId,
      p_new_status: "cancelled",
      p_notes: notes || "Cancelled by authorized member",
    })

    if (rpcError) {
      return {
        success: false,
        error: rpcError.message || "Failed to execute database transition procedure.",
        code: rpcError.code,
      }
    }

    if (!rpcData) {
      return { success: false, error: "Database transition procedure returned no record." }
    }

    revalidatePath("/autopilot")
    return { success: true, data: mapDatabaseRowToActionRecord(rpcData) }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to cancel action"
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 6. Reopen Action (Fail-Closed, Database Authoritative)
// ---------------------------------------------------------------------------

export async function reopenAction(
  actionId: string
): Promise<ActionResult<AutopilotActionRecord>> {
  try {
    const context = await getWorkspaceContext()
    assertPermission(context.role, "governance.manage")
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "Authentication required." }
    }

    if (typeof (supabase as unknown as { rpc?: unknown }).rpc !== "function") {
      return {
        success: false,
        error: "Database transition RPC is unavailable. Status transitions require authoritative transition_autopilot_action_status.",
      }
    }

    const { data: scopedAction, error: scopeError } = await supabase.from("autopilot_actions").select("id")
      .eq("id", actionId).eq("business_id", context.businessId).maybeSingle()
    if (scopeError) return { success: false, error: scopeError.message, code: scopeError.code }
    if (!scopedAction) return { success: false, error: "Action not found or access denied." }

    const { data: rpcData, error: rpcError } = await (supabase as unknown as {
      rpc: (name: string, params: Record<string, unknown>) => Promise<{ data: Record<string, unknown> | null; error: { message: string; code?: string } | null }>
    }).rpc("transition_autopilot_action_status", {
      p_action_id: actionId,
      p_new_status: "pending_approval",
      p_notes: "Action reopened to pending approval",
    })

    if (rpcError) {
      return {
        success: false,
        error: rpcError.message || "Failed to execute database transition procedure.",
        code: rpcError.code,
      }
    }

    if (!rpcData) {
      return { success: false, error: "Database transition procedure returned no record." }
    }

    revalidatePath("/autopilot")
    return { success: true, data: mapDatabaseRowToActionRecord(rpcData) }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reopen action"
    return { success: false, error: message }
  }
}

// ---------------------------------------------------------------------------
// 7. Get Action Audit History (Fail-Closed, Database Authoritative)
// ---------------------------------------------------------------------------

export async function getActionAuditHistory(
  actionId: string
): Promise<ActionResult<AutopilotActionEvent[]>> {
  try {
    const context = await getWorkspaceContext()
    assertPermission(context.role, "read")
    const supabase = await createClient()

    const { data: eventRows, error } = await supabase
      .from("autopilot_action_events")
      .select("*")
      .eq("action_id", actionId)
      .eq("business_id", context.businessId)
      .order("created_at", { ascending: false })

    if (error) {
      return {
        success: false,
        error: `Database error querying audit history: ${error.message}`,
        code: error.code,
      }
    }

    const events: AutopilotActionEvent[] = (eventRows || []).map((e: Record<string, unknown>) => ({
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

/** Persist only proposal references; authoritative evidence, actor and lifecycle are derived by SQL. */
export async function generateAutopilotProposals(
  explicitBusinessId?: string | null
): Promise<ActionResult<{ actions: AutopilotActionRecord[]; overview: AutopilotOverview }>> {
  try {
    const context = await getWorkspaceContext()
    const businessId = explicitBusinessId || context.businessId
    if (businessId !== context.businessId) return { success: false, error: "Access denied to requested business workspace." }
    assertPermission(context.role, "governance.manage")
    const refreshed = await refreshRecommendations(businessId)
    if (!refreshed.success) return refreshed
    const workspace = await getWorkspaceData({ strict: true })
    if (workspace.context.businessId !== businessId) return { success: false, error: "Workspace changed during evaluation. Please retry." }
    const supabase = await createClient()
    const { data: scenarios, error: scenarioError } = await supabase.from("decision_scenarios")
      .select("id,name").eq("business_id", businessId)
    if (scenarioError) return { success: false, error: scenarioError.message, code: scenarioError.code }
    const proposals = generateAutopilotActions(workspace, refreshed.data.recommendations, scenarios || [])
    if (typeof supabase.rpc !== "function") return { success: false, error: "Database proposal RPC is unavailable." }
    const { data, error } = await supabase.rpc("propose_autopilot_actions", {
      p_business_id: businessId,
      p_proposals: proposals.map((proposal) => ({
        recommendation_id: proposal.recommendationId, scenario_id: proposal.scenarioId,
        action_type: proposal.actionType, simulation_parameters: proposal.simulationParameters,
      })),
    })
    if (error) return { success: false, error: error.message, code: error.code }
    if (!Array.isArray(data)) return { success: false, error: "Database proposal procedure returned no records." }
    revalidatePath("/autopilot")
    // Include the actual audit trail and authoritative UUIDs, including previously proposed actions.
    const result = await getAutopilotData(undefined, businessId)
    if (!result.success) return { ...result, error: `Proposals were persisted, but reloading failed: ${result.error}` }
    return result
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Failed to generate Autopilot proposals." }
  }
}
