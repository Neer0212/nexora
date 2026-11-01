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

  describe("Phase 3E — Lifecycle Audit Event Integrity & Database Transition Security", () => {
    it("prevents fabricated from_status by delegating state transition to database RPC with row-locked old status", async () => {
      const rpcSpy = vi.fn().mockResolvedValue({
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
      })

      const mockSupabase = {
        rpc: rpcSpy,
      }

      vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

      // Caller attempts to transition status; cannot supply or forge from_status
      const res = await updateRecommendationStatus({
        recommendationId: "rec-1",
        newStatus: "accepted",
        notes: "Approved plan",
      })

      expect(res.success).toBe(true)
      // RPC only accepts recommendation ID, new status, and notes. from_status is strictly row-locked in DB.
      expect(rpcSpy).toHaveBeenCalledWith("transition_recommendation_status", {
        p_recommendation_id: "rec-1",
        p_new_status: "accepted",
        p_notes: "Approved plan",
      })
    })

    it("rejects transition when to_status matches current status (no state transition occurred)", async () => {
      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: "rec-pending",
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

      // Attempting to transition from pending to pending
      const res = await updateRecommendationStatus({
        recommendationId: "rec-pending",
        newStatus: "pending",
      })

      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toContain('already in status "pending"')
      }
    })

    it("prevents actor spoofing by strictly deriving actor from authenticated session context", async () => {
      const insertEventSpy = vi.fn().mockResolvedValue({ error: null })
      const updateSpy = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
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
      })

      expect(res.success).toBe(true)
      // Actor ID must equal mockContext.userId ("user-1"), never client-provided spoof
      expect(insertEventSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          actor_id: "user-1",
        })
      )
    })

    it("rejects cross-business transition when database RPC reports workspace boundary denial", async () => {
      const rpcSpy = vi.fn().mockResolvedValue({
        data: null,
        error: { message: "Access denied to recommendation workspace." },
      })

      const mockSupabase = {
        rpc: rpcSpy,
      }

      vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

      const res = await updateRecommendationStatus({
        recommendationId: "rec-foreign-1",
        newStatus: "accepted",
      })

      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toBe("Access denied to recommendation workspace.")
      }
    })

    it("rejects invalid status transitions in the state machine (e.g. completed directly to dismissed)", async () => {
      const rpcSpy = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Invalid status transition from "completed" to "dismissed".' },
      })

      const mockSupabase = {
        rpc: rpcSpy,
      }

      vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

      const res = await updateRecommendationStatus({
        recommendationId: "rec-completed-1",
        newStatus: "dismissed",
      })

      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toContain('Invalid status transition from "completed" to "dismissed"')
      }
    })

    it("executes valid transition atomically and creates exactly one corresponding lifecycle event", async () => {
      let rpcCallCount = 0
      const rpcSpy = vi.fn().mockImplementation(() => {
        rpcCallCount++
        return Promise.resolve({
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
            status: "in_progress",
            created_at: "2026-10-31T00:00:00Z",
            updated_at: "2026-10-31T02:00:00Z",
            last_evaluated_at: "2026-10-31T00:00:00Z",
          },
          error: null,
        })
      })

      const mockSupabase = {
        rpc: rpcSpy,
      }

      vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

      const res = await updateRecommendationStatus({
        recommendationId: "rec-1",
        newStatus: "in_progress",
        notes: "Work started on purchase order",
      })

      expect(res.success).toBe(true)
      expect(rpcCallCount).toBe(1)
      if (res.success) {
        expect(res.data.status).toBe("in_progress")
      }
    })

    it("rejects concurrent or repeated transitions when current state has already moved", async () => {
      const rpcSpy = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Recommendation is already in status "accepted". No state transition occurred.' },
      })

      const mockSupabase = {
        rpc: rpcSpy,
      }

      vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

      const res = await updateRecommendationStatus({
        recommendationId: "rec-1",
        newStatus: "accepted",
      })

      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toContain('Recommendation is already in status "accepted"')
      }
    })

    it("reverts recommendation status update if lifecycle event insertion fails (guaranteeing transaction atomicity)", async () => {
      const revertSpy = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ data: null, error: null }),
        }),
      })

      const updateSpy = vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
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
      })

      const insertEventSpy = vi.fn().mockResolvedValue({
        data: null,
        error: { message: "violates foreign key constraint recommendation_lifecycle_events_rec_biz_fkey" },
      })

      let updateCalls = 0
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
                        status: "pending",
                      },
                      error: null,
                    }),
                  }),
                }),
              }),
              update: (...args: unknown[]) => {
                updateCalls++
                if (updateCalls === 1) {
                  return updateSpy(...args)
                }
                return revertSpy(...args)
              },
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
      })

      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toContain("Failed to record lifecycle audit event")
        expect(res.error).toContain("Status update reverted")
      }
      // Revert update was executed to restore previous status ('pending')
      expect(revertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "pending",
        })
      )
    })
  })

  describe("Phase 3E — RPC Privilege & Status-Guard Security Audit", () => {
    it("rejects direct status update when RPC is unavailable in production (prevents silent non-atomic fallback)", async () => {
      const originalNodeEnv = process.env.NODE_ENV
      try {
        // @ts-expect-error mutating NODE_ENV for test
        process.env.NODE_ENV = "production"

        const mockSupabase = {
          from: vi.fn(),
          // rpc is completely absent
        }

        vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

        const res = await updateRecommendationStatus({
          recommendationId: "rec-1",
          newStatus: "accepted",
        })

        expect(res.success).toBe(false)
        if (!res.success) {
          expect(res.error).toContain("Database transition RPC is unavailable")
        }
      } finally {
        // @ts-expect-error restoring NODE_ENV
        process.env.NODE_ENV = originalNodeEnv
      }
    })

    it("surfaces database-level permission denied error if unauthorized role attempts RPC execution", async () => {
      const mockSupabase = {
        rpc: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "permission denied for function transition_recommendation_status" },
        }),
      }

      vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

      const res = await updateRecommendationStatus({
        recommendationId: "rec-1",
        newStatus: "accepted",
      })

      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toBe("permission denied for function transition_recommendation_status")
      }
    })

    it("surfaces database-level authentication required error for unauthenticated RPC execution", async () => {
      const mockSupabase = {
        rpc: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "Authentication required." },
        }),
      }

      vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(mockSupabase as unknown as MockSupabaseClient)

      const res = await updateRecommendationStatus({
        recommendationId: "rec-1",
        newStatus: "accepted",
      })

      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error).toBe("Authentication required.")
      }
    })

    it("verifies static SQL migration 0018 schema grants, execution privileges, search_path, and immutability guards", async () => {
      const fs = await import("fs")
      const path = await import("path")
      const migrationSql = fs.readFileSync(
        path.join(process.cwd(), "supabase/migrations/0018_recommendations.sql"),
        "utf8"
      )

      // 1. Verify search_path is safe and fixed
      expect(migrationSql).toContain("SET search_path = pg_catalog, public, pg_temp")

      // 2. Verify EXECUTE privilege is revoked from PUBLIC and anon, granted only to authenticated
      expect(migrationSql).toMatch(
        /REVOKE ALL ON FUNCTION public\.transition_recommendation_status\([^)]*\) FROM PUBLIC;/
      )
      expect(migrationSql).toMatch(
        /REVOKE ALL ON FUNCTION public\.transition_recommendation_status\([^)]*\) FROM anon;/
      )
      expect(migrationSql).toMatch(
        /GRANT EXECUTE ON FUNCTION public\.transition_recommendation_status\([^)]*\) TO authenticated;/
      )

      // 3. Verify status, dismissed_reason, and completed_notes are excluded from direct UPDATE grants
      const grantUpdateMatch = migrationSql.match(/GRANT UPDATE \(([\s\S]*?)\) ON public\.recommendations TO authenticated;/i)
      expect(grantUpdateMatch).toBeTruthy()
      if (grantUpdateMatch) {
        const grantedColumns = grantUpdateMatch[1]
          .split(",")
          .map((c) => c.trim().toLowerCase())
        expect(grantedColumns).not.toContain("status")
        expect(grantedColumns).not.toContain("dismissed_reason")
        expect(grantedColumns).not.toContain("completed_notes")
        expect(grantedColumns).toContain("title")
        expect(grantedColumns).toContain("priority_score")
      }

      // 4. Verify immutability trigger blocks direct updates by authenticated/anon roles
      expect(migrationSql).toContain("current_user IN ('authenticated', 'anon')")
      expect(migrationSql).toContain("Recommendation status and lifecycle notes cannot be updated directly")

      // 5. Verify immutability trigger checks transaction session guard
      expect(migrationSql).toContain("current_setting('nexora.allow_status_update', true)")

      // 6. Verify transition function resets the guard immediately after updating
      expect(migrationSql).toContain("set_config('nexora.allow_status_update', 'false', true)")
    })
  })
})
