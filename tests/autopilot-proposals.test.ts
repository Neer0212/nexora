import { beforeEach, describe, expect, it, vi } from "vitest"
import { generateAutopilotProposals, approveAction, rejectAction, cancelAction, reopenAction, runSimulatedExecution, getAutopilotData } from "@/app/autopilot/actions"
import { refreshRecommendations } from "@/app/recommendations/actions"
import { mapRecommendationRow } from "@/lib/recommendations-persistence"
import { getWorkspaceContext, getWorkspaceData } from "@/lib/workspace-data"
import { createClient } from "@/lib/supabase/server"
import { getIndustryConfig } from "@/lib/industries"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/workspace-data", () => ({ getWorkspaceContext: vi.fn(), getWorkspaceData: vi.fn() }))
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }))
vi.mock("@/app/recommendations/actions", () => ({ refreshRecommendations: vi.fn() }))

const context = { userId: "user-1", userEmail: "owner@example.test", businessId: "biz-1", businessName: "Test",
  currencyCode: "USD", role: "owner", industry: "retail" as const, businessType: null, industryConfig: getIndustryConfig("retail") }
const rec = mapRecommendationRow({
  id: "a6119351-50e1-4f94-a607-32f4bf3574fd", business_id: "biz-1", rule_id: "inventory-low", rule_version: "1",
  dedupe_key: "inventory:product-1", title: "Low stock", short_description: "Restock", category: "inventory",
  recommended_action: "Review reorder", reasoning: "Observed stock", priority: "high", priority_score: 80,
  confidence: null, potential_impact: "Prevent stockout", impact_value: null, estimated_effort: "low",
  affected_entities: [], evidence: { original: true }, status: "accepted", created_at: "2026-01-01",
  updated_at: "2026-01-01", last_evaluated_at: "2026-01-01",
})
const action = { id: "001796d4-7fdb-4ad8-a62e-8c9e2122dfe2", business_id: "biz-1",
  recommendation_id: rec.id, title: rec.title, description: rec.recommendedAction, domain: "inventory",
  action_type: "inventory_reorder", priority: "high", priority_score: 80, confidence: null,
  status: "pending_approval", approval_status: "pending", execution_status: "not_started", evidence: rec.legacyEvidence,
}
type Result = { data: unknown; error: { message: string; code?: string } | null }
let results: Record<string, Result>
let scopeResult: Result
let rpc: ReturnType<typeof vi.fn>
let from: ReturnType<typeof vi.fn>
let eq: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getWorkspaceContext).mockResolvedValue(context)
  vi.mocked(getWorkspaceData).mockResolvedValue({ context, rows: [], datasets: [] })
  vi.mocked(refreshRecommendations).mockResolvedValue({ success: true, data: { recommendations: [rec], overview: {
    totalActive: 1, criticalCount: 0, highCount: 1, inProgressCount: 0, acceptedCount: 1, completedCount: 0, needsReviewCount: 1,
  } } })
  results = {
    decision_scenarios: { data: [], error: null },
    autopilot_actions: { data: [action], error: null },
    autopilot_action_events: { data: [], error: null },
  }
  scopeResult = { data: { id: action.id }, error: null }
  eq = vi.fn().mockReturnThis()
  from = vi.fn((table: string) => Object.assign(Promise.resolve(results[table]), {
    select: vi.fn().mockReturnThis(), eq, order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockImplementation(() => Promise.resolve(scopeResult)),
  }))
  rpc = vi.fn().mockResolvedValue({ data: [action], error: null })
  vi.mocked(createClient).mockResolvedValue({
    from, rpc, auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: context.userId } }, error: null }) },
  } as unknown as Awaited<ReturnType<typeof createClient>>)
})

