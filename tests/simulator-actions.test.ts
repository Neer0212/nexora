/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * tests/simulator-actions.test.ts
 *
 * Comprehensive unit and security tests for Nexora Decision Simulator Persistence & Server Actions (Phase 3D.3).
 *
 * Covers:
 * 1. Persistence Operations:
 *    - Create scenario (captures baseline, applies default/custom assumptions)
 *    - Retrieve scenarios (hydrates and recalculates projections)
 *    - Update scenario (updates name/assumptions, preserves frozen baseline)
 *    - Duplicate scenario (creates independent record, copies baseline and assumptions, does not mutate original)
 *    - Delete scenario (deletes only authorized scenario, does not touch operational records)
 *
 * 2. Validation & Edge Cases:
 *    - Empty, missing, or overly long scenario names
 *    - Invalid assumptions bounds
 *    - Unavailable baseline propagation
 *    - Malformed stored snapshot handling
 *
 * 3. Security & Multi-Tenant Isolation:
 *    - Unauthenticated access rejection (AUTH_REQUIRED)
 *    - Missing business membership rejection (BUSINESS_REQUIRED)
 *    - Cross-workspace read isolation (User in Biz A cannot read Biz B scenario)
 *    - Cross-workspace update isolation (User in Biz A cannot update Biz B scenario)
 *    - Cross-workspace delete isolation (User in Biz A cannot delete Biz B scenario)
 *    - Mutation immunity: baseline_snapshot cannot be overwritten via updateScenario
 *    - Ownership immunity: business_id cannot be reassigned via updateScenario
 */

import { describe, it, expect, vi, beforeEach } from "vitest"
import type { StoredBaselineSnapshot, DecisionScenarioRecord } from "../src/app/simulator/types"
import { SIMULATOR_MODEL_VERSION } from "../src/lib/simulator-calc"

// ---------------------------------------------------------------------------
// Supabase Mock Setup
// ---------------------------------------------------------------------------

let mockUser: { id: string; email: string } | null = { id: "user-1", email: "ceo@biz-a.com" }
let mockMemberships: Array<{ business_id: string; role: string }> = [{ business_id: "biz-a", role: "owner" }]
let mockBusiness: { id: string; name: string; currency_code: string } | null = {
  id: "biz-a",
  name: "Business Alpha",
  currency_code: "USD",
}

// In-memory scenario storage for testing persistence semantics
let inMemoryScenarios: DecisionScenarioRecord[] = []
let inMemoryOrders: Array<{ id: string; business_id: string; total_amount: number; order_date: string; status: string }> = []
let inMemoryOrderItems: Array<{ product_id: string; product_name_snapshot: string; quantity: number; total_amount: number; order: { business_id: string; status: string; order_date: string } }> = []
let inMemoryProducts: Array<{ id: string; business_id: string; name: string; unit_cost: number | null; stock_quantity: number | null }> = []
let inMemoryExpenses: Array<{ id: string; business_id: string; amount: number; expense_date: string }> = []
let mockOrdersError: { message: string } | null = null

function createSampleBaselineSnapshot(): StoredBaselineSnapshot {
  return {
    period: "trailing_30d",
    windowStart: "2026-10-01",
    windowEnd: "2026-10-31",
    snapshotCreatedAt: "2026-10-31T12:00:00Z",
    currencyCode: "USD",
    baseline: {
      grossSales: 50000,
      returns: 2000,
      unitsSold: 1000,
      operatingExpenses: 15000,
      products: [
        {
          productId: "prod-1",
          productName: "Product 1",
          baselineUnitsSold: 1000,
          currentProductUnitCost: 20,
          currentStock: 1500,
        },
      ],
      currencyCode: "USD",
    },
    sourceAvailability: {
      grossSales: "available",
      returns: "available",
      unitsSold: "available",
      operatingExpenses: "available",
      products: "available",
    },
  }
}

