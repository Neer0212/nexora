import { beforeEach, describe, expect, it, vi } from "vitest"
import { getRecommendations, refreshRecommendations, updateRecommendationStatus, getRecommendationLifecycleHistory } from "@/app/recommendations/actions"
import { mapRecommendationRow, serializeRecommendationEvaluation } from "@/lib/recommendations-persistence"
import { reconcileRecommendations } from "@/lib/recommendations-engine"
import * as engine from "@/lib/recommendations-engine"
import * as workspace from "@/lib/workspace-data"
import * as server from "@/lib/supabase/server"
import { getIndustryConfig } from "@/lib/industries"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/workspace-data", () => ({ getWorkspaceContext: vi.fn(), getWorkspaceData: vi.fn() }))
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }))

const context = { userId: "user-1", userEmail: "owner@example.test", businessId: "biz-1", businessName: "Test",
  currencyCode: "USD", role: "owner", industry: "retail" as const, businessType: null, industryConfig: getIndustryConfig("retail") }
const row = {
  id: "ea67058a-5d07-46fb-a129-aa0c62ae20ee", business_id: "biz-1", rule_id: "inventory-low", rule_version: "1",
  dedupe_key: "inventory:product-1", title: "Low stock", short_description: "Restock", category: "inventory",
  recommended_action: "Review reorder", reasoning: "Observed stock", priority: "high", priority_score: 80,
  confidence: null, potential_impact: "Prevent stockout", impact_value: null, estimated_effort: "low",
  affected_entities: [], evidence: { historical: { original: "unchanged" } }, status: "accepted",
  dismissed_reason: null, completed_notes: "User note", created_at: "2026-01-01", updated_at: "2026-02-01",
  last_evaluated_at: "2026-02-01", expires_at: null,
}
type DbResult = { data: unknown; error: { message: string; code?: string } | null }
let queryResult: DbResult
let scopeResult: DbResult
let rpc: ReturnType<typeof vi.fn>
let query: Record<string, ReturnType<typeof vi.fn>>
let from: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.restoreAllMocks()
  vi.mocked(workspace.getWorkspaceContext).mockResolvedValue(context)
  vi.mocked(workspace.getWorkspaceData).mockResolvedValue({ context, rows: [], datasets: [] })
  queryResult = { data: [row], error: null }
  scopeResult = { data: { id: row.id }, error: null }
  query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
    order: vi.fn().mockImplementation(() => Promise.resolve(queryResult)),
    maybeSingle: vi.fn().mockImplementation(() => Promise.resolve(scopeResult)),
  }
  from = vi.fn().mockReturnValue(query)
  rpc = vi.fn().mockResolvedValue({ data: row, error: null })
  vi.mocked(server.createClient).mockResolvedValue({ from, rpc } as unknown as Awaited<ReturnType<typeof server.createClient>>)
})