describe("Autopilot proposal application contract (mocked SQL)", () => {
  it("persists persisted recommendation references without spoofable scores, approval or synthetic IDs", async () => {
    const result = await generateAutopilotProposals()
    expect(refreshRecommendations).toHaveBeenCalledWith("biz-1")
    expect(getWorkspaceData).toHaveBeenCalledWith({ strict: true })
    expect(rpc).toHaveBeenCalledWith("propose_autopilot_actions", {
      p_business_id: "biz-1", p_proposals: [{ recommendation_id: rec.id, scenario_id: null, action_type: "inventory_reorder", simulation_parameters: null }],
    })
    expect(result).toMatchObject({ success: true, data: { actions: [expect.objectContaining({
      id: action.id, recommendationId: rec.id, status: "pending_approval", confidence: null, legacyEvidence: rec.legacyEvidence,
    })] } })
  })

  it("sends the same dedupe inputs on retries and uses authoritative returned IDs", async () => {
    const first = await generateAutopilotProposals()
    const second = await generateAutopilotProposals()
    expect(rpc.mock.calls[0]).toEqual(rpc.mock.calls[1])
    expect(first).toEqual(second)
  })

  it("does not propose when recommendation persistence fails", async () => {
    vi.mocked(refreshRecommendations).mockResolvedValue({ success: false, error: "Refresh failed" })
    expect(await generateAutopilotProposals()).toEqual({ success: false, error: "Refresh failed" })
    expect(rpc).not.toHaveBeenCalled()
  })

  it("propagates proposal RPC failures", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "Permission denied", code: "42501" } })
    expect(await generateAutopilotProposals()).toEqual({ success: false, error: "Permission denied", code: "42501" })
  })

  it("does not propose on unavailable scenario or workspace data", async () => {
    results.decision_scenarios = { data: null, error: { message: "Scenarios unavailable" } }
    expect(await generateAutopilotProposals()).toMatchObject({ success: false, error: "Scenarios unavailable" })
    vi.mocked(getWorkspaceData).mockRejectedValue(new Error("Inventory unavailable"))
    expect(await generateAutopilotProposals()).toEqual({ success: false, error: "Inventory unavailable" })
    expect(rpc).not.toHaveBeenCalled()
  })

  it("reports that persistence succeeded if the subsequent audit reload failed", async () => {
    results.autopilot_action_events = { data: null, error: { message: "Audit unavailable" } }
    expect(await generateAutopilotProposals()).toMatchObject({ success: false, error: expect.stringContaining("Proposals were persisted, but reloading failed") })
  })

  it("rejects explicit foreign workspace before evaluating or writing", async () => {
    expect(await generateAutopilotProposals("foreign")).toMatchObject({ success: false })
    expect(refreshRecommendations).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
  })

  it("checks active workspace ownership before governance mutation", async () => {
    scopeResult.data = null
    expect(await approveAction(action.id)).toMatchObject({ success: false, error: expect.stringContaining("access denied") })
    expect(eq).toHaveBeenCalledWith("business_id", "biz-1")
    expect(rpc).not.toHaveBeenCalled()
  })

  it.each(["owner", "admin"])("allows %s proposal generation", async (role) => {
    vi.mocked(getWorkspaceContext).mockResolvedValue({ ...context, role })
    expect(await generateAutopilotProposals()).toMatchObject({ success: true })
  })

  for (const [name, operation] of Object.entries({
    propose: () => generateAutopilotProposals(), approve: () => approveAction(action.id),
    reject: () => rejectAction(action.id), cancel: () => cancelAction(action.id),
    reopen: () => reopenAction(action.id), simulate: () => runSimulatedExecution(action.id),
  })) {
    it.each(["member", "viewer", "manager", "staff"])(`denies %s permission to ${name} before SQL`, async (role) => {
      vi.mocked(getWorkspaceContext).mockResolvedValue({ ...context, role })
      expect(await operation()).toMatchObject({ success: false, error: expect.stringContaining("Permission denied") })
      expect(from).not.toHaveBeenCalled()
      expect(rpc).not.toHaveBeenCalled()
    })
  }

  it.each(["member", "viewer"])("allows %s reads without writes", async (role) => {
    vi.mocked(getWorkspaceContext).mockResolvedValue({ ...context, role })
    expect(await getAutopilotData()).toMatchObject({ success: true })
    expect(rpc).not.toHaveBeenCalled()
  })
})
