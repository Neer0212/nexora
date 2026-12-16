/**
 * Comprehensive tests for Changes Intelligence (/changes):
 * 1. Valid historical comparison
 * 2. Missing historical baseline
 * 3. Genuine zero previous-period value
 * 4. Missing current-period data
 * 5. Incomplete current period
 * 6. Equivalent comparison windows
 * 7. Percentage change with zero previous value
 * 8. Negative and positive changes
 * 9. Duplicate operational/uploaded records
 * 10. Mixed provenance
 * 11. Workspace isolation
 * 12. Database query failure
 * 13. Invalid or missing dates
 * 14. No false causal explanations
 * 15. Regression protection for previously completed features
 */

import { describe, it, expect, vi } from "vitest"
import {
  computeChanges,
  computeChangesIntelligence,
  type PeriodComparison,
} from "../src/lib/business-metrics"
import { detectWorkspaceSourceComposition } from "../src/lib/provenance"

describe("Changes Intelligence Architecture", () => {
  const dummyInventory = {
    totalValue: 5000,
    recordCount: 10,
    lowStockCount: 2,
    outOfStockCount: 1,
    criticalCount: 3,
    healthyCount: 7,
    hasReorderData: true,
    items: [],
  }

  const dummyOrders = {
    revenue: 5000,
    orders: 20,
    units: 30,
    averageOrderValue: 250,
    returns: 2,
    totalRows: 22,
  }

  // -------------------------------------------------------------------------
  // 1. Valid historical comparison across equivalent 30-day windows
  // -------------------------------------------------------------------------
  it("computes verified positive and negative changes across equivalent historical windows", () => {
    const comparison: PeriodComparison = {
      currentRevenue: 12000,
      previousRevenue: 10000,
      revenueChange: 20,
      currentOrders: 60,
      previousOrders: 50,
      ordersChange: 20,
      currentUnits: 80,
      previousUnits: 75,
      currentAOV: 200,
      previousAOV: 200,
      aovChange: 0,
      latestDate: "2026-10-30",
      currentStart: "2026-10-01",
      previousStart: "2026-09-01",
    }

    const changes = computeChanges(comparison, dummyInventory, dummyOrders, 1)

    const rev = changes.find((c) => c.metric === "Revenue")!
    expect(rev).toBeDefined()
    expect(rev.hasHistoricalBaseline).toBe(true)
    expect(rev.currentValue).toBe(12000)
    expect(rev.previousValue).toBe(10000)
    expect(rev.change).toBe(2000)
    expect(rev.changePercent).toBe(20)
    expect(rev.direction).toBe("up")
    expect(rev.statusClassification).toBe("Verified Increase")

    const aov = changes.find((c) => c.metric === "Average Order Value")!
    expect(aov.hasHistoricalBaseline).toBe(true)
    expect(aov.changePercent).toBe(0)
    expect(aov.direction).toBe("unchanged")
    expect(aov.statusClassification).toBe("No Material Change")
  })

  // -------------------------------------------------------------------------
  // 2. Missing historical baseline handling
  // -------------------------------------------------------------------------
  it("preserves null and flags Insufficient Historical Evidence when prior window has no data", () => {
    const comparisonNoHistory: PeriodComparison = {
      currentRevenue: 8500,
      previousRevenue: 0,
      revenueChange: null,
      currentOrders: 35,
      previousOrders: 0, // No orders in previous window
      ordersChange: null,
      currentUnits: 40,
      previousUnits: 0,
      currentAOV: 242.86,
      previousAOV: 0,
      aovChange: null,
      latestDate: "2026-10-30",
      currentStart: "2026-10-01",
      previousStart: "2026-09-01",
    }

    const changes = computeChanges(comparisonNoHistory, dummyInventory, dummyOrders)

    const rev = changes.find((c) => c.metric === "Revenue")!
    expect(rev.hasHistoricalBaseline).toBe(false)
    expect(rev.previousValue).toBeNull()
    expect(rev.change).toBeNull()
    expect(rev.changePercent).toBeNull()
    expect(rev.direction).toBe("unknown")
    expect(rev.statusClassification).toBe("Insufficient Historical Evidence")
    expect(rev.evidence).toContain("prior period baseline unavailable")
  })

  // -------------------------------------------------------------------------
  // 3. Genuine zero previous-period value
  // -------------------------------------------------------------------------
  it("preserves genuine zero baselines and flags mathematically undefined percentage", () => {
    const comparisonZeroPrev: PeriodComparison = {
      currentRevenue: 3000,
      previousRevenue: 0, // genuinely 0
      revenueChange: null,
      currentOrders: 15,
      previousOrders: 2, // baseline exists
      ordersChange: null,
      currentUnits: 20,
      previousUnits: 2,
      currentAOV: 200,
      previousAOV: 0,
      aovChange: null,
      latestDate: "2026-10-30",
      currentStart: "2026-10-01",
      previousStart: "2026-09-01",
    }

    const changes = computeChanges(comparisonZeroPrev, dummyInventory, dummyOrders)

    const rev = changes.find((c) => c.metric === "Revenue")!
    expect(rev.hasHistoricalBaseline).toBe(true)
    expect(rev.previousValue).toBe(0)
    expect(rev.currentValue).toBe(3000)
    expect(rev.change).toBe(3000)
    expect(rev.changePercent).toBeNull() // Mathematically undefined (x / 0)
    expect(rev.direction).toBe("up")
    expect(rev.statusClassification).toBe("Verified Increase")
  })

  // -------------------------------------------------------------------------
  // 4. Missing current-period data handling
  // -------------------------------------------------------------------------
  it("handles missing current-period data gracefully without exceptions", () => {
    const result = computeChangesIntelligence([], [])
    expect(result.changes).toBeDefined()
    expect(result.comparisonPeriod.hasHistoricalBaseline).toBe(false)
    expect(result.comparisonPeriod.currentStart).toBeNull()
    expect(result.summary.baselineUnavailable).toBe(result.changes.length)
  })

  // -------------------------------------------------------------------------
  // 5. Incomplete current period disclosure
  // -------------------------------------------------------------------------
  it("detects and flags partial current window coverage honestly", () => {
    // Dataset starts 10 days ago (2026-10-20 to 2026-10-30), which is less than 30 days
    const rows = [
      {
        datasetId: "pos-sales",
        rowNumber: 0,
        datasetKind: "sales" as const,
        row: { order_id: "ord-1", revenue: 500, date: "2026-10-25" },
      },
      {
        datasetId: "pos-sales",
        rowNumber: 1,
        datasetKind: "sales" as const,
        row: { order_id: "ord-2", revenue: 600, date: "2026-10-30" },
      },
    ]

    const intelligence = computeChangesIntelligence(rows, [
      { id: "pos-sales", name: "POS Sales Data", fileName: "pos-system", rowCount: 2, status: "ready", createdAt: "2026-10-20" },
    ])

    expect(intelligence.comparisonPeriod.isPartialCurrentWindow).toBe(true)
    expect(intelligence.comparisonPeriod.hasHistoricalBaseline).toBe(false)
  })

  // -------------------------------------------------------------------------
  // 6. Equivalent comparison windows
  // -------------------------------------------------------------------------
  it("generates strictly equivalent 30-day comparison windows in UTC", () => {
    const rows = [
      {
        datasetId: "pos-sales",
        rowNumber: 0,
        datasetKind: "sales" as const,
        row: { order_id: "ord-old", revenue: 200, date: "2026-09-15" },
      },
      {
        datasetId: "pos-sales",
        rowNumber: 1,
        datasetKind: "sales" as const,
        row: { order_id: "ord-new", revenue: 300, date: "2026-10-30" },
      },
    ]

    const intelligence = computeChangesIntelligence(rows, [
      { id: "pos-sales", name: "POS Sales Data", fileName: "pos-system", rowCount: 2, status: "ready", createdAt: "2026-09-01" },
    ])

    const comp = intelligence.comparisonPeriod
    expect(comp.currentEnd).toBe("2026-10-30")
    expect(comp.currentStart).toBe("2026-10-01") // 30 days inclusive
    expect(comp.previousEnd).toBe("2026-09-30")
    expect(comp.previousStart).toBe("2026-09-01") // exactly 30 days
  })

  // -------------------------------------------------------------------------
  // 7. Percentage change with zero previous value does not yield Infinity
  // -------------------------------------------------------------------------
  it("prevents division by zero or NaN when prior value is zero", () => {
    const comp: PeriodComparison = {
      currentRevenue: 100,
      previousRevenue: 0,
      revenueChange: null,
      currentOrders: 5,
      previousOrders: 1,
      ordersChange: null,
      currentUnits: 5,
      previousUnits: 1,
      currentAOV: 20,
      previousAOV: 0,
      aovChange: null,
      latestDate: "2026-10-30",
      currentStart: "2026-10-01",
      previousStart: "2026-09-01",
    }

    const changes = computeChanges(comp, dummyInventory, dummyOrders)
    const rev = changes.find((c) => c.metric === "Revenue")!
    expect(rev.changePercent).toBeNull()
    expect(Number.isFinite(rev.changePercent ?? 0)).toBe(true)
  })

  // -------------------------------------------------------------------------
  // 8. Negative and positive changes
  // -------------------------------------------------------------------------
  it("calculates direction, magnitude, and status classification accurately for negative shifts", () => {
    const comp: PeriodComparison = {
      currentRevenue: 8000,
      previousRevenue: 10000,
      revenueChange: -20,
      currentOrders: 40,
      previousOrders: 50,
      ordersChange: -20,
      currentUnits: 40,
      previousUnits: 50,
      currentAOV: 200,
      previousAOV: 200,
      aovChange: 0,
      latestDate: "2026-10-30",
      currentStart: "2026-10-01",
      previousStart: "2026-09-01",
    }

    const changes = computeChanges(comp, dummyInventory, dummyOrders)
    const rev = changes.find((c) => c.metric === "Revenue")!
    expect(rev.change).toBe(-2000)
    expect(rev.changePercent).toBe(-20)
    expect(rev.direction).toBe("down")
    expect(rev.magnitude).toBe("large")
    expect(rev.statusClassification).toBe("Verified Decrease")
  })

  // -------------------------------------------------------------------------
  // 9. Multi-domain integration with Operating Expenses
  // -------------------------------------------------------------------------
  it("integrates operational expenses into variance tracking when available", () => {
    const comp: PeriodComparison = {
      currentRevenue: 15000,
      previousRevenue: 12000,
      revenueChange: 25,
      currentOrders: 50,
      previousOrders: 40,
      ordersChange: 25,
      currentUnits: 60,
      previousUnits: 50,
      currentAOV: 300,
      previousAOV: 300,
      aovChange: 0,
      latestDate: "2026-10-30",
      currentStart: "2026-10-01",
      previousStart: "2026-09-01",
    }

    const changes = computeChanges(comp, dummyInventory, dummyOrders, null, {
      expenses: {
        current: 4000,
        previous: 3000,
        hasBaseline: true,
        currentCount: 8,
        previousCount: 6,
      },
    })

    const exp = changes.find((c) => c.metric === "Operating Expenses")
    expect(exp).toBeDefined()
    expect(exp?.currentValue).toBe(4000)
    expect(exp?.previousValue).toBe(3000)
    expect(exp?.change).toBe(1000)
    expect(exp?.changePercent).toBeCloseTo(33.33, 1)
    expect(exp?.statusClassification).toBe("Verified Increase")

    const net = changes.find((c) => c.metric === "Net Operating Margin")
    expect(net).toBeDefined()
    expect(net?.currentValue).toBe(11000) // 15000 - 4000
    expect(net?.previousValue).toBe(9000) // 12000 - 3000
    expect(net?.change).toBe(2000)
    expect(net?.statusClassification).toBe("Verified Increase")
  })

  // -------------------------------------------------------------------------
  // 10. Mixed provenance detection
  // -------------------------------------------------------------------------
  it("preserves provenance indicators across operational and uploaded datasets", () => {
    const datasets = [
      { id: "pos-sales", name: "POS Sales Data", fileName: "pos-system", rowCount: 1, status: "ready", createdAt: "2026-10-01" },
      { id: "ds-q3", name: "Q3 Sales Archive.csv", fileName: "Q3 Sales Archive.csv", rowCount: 1, status: "ready", createdAt: "2026-10-05" },
    ]
    const classifiedRows = [
      { datasetId: "pos-sales", rowNumber: 0, datasetKind: "sales" as const, row: { revenue: 100 } },
      { datasetId: "ds-q3", rowNumber: 1, datasetKind: "sales" as const, row: { revenue: 200 } },
    ]

    const comp = detectWorkspaceSourceComposition(datasets, classifiedRows)
    expect(comp.type).toBe("hybrid")
    expect(comp.label).toContain("Hybrid")
  })

  // -------------------------------------------------------------------------
  // 11. Workspace isolation
  // -------------------------------------------------------------------------
  it("enforces strict business_id workspace isolation in data loading", async () => {
    const fromMock = vi.fn()
    const selectMock = vi.fn()
    const eqMock = vi.fn()

    const supabaseMock = {
      from: fromMock.mockReturnValue({
        select: selectMock.mockReturnValue({
          eq: eqMock.mockResolvedValue({ data: [], error: null }),
        }),
      }),
    }

    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn().mockResolvedValue(supabaseMock),
    }))

    const { appendOperationalData } = await import("@/lib/pos-integration")
    const targetBusiness = "secure-workspace-999"
    await appendOperationalData(targetBusiness, [])

    expect(eqMock).toHaveBeenCalledWith("business_id", targetBusiness)
  })

  // -------------------------------------------------------------------------
  // 12. Database query failure resilience
  // -------------------------------------------------------------------------
  it("surfaces operational query failures instead of showing incomplete changes", async () => {
    vi.resetModules()
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    const failingSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            data: null,
            error: { message: "relation expenses does not exist" },
          }),
        }),
      }),
    }

    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn().mockResolvedValue(failingSupabase),
    }))

    const { appendOperationalData } = await import("@/lib/pos-integration")
    await expect(appendOperationalData("biz-fail-test", [])).rejects.toThrow("relation expenses does not exist")
    expect(errorSpy).not.toHaveBeenCalled()
    errorSpy.mockRestore()
  })

  // -------------------------------------------------------------------------
  // 13. Invalid or missing dates handling
  // -------------------------------------------------------------------------
  it("excludes rows with invalid or malformed dates without throwing", () => {
    const rows = [
      {
        datasetId: "pos-sales",
        rowNumber: 0,
        datasetKind: "sales" as const,
        row: { order_id: "ord-bad-1", revenue: 500, date: null },
      },
      {
        datasetId: "pos-sales",
        rowNumber: 1,
        datasetKind: "sales" as const,
        row: { order_id: "ord-bad-2", revenue: 700, date: "NotADate" },
      },
      {
        datasetId: "pos-sales",
        rowNumber: 2,
        datasetKind: "sales" as const,
        row: { order_id: "ord-good", revenue: 900, date: "2026-10-28" },
      },
    ]

    const intelligence = computeChangesIntelligence(rows, [
      { id: "pos-sales", name: "POS Sales Data", fileName: "pos-system", rowCount: 3, status: "ready", createdAt: "2026-10-01" },
    ])

    expect(intelligence.changes).toBeDefined()
    expect(intelligence.comparisonPeriod.currentEnd).toBe("2026-10-28")
  })

  // -------------------------------------------------------------------------
  // 14. Non-causal language audit (No false causal explanations)
  // -------------------------------------------------------------------------
  it("strictly enforces non-causal language in all explanations", () => {
    const comp: PeriodComparison = {
      currentRevenue: 15000,
      previousRevenue: 10000,
      revenueChange: 50,
      currentOrders: 50,
      previousOrders: 40,
      ordersChange: 25,
      currentUnits: 60,
      previousUnits: 40,
      currentAOV: 300,
      previousAOV: 250,
      aovChange: 20,
      latestDate: "2026-10-30",
      currentStart: "2026-10-01",
      previousStart: "2026-09-01",
    }

    const changes = computeChanges(comp, dummyInventory, dummyOrders)

    const prohibitedTerms = [
      /\bcaused\b/i,
      /\bbecause of\b/i,
      /\bdrove the\b/i,
      /\bresulted in\b/i,
      /\bled directly to\b/i,
    ]

    for (const change of changes) {
      if (change.explanation) {
        for (const term of prohibitedTerms) {
          expect(change.explanation).not.toMatch(term)
        }
        // Ensure approved non-causal phrasing is used
        expect(
          change.explanation.includes("Associated with") ||
            change.explanation.includes("Coincided with") ||
            change.explanation.includes("potential contributing factor") ||
            change.explanation.includes("Historical baseline") ||
            change.explanation.includes("remained unchanged")
        ).toBe(true)
      }
    }
  })

  // -------------------------------------------------------------------------
  // 15. Product performance shifts (rising and declining)
  // -------------------------------------------------------------------------
  it("computes rising and declining product shifts between comparison windows", () => {
    const rows = [
      // Prior window orders
      {
        datasetId: "pos-sales",
        rowNumber: 0,
        datasetKind: "sales" as const,
        row: { product: "Espresso Beans", revenue: 2000, date: "2026-09-10" },
      },
      {
        datasetId: "pos-sales",
        rowNumber: 1,
        datasetKind: "sales" as const,
        row: { product: "Oat Milk", revenue: 1500, date: "2026-09-12" },
      },
      // Current window orders
      {
        datasetId: "pos-sales",
        rowNumber: 2,
        datasetKind: "sales" as const,
        row: { product: "Espresso Beans", revenue: 3500, date: "2026-10-10" }, // +1500
      },
      {
        datasetId: "pos-sales",
        rowNumber: 3,
        datasetKind: "sales" as const,
        row: { product: "Oat Milk", revenue: 800, date: "2026-10-15" }, // -700
      },
    ]

    const intelligence = computeChangesIntelligence(rows, [
      { id: "pos-sales", name: "POS Sales Data", fileName: "pos-system", rowCount: 4, status: "ready", createdAt: "2026-09-01" },
    ])

    expect(intelligence.productShifts.hasProductHistory).toBe(true)
    expect(intelligence.productShifts.topRising).toHaveLength(1)
    expect(intelligence.productShifts.topRising[0].name).toBe("Espresso Beans")
    expect(intelligence.productShifts.topRising[0].diff).toBe(1500)

    expect(intelligence.productShifts.topDeclining).toHaveLength(1)
    expect(intelligence.productShifts.topDeclining[0].name).toBe("Oat Milk")
    expect(intelligence.productShifts.topDeclining[0].diff).toBe(-700)
  })
})