describe("Recommendation persistence: mocked application boundary (not PostgreSQL execution)", () => {
  it("returns persisted UUIDs, nullable confidence and original object evidence", async () => {
    const result = await getRecommendations()
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.recommendations[0]).toMatchObject({ id: row.id, confidence: null, evidence: [], legacyEvidence: row.evidence })
      expect(result.data.overview.totalActive).toBe(1)
    }
    expect(rpc).not.toHaveBeenCalled()
    expect(workspace.getWorkspaceData).not.toHaveBeenCalled()
  })

  it("does not generate or persist on an empty read", async () => {
    queryResult.data = []
    expect(await getRecommendations()).toMatchObject({ success: true, data: { recommendations: [] } })
    expect(rpc).not.toHaveBeenCalled()
    expect(workspace.getWorkspaceData).not.toHaveBeenCalled()
  })

  it("does not manufacture successful results after a database read failure", async () => {
    queryResult = { data: null, error: { message: "table unavailable", code: "42P01" } }
    expect(await getRecommendations()).toEqual({ success: false, error: "table unavailable", code: "42P01" })
    expect(workspace.getWorkspaceData).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
  })

  it.each(["read", "refresh", "transition", "history"])("rejects explicit foreign workspace in %s", async (operation) => {
    const result = operation === "read" ? await getRecommendations(undefined, "foreign") :
      operation === "refresh" ? await refreshRecommendations("foreign") :
      operation === "history" ? await getRecommendationLifecycleHistory(row.id, "foreign") :
      await updateRecommendationStatus({ recommendationId: row.id, newStatus: "completed", explicitBusinessId: "foreign" })
    expect(result).toMatchObject({ success: false, error: expect.stringContaining("Access denied") })
    expect(rpc).not.toHaveBeenCalled()
    expect(from).not.toHaveBeenCalled()
  })

  it("submits generated fields only and uses authoritative refreshed records", async () => {
    const fresh = { ...mapRecommendationRow(row), id: "synthetic", status: "completed" as const, completedNotes: "must not send" }
    vi.spyOn(engine, "evaluateAllRecommendations").mockReturnValue([fresh])
    rpc.mockResolvedValue({ data: [row], error: null })
    const result = await refreshRecommendations()
    expect(workspace.getWorkspaceData).toHaveBeenCalledWith({ strict: true })
    const [name, args] = rpc.mock.calls[0]
    expect(name).toBe("refresh_recommendations")
    expect(args.p_business_id).toBe(context.businessId)
    expect(args.p_recommendations[0]).toEqual(serializeRecommendationEvaluation(fresh))
    for (const field of ["id", "business_id", "status", "created_at", "updated_at", "dismissed_reason", "completed_notes"]) {
      expect(args.p_recommendations[0]).not.toHaveProperty(field)
    }
    expect(result).toMatchObject({ success: true, data: { recommendations: [expect.objectContaining({
      id: row.id, status: "accepted", completedNotes: "User note", confidence: null, legacyEvidence: row.evidence,
    })] } })
    expect(from).not.toHaveBeenCalled()
  })

  it("propagates failed refresh writes instead of returning synthetic records", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "permission denied", code: "42501" } })
    expect(await refreshRecommendations()).toEqual({ success: false, error: "permission denied", code: "42501" })
  })

  it("rejects malformed refresh responses", async () => {
    rpc.mockResolvedValue({ data: null, error: null })
    expect(await refreshRecommendations()).toMatchObject({ success: false, error: expect.stringContaining("no records") })
  })

  it("fails generation before persistence when operational inputs are unavailable", async () => {
    vi.mocked(workspace.getWorkspaceData).mockRejectedValue(new Error("Inventory unavailable"))
    expect(await refreshRecommendations()).toEqual({ success: false, error: "Inventory unavailable" })
    expect(rpc).not.toHaveBeenCalled()
  })

  it("rejects a workspace switch while loading source data", async () => {
    vi.mocked(workspace.getWorkspaceData).mockResolvedValue({ context: { ...context, businessId: "foreign" }, rows: [], datasets: [] })
    expect(await refreshRecommendations()).toMatchObject({ success: false, error: expect.stringContaining("Workspace changed") })
    expect(rpc).not.toHaveBeenCalled()
  })

  it.each(["accepted", "in_progress", "dismissed", "completed"] as const)("delegates %s to atomic RPC without actor/from-state spoofing", async (newStatus) => {
    rpc.mockResolvedValue({ data: { ...row, status: newStatus }, error: null })
    const input = { recommendationId: row.id, newStatus, notes: "Operator notes", actorId: "spoofed", fromStatus: "spoofed" }
    expect(await updateRecommendationStatus(input)).toMatchObject({ success: true, data: { status: newStatus } })
    expect(query.eq).toHaveBeenCalledWith("business_id", context.businessId)
    expect(rpc).toHaveBeenCalledWith("transition_recommendation_status", {
      p_recommendation_id: row.id, p_new_status: newStatus, p_notes: "Operator notes",
    })
    expect(from).toHaveBeenCalledTimes(1)
    expect(from).not.toHaveBeenCalledWith("recommendation_lifecycle_events")
  })

  it.each(["Invalid status transition", "Already in status", "Audit event insertion failed", "Permission denied"])("propagates SQL rejection: %s", async (message) => {
    rpc.mockResolvedValue({ data: null, error: { message, code: "P0001" } })
    expect(await updateRecommendationStatus({ recommendationId: row.id, newStatus: "completed" })).toEqual({ success: false, error: message, code: "P0001" })
    expect(from).toHaveBeenCalledTimes(1)
  })

  it("denies IDs outside the active workspace before invoking a mutation", async () => {
    scopeResult.data = null
    expect(await updateRecommendationStatus({ recommendationId: row.id, newStatus: "accepted" })).toMatchObject({ success: false })
    expect(rpc).not.toHaveBeenCalled()
  })

  it("propagates scope lookup errors and missing transition results", async () => {
    scopeResult.error = { message: "lookup failed" }
    expect(await updateRecommendationStatus({ recommendationId: row.id, newStatus: "accepted" })).toMatchObject({ success: false, error: "lookup failed" })
    expect(rpc).not.toHaveBeenCalled()
    scopeResult.error = null
    rpc.mockResolvedValue({ data: null, error: null })
    expect(await updateRecommendationStatus({ recommendationId: row.id, newStatus: "accepted" })).toMatchObject({ success: false, error: expect.stringContaining("no record") })
  })

  it("requires the RPC in every environment", async () => {
    vi.mocked(server.createClient).mockResolvedValue({ from } as unknown as Awaited<ReturnType<typeof server.createClient>>)
    expect(await updateRecommendationStatus({ recommendationId: row.id, newStatus: "accepted" })).toMatchObject({ success: false, error: expect.stringContaining("RPC is unavailable") })
    expect(from).not.toHaveBeenCalled()
  })

  it("surfaces history query failure and preserves recorded audit actor", async () => {
    queryResult = { data: null, error: { message: "audit unavailable" } }
    expect(await getRecommendationLifecycleHistory(row.id)).toMatchObject({ success: false, error: "audit unavailable" })
    queryResult = { data: [{ id: "event-1", recommendation_id: row.id, business_id: "biz-1", from_status: "pending", to_status: "accepted", actor_id: "actor-1", created_at: "2026-01-01" }], error: null }
    expect(await getRecommendationLifecycleHistory(row.id)).toMatchObject({ success: true, data: [expect.objectContaining({ actorId: "actor-1" })] })
  })

  it.each(["member", "viewer", "manager", "staff"])("denies %s governance writes before SQL", async (role) => {
    vi.mocked(workspace.getWorkspaceContext).mockResolvedValue({ ...context, role })
    expect(await refreshRecommendations()).toMatchObject({ success: false, error: expect.stringContaining("Permission denied") })
    expect(await updateRecommendationStatus({ recommendationId: row.id, newStatus: "accepted" })).toMatchObject({ success: false })
    expect(rpc).not.toHaveBeenCalled()
    expect(from).not.toHaveBeenCalled()
  })

  it.each(["owner", "admin"])("allows %s to request refresh", async (role) => {
    vi.mocked(workspace.getWorkspaceContext).mockResolvedValue({ ...context, role })
    rpc.mockResolvedValue({ data: [], error: null })
    expect(await refreshRecommendations()).toMatchObject({ success: true })
  })

  it("propagates authentication errors without SQL access", async () => {
    vi.mocked(workspace.getWorkspaceContext).mockRejectedValue(new Error("AUTH_REQUIRED"))
    expect(await getRecommendations()).toEqual({ success: false, error: "AUTH_REQUIRED" })
    expect(await refreshRecommendations()).toEqual({ success: false, error: "AUTH_REQUIRED" })
    expect(from).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
  })

  it("round-trips empty and nested historical evidence objects without inventing confidence", () => {
    for (const evidence of [{}, row.evidence]) {
      const record = mapRecommendationRow({ ...row, evidence })
      expect(serializeRecommendationEvaluation(record).evidence).toEqual(evidence)
      expect(record.confidence).toBeNull()
    }
  })

  it("reconciliation preserves historical evidence, null confidence and unmatched pending rows", () => {
    const persisted = mapRecommendationRow(row)
    const pending = { ...persisted, id: "pending", dedupeKey: "other", status: "pending" as const }
    const refreshed = { ...persisted, id: "fresh", confidence: 90, legacyEvidence: null, completedNotes: null }
    const result = reconcileRecommendations([persisted, pending], [refreshed])
    expect(result).toContainEqual(expect.objectContaining({ id: persisted.id, confidence: null, legacyEvidence: row.evidence, completedNotes: "User note" }))
    expect(result).toContainEqual(pending)
  })
})

describe("Generated financial serialization", () => {
  it("normalizes fresh calculated money to the database scale without modifying historical source objects", () => {
    const record = { ...mapRecommendationRow(row), impactValue: 0.1 + 0.2 }
    expect(serializeRecommendationEvaluation(record).impact_value).toBe(0.3)
    expect(record.impactValue).toBe(0.1 + 0.2)
    expect(serializeRecommendationEvaluation(record).evidence).toBe(record.legacyEvidence)
    expect(() => serializeRecommendationEvaluation({ ...record, impactValue: Infinity })).toThrow("invalid numeric")
  })
})
