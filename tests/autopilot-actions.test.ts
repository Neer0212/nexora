/**
 * Tests for Nexora Autopilot Server Actions (Phase 3G)
 *
 * Verifies:
 * - Authenticated workspace context resolution & cross-business isolation
 * - Action approval state transitions & duplicate prevention
 * - Action rejection & reason persistence
 * - Safe simulated execution (requiring prior approval)
 * - Action cancellation and reopening
 * - Append-only action audit trail retrieval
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
  _resetFallbackStoreForTesting,
} from "@/app/autopilot/actions"
import * as workspaceDataModule from "@/lib/workspace-data"
import * as recommendationsActionsModule from "@/app/recommendations/actions"
import * as simulatorActionsModule from "@/app/simulator/actions"
import * as supabaseServerModule from "@/lib/supabase/server"
import { getIndustryConfig } from "@/lib/industries"
import type { WorkspaceContext, WorkspaceData } from "@/lib/workspace-data"
import type { RecommendationRecord } from "@/lib/recommendations-types"

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}))

type MockSupabaseClient = Awaited<ReturnType<typeof supabaseServerModule.createClient>>

describe("Phase 3G — Autopilot Server Actions", () => {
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

  const mockWsData: WorkspaceData = {
    context: mockContext,
    datasets: [{ id: "pos-inventory", name: "Inventory", fileName: "inv", rowCount: 1, status: "ready", createdAt: "2026-10-31" }],
    rows: [
      {
        datasetId: "pos-inventory",
        datasetKind: "inventory",
        row: { id: "p1", name: "Espresso Beans", stock_quantity: 3, reorder_level: 10, cost_price: 20, selling_price: 40 },
      },
    ],
  }

  const mockRecommendations: RecommendationRecord[] = [
    {
      id: "rec-test-1",
      businessId: "biz-actions-test",
      ruleId: "RULE_INVENTORY_STOCKOUT_RISK_V1",
      ruleVersion: "1.0.0",
      dedupeKey: "stockout:p1",
      title: "Reorder Espresso Beans",
      shortDescription: "Stock is low.",
      category: "inventory",
      recommendedAction: "Order 30 units.",
      reasoning: "Stock coverage 1.2 days.",
      priority: "critical",
      priorityScore: 90,
      confidence: 95,
      potentialImpact: "Safeguard $1,200 in sales",
      impactValue: 1200,
      estimatedEffort: "low",
      affectedEntities: [{ id: "p1", name: "Espresso Beans", type: "product" }],
      evidence: [],
      status: "pending",
      createdAt: "2026-10-25T10:00:00Z",
      updatedAt: "2026-10-25T10:00:00Z",
      lastEvaluatedAt: "2026-10-25T10:00:00Z",
    },
  ]

  beforeEach(async () => {
    vi.clearAllMocks()
    await _resetFallbackStoreForTesting()
    vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)
    vi.spyOn(workspaceDataModule, "getWorkspaceData").mockResolvedValue(mockWsData)
    vi.spyOn(recommendationsActionsModule, "getRecommendations").mockResolvedValue({
      success: true,
      data: {
        recommendations: mockRecommendations,
        overview: {
          totalActive: 1,
          criticalCount: 1,
          highCount: 0,
          inProgressCount: 0,
          acceptedCount: 0,
          completedCount: 0,
          needsReviewCount: 0,
        },
      },
    })
    vi.spyOn(simulatorActionsModule, "getScenarios").mockResolvedValue({
      success: true,
      data: [],
    })

    const mockQueryBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockImplementation(() => Promise.resolve({ data: null, error: { message: "table not found" } })),
      limit: vi.fn().mockImplementation(() => Promise.resolve({ data: null, error: { message: "table not found" } })),
      then: (resolve: (value: unknown) => void) =>
        Promise.resolve({ data: null, error: { message: "table not found" } }).then(resolve),
    }

    const mockSupabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
      },
      from: vi.fn().mockReturnValue(mockQueryBuilder),
      // In local unit test fixture, rpc is omitted by default so fallback store is exercised
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
      mockSupabase as unknown as MockSupabaseClient
    )
  })

  it("enforces cross-business isolation and denies unauthorized business access", async () => {
    const res = await getAutopilotData(undefined, "foreign-biz-999")
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Access denied to requested business workspace")
    }
  })

  it("fetches actions and computes correct overview metrics", async () => {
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

  it("approves pending action and creates approval audit event", async () => {
    // 1. Initial state
    const dataRes = await getAutopilotData()
    expect(dataRes.success).toBe(true)

    // 2. Approve action
    const approveRes = await approveAction("act-rec-test-1", "Approved for replenishment")
    expect(approveRes.success).toBe(true)
    if (approveRes.success) {
      expect(approveRes.data.status).toBe("approved")
      expect(approveRes.data.approvalStatus).toBe("approved")
    }

    // 3. Duplicate approval attempt is rejected
    const duplicateApprove = await approveAction("act-rec-test-1")
    expect(duplicateApprove.success).toBe(false)
    if (!duplicateApprove.success) {
      expect(duplicateApprove.error).toContain("already approved")
    }

    // 4. Audit history contains approval event
    const historyRes = await getActionAuditHistory("act-rec-test-1")
    expect(historyRes.success).toBe(true)
    if (historyRes.success) {
      const approvalEvent = historyRes.data.find((e) => e.eventType === "approval_granted")
      expect(approvalEvent).toBeDefined()
      expect(approvalEvent?.notes).toBe("Approved for replenishment")
    }
  })

  it("executes simulated execution on approved action and outputs non-mutation disclaimer", async () => {
    // 1. Approve first
    await approveAction("act-rec-test-1")

    // 2. Execute simulation
    const simRes = await runSimulatedExecution("act-rec-test-1", {
      type: "inventory_reorder",
      reorderQuantity: 40,
      unitCost: 20,
      retailPrice: 40,
    })

    expect(simRes.success).toBe(true)
    if (simRes.success) {
      expect(simRes.data.status).toBe("simulated")
      expect(simRes.data.executionStatus).toBe("simulated")
      expect(simRes.data.simulationResult).toBeDefined()
      expect(simRes.data.simulationResult?.disclaimer).toBe(
        "Simulated Projection — No Actual Business Data Modified"
      )
    }

    // 3. Verify audit history records simulation events
    const historyRes = await getActionAuditHistory("act-rec-test-1")
    expect(historyRes.success).toBe(true)
    if (historyRes.success) {
      const completedEvt = historyRes.data.find((e) => e.eventType === "simulation_completed")
      expect(completedEvt).toBeDefined()
    }
  })

  it("strictly refuses to execute simulation on unapproved action", async () => {
    // Reset or ensure action is reopened/pending
    await reopenAction("act-rec-test-1")

    const simRes = await runSimulatedExecution("act-rec-test-1")
    expect(simRes.success).toBe(false)
    if (!simRes.success) {
      expect(simRes.error).toContain("Action must be approved before simulation")
    }
  })

  it("rejects action with explicit reason and enables reopening", async () => {
    // 1. Reject action
    const rejectRes = await rejectAction("act-rec-test-1", "Budget freeze in effect")
    expect(rejectRes.success).toBe(true)
    if (rejectRes.success) {
      expect(rejectRes.data.status).toBe("rejected")
      expect(rejectRes.data.rejectionReason).toBe("Budget freeze in effect")
    }

    // 2. Reopen action
    const reopenRes = await reopenAction("act-rec-test-1")
    expect(reopenRes.success).toBe(true)
    if (reopenRes.success) {
      expect(reopenRes.data.status).toBe("pending_approval")
      expect(reopenRes.data.rejectionReason).toBeNull()
    }
  })

  it("cancels action and records cancellation audit event", async () => {
    // 1. Approve
    await approveAction("act-rec-test-1")

    // 2. Cancel
    const cancelRes = await cancelAction("act-rec-test-1", "Superseded by alternative plan")
    expect(cancelRes.success).toBe(true)
    if (cancelRes.success) {
      expect(cancelRes.data.status).toBe("cancelled")
    }

    // 3. Verify audit trail
    const historyRes = await getActionAuditHistory("act-rec-test-1")
    expect(historyRes.success).toBe(true)
    if (historyRes.success) {
      const cancelEvt = historyRes.data.find((e) => e.eventType === "action_cancelled")
      expect(cancelEvt).toBeDefined()
      expect(cancelEvt?.notes).toBe("Superseded by alternative plan")
    }
  })

  describe("Phase 3G — Production Persistence Guarantees & RPC Security", () => {
    it("rejects status transition when RPC is unavailable in production (prevents silent non-atomic fallback)", async () => {
      const originalNodeEnv = process.env.NODE_ENV
      try {
        // @ts-expect-error mutating NODE_ENV for test
        process.env.NODE_ENV = "production"

        const mockSupabase = {
          auth: {
            getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
          },
          from: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
          // rpc is completely absent
        }

        vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
          mockSupabase as unknown as MockSupabaseClient
        )

        const approveRes = await approveAction("act-rec-test-1")
        expect(approveRes.success).toBe(false)
        if (!approveRes.success) {
          expect(approveRes.error).toContain("Database transition RPC is unavailable")
        }

        const rejectRes = await rejectAction("act-rec-test-1")
        expect(rejectRes.success).toBe(false)
        if (!rejectRes.success) {
          expect(rejectRes.error).toContain("Database transition RPC is unavailable")
        }

        const simRes = await runSimulatedExecution("act-rec-test-1")
        expect(simRes.success).toBe(false)
        if (!simRes.success) {
          expect(simRes.error).toContain("Action not found")
        }
      } finally {
        // @ts-expect-error restoring NODE_ENV
        process.env.NODE_ENV = originalNodeEnv
      }
    })

    it("surfaces database RPC failure directly without falling back to in-memory state", async () => {
      const rpcSpy = vi.fn().mockResolvedValue({
        data: null,
        error: { message: "Database trigger violation: action locked by concurrent transaction." },
      })

      const mockSupabase = {
        auth: {
          getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
        },
        rpc: rpcSpy,
      }

      vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
        mockSupabase as unknown as MockSupabaseClient
      )

      const approveRes = await approveAction("act-rec-test-1")
      expect(approveRes.success).toBe(false)
      if (!approveRes.success) {
        expect(approveRes.error).toBe(
          "Database trigger violation: action locked by concurrent transaction."
        )
      }
      expect(rpcSpy).toHaveBeenCalledTimes(1)
    })

    it("successfully persists and revalidates when database transition RPC succeeds", async () => {
      const mockUpdatedRow = {
        id: "act-rec-test-1",
        business_id: "biz-actions-test",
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
        status: "approved",
        approval_status: "approved",
        execution_status: "not_started",
        approved_by: "user-1",
        approved_at: "2026-11-01T12:00:00Z",
        rejection_reason: null,
        simulation_parameters: null,
        simulation_result: null,
        simulated_at: null,
        created_at: "2026-10-25T10:00:00Z",
        updated_at: "2026-11-01T12:00:00Z",
      }

      const rpcSpy = vi.fn().mockResolvedValue({
        data: mockUpdatedRow,
        error: null,
      })

      const mockSupabase = {
        auth: {
          getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
        },
        rpc: rpcSpy,
      }

      vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
        mockSupabase as unknown as MockSupabaseClient
      )

      const approveRes = await approveAction("act-rec-test-1", "Approved via authoritative procedure")
      expect(approveRes.success).toBe(true)
      if (approveRes.success) {
        expect(approveRes.data.status).toBe("approved")
        expect(approveRes.data.approvedBy).toBe("user-1")
      }
      expect(rpcSpy).toHaveBeenCalledWith("transition_autopilot_action_status", {
        p_action_id: "act-rec-test-1",
        p_new_status: "approved",
        p_notes: "Approved via authoritative procedure",
      })
    })

    it("verifies fallback store isolation across different business workspaces", async () => {
      // Initialize business 1 store
      const res1 = await getAutopilotData()
      expect(res1.success).toBe(true)
      await approveAction("act-rec-test-1")

      // Change workspace context to business 2
      const mockContext2: WorkspaceContext = {
        ...mockContext,
        businessId: "biz-actions-test-2",
        businessName: "Different Business",
      }
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext2)

      const res2 = await getAutopilotData()
      expect(res2.success).toBe(true)
      if (res2.success) {
        // Business 2 has its own freshly generated actions in pending_approval
        expect(res2.data.actions[0].status).toBe("pending_approval")
      }

      // Restore workspace context to business 1
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)
      const res1Check = await getAutopilotData()
      expect(res1Check.success).toBe(true)
      if (res1Check.success) {
        // Business 1 action remains approved, isolated from business 2
        expect(res1Check.data.actions[0].status).toBe("approved")
      }
    })
  })
})