// Chainable mock builder
const createMockSupabase = () => {
  return {
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: mockUser },
        error: null,
      })),
    },
    from: vi.fn((table: string) => {
      let filterBusinessId: string | null = null
      let filterId: string | null = null
      let updatePayload: Record<string, unknown> | null = null

      const queryBuilder: any = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn((col: string, val: string) => {
          if (col === "business_id" || col === "order.business_id") filterBusinessId = val
          if (col === "id") filterId = val
          return queryBuilder
        }),
        not: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        lte: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        single: vi.fn(async () => {
          if (table === "business_users") {
            const found = mockMemberships.find((m) => !filterBusinessId || m.business_id === filterBusinessId)
            if (found) {
              return { data: found, error: null }
            }
            return { data: null, error: { message: "No membership found" } }
          }
          if (table === "businesses") {
            if (mockBusiness && (!filterBusinessId || mockBusiness.id === filterBusinessId)) {
              return { data: mockBusiness, error: null }
            }
            return { data: null, error: { message: "Business not found" } }
          }
          if (table === "decision_scenarios") {
            const found = inMemoryScenarios.find(
              (s) => s.id === filterId && (!filterBusinessId || s.business_id === filterBusinessId)
            )
            return { data: found || null, error: found ? null : { message: "Not found", code: "PGRST116" } }
          }
          return { data: null, error: null }
        }),
        maybeSingle: vi.fn(async () => {
          if (table === "business_users") {
            const found = mockMemberships.find((m) => !filterBusinessId || m.business_id === filterBusinessId)
            return { data: found || null, error: null }
          }
          return { data: null, error: null }
        }),
        insert: vi.fn((payload: any) => {
          const record: DecisionScenarioRecord = {
            id: `scenario-${inMemoryScenarios.length + 1}`,
            business_id: payload.business_id,
            name: payload.name,
            description: payload.description || null,
            baseline_period: payload.baseline_period || "trailing_30d",
            baseline_snapshot: payload.baseline_snapshot,
            assumptions: payload.assumptions,
            model_version: payload.model_version,
            created_by: payload.created_by,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }
          inMemoryScenarios.push(record)
          return {
            select: vi.fn().mockReturnThis(),
            single: vi.fn(async () => ({ data: record, error: null })),
          }
        }),
        update: vi.fn((payload: any) => {
          updatePayload = payload
          return {
            eq: vi.fn((col1: string, val1: string) => {
              if (col1 === "id") filterId = val1
              if (col1 === "business_id") filterBusinessId = val1
              return {
                eq: vi.fn((col2: string, val2: string) => {
                  if (col2 === "id") filterId = val2
                  if (col2 === "business_id") filterBusinessId = val2
                  return {
                    select: vi.fn().mockReturnThis(),
                    single: vi.fn(async () => {
                      const idx = inMemoryScenarios.findIndex(
                        (s) => s.id === filterId && (!filterBusinessId || s.business_id === filterBusinessId)
                      )
                      if (idx === -1) return { data: null, error: { message: "Not found" } }
                      inMemoryScenarios[idx] = {
                        ...inMemoryScenarios[idx],
                        ...updatePayload,
                        updated_at: new Date().toISOString(),
                      }
                      return { data: inMemoryScenarios[idx], error: null }
                    }),
                  }
                }),
                select: vi.fn().mockReturnThis(),
                single: vi.fn(async () => {
                  const idx = inMemoryScenarios.findIndex(
                    (s) => s.id === filterId && (!filterBusinessId || s.business_id === filterBusinessId)
                  )
                  if (idx === -1) return { data: null, error: { message: "Not found" } }
                  inMemoryScenarios[idx] = {
                    ...inMemoryScenarios[idx],
                    ...updatePayload,
                    updated_at: new Date().toISOString(),
                  }
                  return { data: inMemoryScenarios[idx], error: null }
                }),
              }
            }),
          }
        }),
        delete: vi.fn(() => {
          return {
            eq: vi.fn((col1: string, val1: string) => {
              if (col1 === "id") filterId = val1
              if (col1 === "business_id") filterBusinessId = val1
              return {
                eq: vi.fn(async (col2: string, val2: string) => {
                  if (col2 === "id") filterId = val2
                  if (col2 === "business_id") filterBusinessId = val2
                  inMemoryScenarios = inMemoryScenarios.filter(
                    (s) => !(s.id === filterId && s.business_id === filterBusinessId)
                  )
                  return { error: null }
                }),
              }
            }),
          }
        }),
      }

      // Default resolution for select queries
      const resolveQuery = async () => {
        if (table === "business_users") {
          return {
            data: mockMemberships.filter((m) => !filterBusinessId || m.business_id === filterBusinessId),
            error: null,
          }
        }
        if (table === "orders") {
          if (mockOrdersError) {
            return { data: null, error: mockOrdersError }
          }
          return {
            data: inMemoryOrders.filter((o) => !filterBusinessId || o.business_id === filterBusinessId),
            error: null,
          }
        }
        if (table === "order_items") {
          return {
            data: inMemoryOrderItems.filter(
              (i) => !filterBusinessId || i.order.business_id === filterBusinessId
            ),
            error: null,
          }
        }
        if (table === "products") {
          return {
            data: inMemoryProducts.filter((p) => !filterBusinessId || p.business_id === filterBusinessId),
            error: null,
          }
        }
        if (table === "expenses") {
          return {
            data: inMemoryExpenses.filter((e) => !filterBusinessId || e.business_id === filterBusinessId),
            error: null,
          }
        }
        if (table === "decision_scenarios") {
          return {
            data: inMemoryScenarios.filter((s) => !filterBusinessId || s.business_id === filterBusinessId),
            error: null,
          }
        }
        return { data: [], error: null }
      }

      queryBuilder.then = (onfulfilled: any) => resolveQuery().then(onfulfilled)
      return queryBuilder
    }),
  }
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => createMockSupabase()),
}))

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}))

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Phase 3D.3 — Scenario Persistence, RLS & Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = { id: "user-1", email: "ceo@biz-a.com" }
    mockMemberships = [{ business_id: "biz-a", role: "owner" }]
    mockBusiness = { id: "biz-a", name: "Business Alpha", currency_code: "USD" }

    inMemoryScenarios = []
    inMemoryOrders = [
      { id: "o1", business_id: "biz-a", total_amount: 1000, order_date: "2026-10-15", status: "confirmed" },
      { id: "o2", business_id: "biz-a", total_amount: -50, order_date: "2026-10-16", status: "returned" },
    ]
    inMemoryOrderItems = [
      {
        product_id: "prod-1",
        product_name_snapshot: "Widget",
        quantity: 10,
        total_amount: 1000,
        order: { business_id: "biz-a", status: "confirmed", order_date: "2026-10-15" },
      },
    ]
    inMemoryProducts = [
      { id: "prod-1", business_id: "biz-a", name: "Widget", unit_cost: 40, stock_quantity: 50 },
    ]
    inMemoryExpenses = [
      { id: "e1", business_id: "biz-a", amount: 200, expense_date: "2026-10-10" },
    ]
  })

  // ── 1. Persistence Operations ───────────────────────────────────────────────

  it("1. creates a scenario, capturing server-side baseline and calculating projections", async () => {
    const { createScenario } = await import("../src/app/simulator/actions")

    const result = await createScenario({
      name: "Q4 Growth Strategy",
      description: "Model +10% price and +5% volume",
      assumptions: {
        priceDelta: 0.10,
        volumeDelta: 0.05,
      },
    })

    expect(result.success).toBe(true)
    if (!result.success) return

    expect(result.data.name).toBe("Q4 Growth Strategy")
    expect(result.data.business_id).toBe("biz-a")
    expect(result.data.created_by).toBe("user-1")
    expect(result.data.baseline_period).toBe("trailing_30d")
    expect(result.data.model_version).toBe(SIMULATOR_MODEL_VERSION)

    // Baseline captured on server
    expect(result.data.baseline_snapshot.baseline.grossSales).toBe(1000)
    expect(result.data.baseline_snapshot.baseline.returns).toBe(50)
    expect(result.data.baseline_snapshot.baseline.unitsSold).toBe(10)
    expect(result.data.baseline_snapshot.baseline.operatingExpenses).toBe(200)

    // Projection dynamically calculated
    expect(result.data.calculation.projected.grossSales.status).toBe("available")
    expect(result.data.calculation.projected.unitsSold.status).toBe("available")
    expect(result.data.calculation.deltas.grossSales.status).toBe("available")
  })

  it("2. retrieves scenarios and recalculates projections from frozen snapshots", async () => {
    const { getScenarios } = await import("../src/app/simulator/actions")

    // Seed in-memory scenario
    inMemoryScenarios.push({
      id: "sc-1",
      business_id: "biz-a",
      name: "Base Model",
      description: null,
      baseline_period: "trailing_30d",
      baseline_snapshot: createSampleBaselineSnapshot(),
      assumptions: { priceDelta: 0.05, volumeDelta: 0, unitCostDelta: 0, expenseDelta: 0 },
      model_version: SIMULATOR_MODEL_VERSION,
      created_by: "user-1",
      created_at: "2026-10-31T00:00:00Z",
      updated_at: "2026-10-31T00:00:00Z",
    })

    const result = await getScenarios()
    expect(result.success).toBe(true)
    if (!result.success) return

    expect(result.data).toHaveLength(1)
    const sc = result.data[0]
    expect(sc.id).toBe("sc-1")
    expect(sc.calculation.baseline.netSales.value).toBe(48000)
    expect(sc.calculation.projected.grossSales.value).toBe(52500) // 50000 * 1.05
  })

  it("3. updates scenario assumptions and metadata without mutating the frozen baseline", async () => {
    const { updateScenario } = await import("../src/app/simulator/actions")

    const originalSnapshot = createSampleBaselineSnapshot()
    inMemoryScenarios.push({
      id: "sc-edit",
      business_id: "biz-a",
      name: "Original Name",
      description: "Original Desc",
      baseline_period: "trailing_30d",
      baseline_snapshot: originalSnapshot,
      assumptions: { priceDelta: 0, volumeDelta: 0, unitCostDelta: 0, expenseDelta: 0 },
      model_version: SIMULATOR_MODEL_VERSION,
      created_by: "user-1",
      created_at: "2026-10-31T00:00:00Z",
      updated_at: "2026-10-31T00:00:00Z",
    })

    const updateRes = await updateScenario({
      id: "sc-edit",
      name: "Revised Scenario",
      assumptions: {
        priceDelta: 0.15,
        unitCostDelta: -0.05,
      },
    })

    expect(updateRes.success).toBe(true)
    if (!updateRes.success) return

    expect(updateRes.data.name).toBe("Revised Scenario")
    expect(updateRes.data.assumptions.priceDelta).toBe(0.15)
    expect(updateRes.data.assumptions.unitCostDelta).toBe(-0.05)

    // Baseline snapshot remains strictly untouched
    expect(updateRes.data.baseline_snapshot).toEqual(originalSnapshot)
    // Recalculates dynamically
    expect(updateRes.data.calculation.projected.grossSales.value).toBe(57500) // 50000 * 1.15
  })

  it("4. duplicates a scenario into a separate record with copied frozen baseline and current assumptions", async () => {
    const { duplicateScenario } = await import("../src/app/simulator/actions")

    const originalSnapshot = createSampleBaselineSnapshot()
    inMemoryScenarios.push({
      id: "sc-orig",
      business_id: "biz-a",
      name: "Master Plan",
      description: "Seed plan",
      baseline_period: "trailing_30d",
      baseline_snapshot: originalSnapshot,
      assumptions: { priceDelta: 0.08, volumeDelta: 0.04, unitCostDelta: 0, expenseDelta: 0 },
      model_version: SIMULATOR_MODEL_VERSION,
      created_by: "user-1",
      created_at: "2026-10-31T00:00:00Z",
      updated_at: "2026-10-31T00:00:00Z",
    })

    const dupRes = await duplicateScenario({
      sourceScenarioId: "sc-orig",
      name: "Branch Plan 1",
    })

    expect(dupRes.success).toBe(true)
    if (!dupRes.success) return

    expect(dupRes.data.name).toBe("Branch Plan 1")
    expect(dupRes.data.id).not.toBe("sc-orig")
    expect(dupRes.data.baseline_snapshot).toEqual(originalSnapshot)
    expect(dupRes.data.assumptions.priceDelta).toBe(0.08)

    // Original scenario remains intact
    const orig = inMemoryScenarios.find((s) => s.id === "sc-orig")
    expect(orig?.name).toBe("Master Plan")
  })

  it("5. deletes an authorized scenario without modifying operational database records", async () => {
    const { deleteScenario } = await import("../src/app/simulator/actions")

    inMemoryScenarios.push({
      id: "sc-del",
      business_id: "biz-a",
      name: "Temporary Plan",
      description: null,
      baseline_period: "trailing_30d",
      baseline_snapshot: createSampleBaselineSnapshot(),
      assumptions: { priceDelta: 0, volumeDelta: 0, unitCostDelta: 0, expenseDelta: 0 },
      model_version: SIMULATOR_MODEL_VERSION,
      created_by: "user-1",
      created_at: "2026-10-31T00:00:00Z",
      updated_at: "2026-10-31T00:00:00Z",
    })

    const delRes = await deleteScenario("sc-del")
    expect(delRes.success).toBe(true)
    expect(inMemoryScenarios.some((s) => s.id === "sc-del")).toBe(false)

    // Operational records are untouched
    expect(inMemoryOrders).toHaveLength(2)
    expect(inMemoryProducts).toHaveLength(1)
  })

  // ── 2. Validation & Edge Cases ─────────────────────────────────────────────

  it("6. rejects invalid, empty, or overly long scenario names", async () => {
    const { createScenario } = await import("../src/app/simulator/actions")

    // Empty name
    const res1 = await createScenario({ name: "   " })
    expect(res1.success).toBe(false)
    if (!res1.success) {
      expect(res1.error).toContain("Scenario name cannot be empty")
    }

    // Overly long name (>120 chars)
    const res2 = await createScenario({ name: "A".repeat(121) })
    expect(res2.success).toBe(false)
    if (!res2.success) {
      expect(res2.error).toContain("Scenario name cannot exceed 120 characters")
    }
  })

  it("7. rejects out-of-range assumptions exceeding approved bounds (-50% to +50%)", async () => {
    const { createScenario } = await import("../src/app/simulator/actions")

    const res = await createScenario({
      name: "Extreme Model",
      assumptions: { priceDelta: 0.65 }, // > +50%
    })

    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("must be between -0.5 (-50%) and 0.5 (+50%)")
    }
  })

  // ── 3. Security & Multi-Tenant Isolation ────────────────────────────────────

  it("8. rejects operations when user is unauthenticated", async () => {
    mockUser = null
    const { getScenarios, createScenario } = await import("../src/app/simulator/actions")

    const getRes = await getScenarios()
    expect(getRes.success).toBe(false)
    if (!getRes.success) {
      expect(getRes.error).toBe("AUTH_REQUIRED")
    }

    const createRes = await createScenario({ name: "Unauth Model" })
    expect(createRes.success).toBe(false)
    if (!createRes.success) {
      expect(createRes.error).toBe("AUTH_REQUIRED")
    }
  })

  it("9. rejects operations when user has no business membership", async () => {
    mockMemberships = []
    const { getScenarios } = await import("../src/app/simulator/actions")

    const res = await getScenarios()
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toBe("BUSINESS_REQUIRED")
    }
  })

  it("10. prevents cross-workspace read isolation (User in Biz A cannot read Biz B scenario)", async () => {
    const { getScenarios } = await import("../src/app/simulator/actions")

    // Seed scenario for Biz B
    inMemoryScenarios.push({
      id: "sc-biz-b",
      business_id: "biz-b",
      name: "Biz B Confidential Model",
      description: null,
      baseline_period: "trailing_30d",
      baseline_snapshot: createSampleBaselineSnapshot(),
      assumptions: { priceDelta: 0, volumeDelta: 0, unitCostDelta: 0, expenseDelta: 0 },
      model_version: SIMULATOR_MODEL_VERSION,
      created_by: "user-2",
      created_at: "2026-10-31T00:00:00Z",
      updated_at: "2026-10-31T00:00:00Z",
    })

    // User is in Biz A
    const res = await getScenarios()
    expect(res.success).toBe(true)
    if (!res.success) return

    expect(res.data.some((s) => s.id === "sc-biz-b")).toBe(false)
  })

  it("11. prevents cross-workspace update isolation (User in Biz A cannot update Biz B scenario)", async () => {
    const { updateScenario } = await import("../src/app/simulator/actions")

    inMemoryScenarios.push({
      id: "sc-biz-b",
      business_id: "biz-b",
      name: "Biz B Plan",
      description: null,
      baseline_period: "trailing_30d",
      baseline_snapshot: createSampleBaselineSnapshot(),
      assumptions: { priceDelta: 0, volumeDelta: 0, unitCostDelta: 0, expenseDelta: 0 },
      model_version: SIMULATOR_MODEL_VERSION,
      created_by: "user-2",
      created_at: "2026-10-31T00:00:00Z",
      updated_at: "2026-10-31T00:00:00Z",
    })

    const res = await updateScenario({
      id: "sc-biz-b",
      name: "Hijacked Plan",
    })

    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.code).toBe("NOT_FOUND")
    }

    // Confirm name was not changed in storage
    const stored = inMemoryScenarios.find((s) => s.id === "sc-biz-b")
    expect(stored?.name).toBe("Biz B Plan")
  })

  it("12. prevents cross-workspace delete isolation (User in Biz A cannot delete Biz B scenario)", async () => {
    const { deleteScenario } = await import("../src/app/simulator/actions")

    inMemoryScenarios.push({
      id: "sc-biz-b",
      business_id: "biz-b",
      name: "Biz B Plan",
      description: null,
      baseline_period: "trailing_30d",
      baseline_snapshot: createSampleBaselineSnapshot(),
      assumptions: { priceDelta: 0, volumeDelta: 0, unitCostDelta: 0, expenseDelta: 0 },
      model_version: SIMULATOR_MODEL_VERSION,
      created_by: "user-2",
      created_at: "2026-10-31T00:00:00Z",
      updated_at: "2026-10-31T00:00:00Z",
    })

    await deleteScenario("sc-biz-b")

    // Record remains in memory because query filtered by user's business_id ("biz-a")
    const stored = inMemoryScenarios.find((s) => s.id === "sc-biz-b")
    expect(stored).toBeDefined()
  })

  it("13. prevents client from submitting authoritative baseline snapshot or projection totals", async () => {
    const { createScenario } = await import("../src/app/simulator/actions")

    // Pass untrusted baseline and projection fields in untyped payload
    const untrustedInput: any = {
      name: "Tamper Attempt",
      baseline_snapshot: { baseline: { grossSales: 9999999 } },
      projectedTotals: { grossSales: 999999999 },
    }

    const res = await createScenario(untrustedInput)
    expect(res.success).toBe(true)
    if (!res.success) return

    // Server completely ignores client-supplied baseline_snapshot and uses operational orders
    expect(res.data.baseline_snapshot.baseline.grossSales).toBe(1000)
    expect((res.data as any).projectedTotals).toBeUndefined()
  })

  it("14. handles deterministic workspace context: single business, multi-business requiring selection, and unauthorized selection", async () => {
    const { getScenarios } = await import("../src/app/simulator/actions")

    // Case 1: Exactly one membership resolves unambiguously
    mockMemberships = [{ business_id: "biz-a", role: "owner" }]
    const singleRes = await getScenarios()
    expect(singleRes.success).toBe(true)

    // Case 2: Multiple memberships with NO explicit business ID -> WORKSPACE_SELECTION_REQUIRED
    mockMemberships = [
      { business_id: "biz-a", role: "owner" },
      { business_id: "biz-b", role: "member" },
    ]
    const multiNoIdRes = await getScenarios()
    expect(multiNoIdRes.success).toBe(false)
    if (!multiNoIdRes.success) {
      expect(multiNoIdRes.error).toBe("WORKSPACE_SELECTION_REQUIRED")
    }

    // Case 3: Multiple memberships with valid explicit business ID -> succeeds
    const multiWithValidId = await getScenarios("biz-b")
    expect(multiWithValidId.success).toBe(true)

    // Case 4: Multiple memberships with unauthorized explicit business ID -> BUSINESS_ACCESS_DENIED
    const multiUnauthorized = await getScenarios("biz-alien")
    expect(multiUnauthorized.success).toBe(false)
    if (!multiUnauthorized.success) {
      expect(multiUnauthorized.error).toBe("BUSINESS_ACCESS_DENIED")
    }

    // Case 5: Zero memberships -> BUSINESS_REQUIRED
    mockMemberships = []
    const zeroRes = await getScenarios()
    expect(zeroRes.success).toBe(false)
    if (!zeroRes.success) {
      expect(zeroRes.error).toBe("BUSINESS_REQUIRED")
    }
  })

  it("15. prevents direct update mutation of baseline_snapshot, business_id, created_by, and model_version", async () => {
    const { updateScenario } = await import("../src/app/simulator/actions")

    const originalSnapshot = createSampleBaselineSnapshot()
    inMemoryScenarios.push({
      id: "sc-immutable",
      business_id: "biz-a",
      name: "Locked Scenario",
      description: null,
      baseline_period: "trailing_30d",
      baseline_snapshot: originalSnapshot,
      assumptions: { priceDelta: 0, volumeDelta: 0, unitCostDelta: 0, expenseDelta: 0 },
      model_version: SIMULATOR_MODEL_VERSION,
      created_by: "user-1",
      created_at: "2026-10-31T00:00:00Z",
      updated_at: "2026-10-31T00:00:00Z",
    })

    // Attempt to pass immutable fields via untyped payload (including reassignment of created_by or nullifying created_by)
    const maliciousUpdate: any = {
      id: "sc-immutable",
      name: "Legit Rename",
      business_id: "biz-b",
      created_by: "user-hacker",
      baseline_period: "all_time",
      model_version: "9.9.9",
      baseline_snapshot: { baseline: { grossSales: 999999 } },
    }

    const res = await updateScenario(maliciousUpdate)
    expect(res.success).toBe(true)
    if (!res.success) return

    expect(res.data.name).toBe("Legit Rename")
    expect(res.data.business_id).toBe("biz-a")
    expect(res.data.created_by).toBe("user-1")
    expect(res.data.baseline_period).toBe("trailing_30d")
    expect(res.data.model_version).toBe(SIMULATOR_MODEL_VERSION)
    expect(res.data.baseline_snapshot).toEqual(originalSnapshot)

    // Direct attempt to nullify created_by in an update request
    const nullifyCreatorUpdate: any = {
      id: "sc-immutable",
      created_by: null,
    }
    const nullifyRes = await updateScenario(nullifyCreatorUpdate)
    expect(nullifyRes.success).toBe(true)
    if (!nullifyRes.success) return
    expect(nullifyRes.data.created_by).toBe("user-1") // Remains unchanged
  })

  it("16. propagates operational query failures cleanly without fabricating zero values", async () => {
    const { createScenario } = await import("../src/app/simulator/actions")

    // Simulate database error when querying orders
    mockOrdersError = { message: "Operational database connection failed." }

    const res = await createScenario({ name: "Failing Query" })
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Failed to load operational orders for baseline")
    }

    mockOrdersError = null
  })
})
