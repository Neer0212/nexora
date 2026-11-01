/**
 * Tests for Nexora Recommendations Server Actions & Persistence (Phase 3E)
 */

import { describe, it, expect, vi, beforeEach } from "vitest"
import {
  getRecommendations,
  updateRecommendationStatus,
  getRecommendationLifecycleHistory,
} from "@/app/simulator/../recommendations/actions"
import * as workspaceDataModule from "@/lib/workspace-data"
import * as supabaseServerModule from "@/lib/supabase/server"

type MockWorkspaceContext = Awaited<ReturnType<typeof workspaceDataModule.getWorkspaceContext>>
type MockWorkspaceData = Awaited<ReturnType<typeof workspaceDataModule.getWorkspaceData>>
type MockSupabaseClient = Awaited<ReturnType<typeof supabaseServerModule.createClient>>

// Mock next/cache
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}))

describe("Phase 3E — Recommendations Server Actions", () => {
  const mockContext = {
    userId: "user-1",
    userEmail: "owner@acme.com",
    businessId: "biz-1",
    businessName: "Acme Coffee",
    currencyCode: "USD",
    role: "owner",
    industry: "general_retail" as const,
    businessType: null,
    industryConfig: {
      id: "general_retail" as const,
      name: "Retail",
      shortName: "Retail",
      navigation: {
        operationsLabel: "Operations",
        operationsItems: [],
      },
    },
  }

  const mockWsData = {
    context: mockContext,
    datasets: [],
    rows: [],
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext as unknown as MockWorkspaceContext)
    vi.spyOn(workspaceDataModule, "getWorkspaceData").mockResolvedValue(mockWsData as unknown as MockWorkspaceData)
  })

  it("denies access when requesting another business's workspace", async () => {
    const res = await getRecommendations(undefined, "other-biz-id")
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Access denied")
    }
  })

  it("evaluates and returns recommendations when database is initialized", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({
              data: [
                {
                  id: "rec-1",
                  business_id: "biz-1",
                  rule_id: "RULE_INVENTORY_STOCKOUT_RISK_V1",
                  rule_version: "1.0.0",
                  dedupe_key: "RULE_INVENTORY_STOCKOUT_RISK_V1:prod:p1",
                  title: "Urgent Reorder Required: Espresso",
                  short_description: "3 days runway",
                  category: "inventory",
                  recommended_action: "Order 50 units",
                  reasoning: "High velocity",
                  priority: "critical",
                  priority_score: 85,
                  confidence: 95,
                  potential_impact: "Avoid lost sales",
                  impact_value: 2500,
                  estimated_effort: "low",
                  affected_entities: [],
                  evidence: [],
                  status: "pending",
                  created_at: "2026-10-31T00:00:00Z",
                  updated_at: "2026-10-31T00:00:00Z",
                  last_evaluated_at: "2026-10-31T00:00:00Z",
                },
              ],
              error: null,
            }),
          }),
        }),
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

    const res = await getRecommendations()
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.recommendations).toHaveLength(1)
      expect(res.data.recommendations[0].title).toBe("Urgent Reorder Required: Espresso")
      expect(res.data.overview.criticalCount).toBe(1)
      expect(res.data.overview.totalActive).toBe(1)
    }
  })

  it("rejects invalid status transitions", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: "rec-1",
                  business_id: "biz-1",
                  status: "pending",
                },
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

    // Cannot transition directly from 'pending' to 'completed' without accepting or in_progress
    const res = await updateRecommendationStatus({
      recommendationId: "rec-1",
      newStatus: "completed",
    })

    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Invalid status transition")
    }
  })

  it("updates status and creates an audit lifecycle event on valid transition", async () => {
    const updateSpy = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: {
                id: "rec-1",
                business_id: "biz-1",
                rule_id: "RULE_INVENTORY_STOCKOUT_RISK_V1",
                rule_version: "1.0.0",
                dedupe_key: "RULE_INVENTORY_STOCKOUT_RISK_V1:prod:p1",
                title: "Urgent Reorder Required: Espresso",
                short_description: "3 days runway",
                category: "inventory",
                recommended_action: "Order 50 units",
                reasoning: "High velocity",
                priority: "critical",
                priority_score: 85,
                confidence: 95,
                potential_impact: "Avoid lost sales",
                impact_value: 2500,
                estimated_effort: "low",
                affected_entities: [],
                evidence: [],
                status: "accepted",
                created_at: "2026-10-31T00:00:00Z",
                updated_at: "2026-10-31T01:00:00Z",
                last_evaluated_at: "2026-10-31T00:00:00Z",
              },
              error: null,
            }),
          }),
        }),
      }),
    })

    const insertEventSpy = vi.fn().mockResolvedValue({ error: null })

    const mockSupabase = {
      from: vi.fn((table: string) => {
        if (table === "recommendations") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: "rec-1",
                      business_id: "biz-1",
                      status: "pending",
                    },
                    error: null,
                  }),
                }),
              }),
            }),
            update: updateSpy,
          }
        }
        if (table === "recommendation_lifecycle_events") {
          return {
            insert: insertEventSpy,
          }
        }
        return {}
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

    const res = await updateRecommendationStatus({
      recommendationId: "rec-1",
      newStatus: "accepted",
      notes: "Reviewed and approved by owner",
    })

    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.status).toBe("accepted")
    }
    expect(insertEventSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        recommendation_id: "rec-1",
        from_status: "pending",
        to_status: "accepted",
        notes: "Reviewed and approved by owner",
      })
    )
  })

  it("fetches lifecycle history for a recommendation", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: "event-1",
                    recommendation_id: "rec-1",
                    business_id: "biz-1",
                    from_status: "pending",
                    to_status: "accepted",
                    actor_id: "user-1",
                    notes: "Authorized for execution",
                    created_at: "2026-10-31T01:00:00Z",
                  },
                ],
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

    const res = await getRecommendationLifecycleHistory("rec-1")
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data).toHaveLength(1)
      expect(res.data[0].toStatus).toBe("accepted")
      expect(res.data[0].notes).toBe("Authorized for execution")
    }
  })

  it("rejects invalid transition from dismissed directly to in_progress", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: "rec-dismissed",
                  business_id: "biz-1",
                  status: "dismissed",
                },
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

    const res = await updateRecommendationStatus({
      recommendationId: "rec-dismissed",
      newStatus: "in_progress",
    })

    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Invalid status transition")
    }
  })

  it("rejects updating recommendation when explicit business ID does not match active workspace", async () => {
    const res = await updateRecommendationStatus({
      recommendationId: "rec-1",
      newStatus: "accepted",
      explicitBusinessId: "foreign-biz-999",
    })

    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Access denied")
    }
  })

  it("returns not found error when recommendation does not exist in business workspace", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: null,
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

    const res = await updateRecommendationStatus({
      recommendationId: "rec-missing",
      newStatus: "accepted",
    })

    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Recommendation not found or access denied")
    }
  })

  it("enforces that actor_id in lifecycle event is server-authoritative from context and cannot be spoofed", async () => {
    const insertEventSpy = vi.fn().mockResolvedValue({ error: null })
    const updateSpy = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: {
                id: "rec-1",
                business_id: "biz-1",
                status: "in_progress",
              },
              error: null,
            }),
          }),
        }),
      }),
    })

    const mockSupabase = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "recommendations") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: "rec-1",
                      business_id: "biz-1",
                      status: "accepted",
                    },
                    error: null,
                  }),
                }),
              }),
            }),
            update: updateSpy,
          }
        }
        if (table === "recommendation_lifecycle_events") {
          return {
            insert: insertEventSpy,
          }
        }
        return {}
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

    const res = await updateRecommendationStatus({
      recommendationId: "rec-1",
      newStatus: "in_progress",
      notes: "Starting implementation",
    })

    expect(res.success).toBe(true)
    // Server Action MUST bind actor_id strictly to mockContext.userId ("user-1")
    expect(insertEventSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        recommendation_id: "rec-1",
        business_id: "biz-1",
        actor_id: "user-1",
        from_status: "accepted",
        to_status: "in_progress",
      })
    )
  })

  it("rejects fabricated transition from completed to dismissed", async () => {
    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: "rec-done",
                  business_id: "biz-1",
                  status: "completed",
                },
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

    const res = await updateRecommendationStatus({
      recommendationId: "rec-done",
      newStatus: "dismissed",
    })

    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Invalid status transition")
    }
  })
})
