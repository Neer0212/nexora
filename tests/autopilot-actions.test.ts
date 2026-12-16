/**
 * Tests for Nexora Autopilot Server Actions (Phase 3G / Phase 2 Security Remediation)
 *
 * Verifies:
 * - Strict fail-closed behavior on database or RPC failure (no in-memory fallback)
 * - Authenticated workspace context resolution & cross-business isolation
 * - Action approval state transitions via authoritative database RPC
 * - Safe simulated execution requiring prior approval in database
 * - Rejection, cancellation, and reopening workflows via RPC
 * - Append-only action audit trail retrieval from database
 */

import { describe, it, expect, vi, beforeEach } from "vitest"
import {
  getAutopilotData,
  approveAction,
  rejectAction,
  runSimulatedExecution,
  cancelAction,
  reopenAction,
  getActionAuditHistory,
} from "@/app/autopilot/actions"
import * as workspaceDataModule from "@/lib/workspace-data"
import * as supabaseServerModule from "@/lib/supabase/server"
import { getIndustryConfig } from "@/lib/industries"
import type { WorkspaceContext } from "@/lib/workspace-data"

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}))

function withWorkspaceScope<T extends object>(client: T) {
  return { from: vi.fn().mockReturnValue({
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { id: "act-rec-test-1" }, error: null }),
  }), ...client }
}

type MockSupabaseClient = Awaited<ReturnType<typeof supabaseServerModule.createClient>>

describe("Phase 2 Remediation — Autopilot Server Actions Fail-Closed Architecture", () => {
  const mockContext: WorkspaceContext = {
    userId: "user-1",
    userEmail: "owner@retail.com",
    businessId: "biz-actions-test",
    businessName: "Acme Retail",
    currencyCode: "USD",
    role: "owner",
    industry: "retail",
    businessType: null,
    industryConfig: getIndustryConfig("retail"),
  }

  const mockDbRow = {
    id: "act-rec-test-1",
    business_id: "biz-actions-test",
    recommendation_id: "rec-1",
    scenario_id: null,
    title: "Reorder Espresso Beans",
    description: "Submit replenishment PO",
    domain: "inventory",
    action_type: "inventory_reorder",
    entity_type: "product",
    entity_id: "p1",
    entity_name: "Espresso Beans",
    priority: "critical",
    priority_score: 90,
    confidence: 95,
    expected_impact: "Safeguard $1,200 in sales",
    impact_value: 1200,
    evidence_summary: "Stock is low.",
    evidence: [],
    status: "pending_approval",
    approval_status: "pending",
    execution_status: "not_started",
    approved_by: null,
    approved_at: null,
    rejection_reason: null,
    simulation_parameters: null,
    simulation_result: null,
    simulated_at: null,
    created_at: "2026-10-25T10:00:00Z",
    updated_at: "2026-10-25T10:00:00Z",
  }

  const mockEventRow = {
    id: "evt-1",
    action_id: "act-rec-test-1",
    business_id: "biz-actions-test",
    event_type: "action_proposed",
    from_status: null,
    to_status: "pending_approval",
    actor_id: "user-1",
    notes: "Proposed action derived from verified operational evidence.",
    metadata: {},
    created_at: "2026-10-25T10:00:00Z",
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)
  })

  // -------------------------------------------------------------------------
  // 1. Cross-Business Isolation
  // -------------------------------------------------------------------------
  it("enforces cross-business isolation and denies unauthorized business access", async () => {
    const res = await getAutopilotData(undefined, "foreign-biz-999")
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Access denied to requested business workspace")
    }
  })

  // -------------------------------------------------------------------------
  // 2. Strict Fail-Closed Verification (No In-Memory Fallbacks)
  // -------------------------------------------------------------------------
  it("fails closed when autopilot_actions table query fails (does not fall back to in-memory state)", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "relation 'autopilot_actions' does not exist", code: "PGRST205" },
        }),
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await getAutopilotData()
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Database error querying autopilot actions")
      expect(res.error).toContain("relation 'autopilot_actions' does not exist")
      expect(res.code).toBe("PGRST205")
    }
  })

  it("fails closed when autopilot_action_events query fails", async () => {
    const mockSupabase = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "autopilot_actions") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: [mockDbRow], error: null }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          limit: vi.fn().mockResolvedValue({
            data: null,
            error: { message: "relation 'autopilot_action_events' does not exist", code: "PGRST205" },
          }),
        }
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await getAutopilotData()
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Database error querying autopilot action events")
      expect(res.code).toBe("PGRST205")
    }
  })

  it("returns empty action list with valid overview when database table has zero rows", async () => {
    const mockSupabase = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "autopilot_actions") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: [], error: null }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          limit: vi.fn().mockResolvedValue({ data: [], error: null }),
        }
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await getAutopilotData()
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.actions).toEqual([])
      expect(res.data.overview.totalActions).toBe(0)
      expect(res.data.overview.pendingApprovalCount).toBe(0)
    }
  })

  it("fetches actions and computes correct overview metrics from database rows", async () => {
    const mockSupabase = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "autopilot_actions") {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            order: vi.fn().mockResolvedValue({ data: [mockDbRow], error: null }),
          }
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          limit: vi.fn().mockResolvedValue({ data: [mockEventRow], error: null }),
        }
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await getAutopilotData()
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.actions).toHaveLength(1)
      expect(res.data.actions[0].id).toBe("act-rec-test-1")
      expect(res.data.actions[0].status).toBe("pending_approval")
      expect(res.data.overview.totalActions).toBe(1)
      expect(res.data.overview.pendingApprovalCount).toBe(1)
    }
  })

  // -------------------------------------------------------------------------
  // 3. Approval Governance & RPC Fail-Closed Enforcement
  // -------------------------------------------------------------------------
  it("rejects approval when user is unauthenticated", async () => {
    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: { message: "No session" } }),
      },
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await approveAction("act-rec-test-1")
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toBe("Authentication required.")
    }
  })

  it("fails closed when database transition RPC is missing or not a function", async () => {
    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
      },
      // rpc is omitted
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await approveAction("act-rec-test-1")
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Database transition RPC is unavailable")
    }
  })

  it("fails closed and surfaces database RPC error directly when transition fails", async () => {
    const rpcSpy = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "Invalid status transition from 'rejected' to 'approved'.", code: "P0001" },
    })

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
      },
      rpc: rpcSpy,
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await approveAction("act-rec-test-1")
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toBe("Invalid status transition from 'rejected' to 'approved'.")
      expect(res.code).toBe("P0001")
    }
    expect(rpcSpy).toHaveBeenCalledWith("transition_autopilot_action_status", {
      p_action_id: "act-rec-test-1",
      p_new_status: "approved",
      p_notes: "Approved by authorized workspace administrator",
    })
  })

  it("successfully persists and returns updated action when RPC succeeds", async () => {
    const approvedRow = {
      ...mockDbRow,
      status: "approved",
      approval_status: "approved",
      approved_by: "user-1",
      approved_at: "2026-11-01T12:00:00Z",
    }

    const rpcSpy = vi.fn().mockResolvedValue({
      data: approvedRow,
      error: null,
    })

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
      },
      rpc: rpcSpy,
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await approveAction("act-rec-test-1", "Approved for replenishing stock")
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.status).toBe("approved")
      expect(res.data.approvedBy).toBe("user-1")
    }
    expect(rpcSpy).toHaveBeenCalledWith("transition_autopilot_action_status", {
      p_action_id: "act-rec-test-1",
      p_new_status: "approved",
      p_notes: "Approved for replenishing stock",
    })
  })

  // -------------------------------------------------------------------------
  // 4. Rejection, Cancellation, Reopening Workflows
  // -------------------------------------------------------------------------
  it("rejects action via authoritative RPC", async () => {
    const rejectedRow = {
      ...mockDbRow,
      status: "rejected",
      approval_status: "rejected",
      rejection_reason: "Budget freeze",
    }

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
      },
      rpc: vi.fn().mockResolvedValue({ data: rejectedRow, error: null }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await rejectAction("act-rec-test-1", "Budget freeze")
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.status).toBe("rejected")
      expect(res.data.rejectionReason).toBe("Budget freeze")
    }
  })

  it("cancels action via authoritative RPC", async () => {
    const cancelledRow = {
      ...mockDbRow,
      status: "cancelled",
      approval_status: "cancelled",
    }

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
      },
      rpc: vi.fn().mockResolvedValue({ data: cancelledRow, error: null }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await cancelAction("act-rec-test-1", "Superseded")
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.status).toBe("cancelled")
    }
  })

  it("reopens action via authoritative RPC", async () => {
    const reopenedRow = {
      ...mockDbRow,
      status: "pending_approval",
      approval_status: "pending",
    }

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
      },
      rpc: vi.fn().mockResolvedValue({ data: reopenedRow, error: null }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await reopenAction("act-rec-test-1")
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.status).toBe("pending_approval")
    }
  })

  // -------------------------------------------------------------------------
  // 5. Simulated Execution Fail-Closed Tests
  // -------------------------------------------------------------------------
  it("fails closed when action does not exist in database during simulation attempt", async () => {
    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
      },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await runSimulatedExecution("non-existent-action")
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toBe("Action not found.")
    }
  })

  it("strictly refuses to execute simulation if action is not approved in database", async () => {
    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
      },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { ...mockDbRow, status: "pending_approval" },
          error: null,
        }),
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await runSimulatedExecution("act-rec-test-1")
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Action must be approved before simulation can be executed")
      expect(res.error).toContain('Current status: "pending_approval"')
    }
  })

  it("executes safe simulation on approved action and records it via RPC", async () => {
    vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue({ ...mockContext, currencyCode: "INR" })
    const approvedDbRow = {
      ...mockDbRow,
      status: "approved",
      approval_status: "approved",
    }

    const simulatedDbRow = {
      ...approvedDbRow,
      status: "simulated",
      execution_status: "simulated",
      simulation_result: { disclaimer: "Simulated Projection — No Actual Business Data Modified" },
      simulated_at: "2026-11-01T12:00:00Z",
    }

    const rpcSpy = vi.fn().mockResolvedValue({
      data: simulatedDbRow,
      error: null,
    })

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
      },
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: approvedDbRow, error: null }),
      }),
      rpc: rpcSpy,
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await runSimulatedExecution("act-rec-test-1", {
      type: "inventory_reorder",
      reorderQuantity: 40,
      unitCost: 20,
      retailPrice: 40,
      currentStock: 4,
      avgDailySales: 2,
    })

    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.status).toBe("simulated")
      expect(res.data.executionStatus).toBe("simulated")
    }
    expect(rpcSpy).toHaveBeenCalledWith("transition_autopilot_action_status", expect.objectContaining({
      p_action_id: "act-rec-test-1",
      p_new_status: "simulated",
      p_simulation_result: expect.objectContaining({ currencyCode: "INR" }),
    }))
  })

  // -------------------------------------------------------------------------
  // 6. Audit Trail Fail-Closed Tests
  // -------------------------------------------------------------------------
  it("fails closed when querying audit history encounters a database error", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "table 'autopilot_action_events' not found", code: "PGRST205" },
        }),
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await getActionAuditHistory("act-rec-test-1")
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Database error querying audit history")
      expect(res.code).toBe("PGRST205")
    }
  })

  it("retrieves audit history from database when query succeeds", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: [mockEventRow],
          error: null,
        }),
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      withWorkspaceScope(mockSupabase) as unknown as MockSupabaseClient
    )

    const res = await getActionAuditHistory("act-rec-test-1")
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data).toHaveLength(1)
      expect(res.data[0].eventType).toBe("action_proposed")
    }
  })
})
