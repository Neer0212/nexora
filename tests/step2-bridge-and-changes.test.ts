import { describe, it, expect, vi } from "vitest"
import { computeChanges } from "@/lib/business-metrics"
import {
  getSourceProvenance,
  buildCompositeEntityKey,
  reconcileEntities,
} from "@/lib/provenance"

describe("Step 2: Operational Bridge, Provenance, & Historical Changes", () => {
  describe("computeChanges - Historical Baseline Safeguards", () => {
    const emptyInventory = {
      totalValue: 0,
      recordCount: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
      criticalCount: 0,
      healthyCount: 0,
      hasReorderData: false,
      items: [],
    }

    const dummyOrders = {
      revenue: 1000,
      orders: 10,
      units: 20,
      averageOrderValue: 100,
      returns: 2,
      totalRows: 10,
    }

    it("marks baselines as unavailable when previousOrders === 0", () => {
      const comparisonNoHistory = {
        currentRevenue: 5000,
        previousRevenue: 0,
        revenueChange: null,
        currentOrders: 25,
        previousOrders: 0, // No historical window
        ordersChange: null,
        currentUnits: 50,
        previousUnits: 0,
        currentAOV: 200,
        previousAOV: 0,
        aovChange: null,
        latestDate: "2026-10-24",
        currentStart: "2026-09-25",
        previousStart: "2026-08-26",
      }

      const changes = computeChanges(comparisonNoHistory, emptyInventory, dummyOrders)

      const revChange = changes.find((c) => c.metric === "Revenue")
      expect(revChange).toBeDefined()
      expect(revChange?.hasHistoricalBaseline).toBe(false)
      expect(revChange?.previousValue).toBeNull()
      expect(revChange?.changePercent).toBeNull()
      expect(revChange?.direction).toBe("unknown")
      expect(revChange?.evidence).toContain("prior period baseline unavailable")

      const ordChange = changes.find((c) => c.metric === "Orders")
      expect(ordChange?.hasHistoricalBaseline).toBe(false)
      expect(ordChange?.previousValue).toBeNull()
    })

    it("handles genuine zero baseline without division by zero or NaN", () => {
      const genuineZeroPrev = {
        currentRevenue: 1500,
        previousRevenue: 0, // genuinely 0 in prior window
        revenueChange: null,
        currentOrders: 5,
        previousOrders: 2, // prior window existed!
        ordersChange: 150,
        currentUnits: 10,
        previousUnits: 0,
        currentAOV: 300,
        previousAOV: 0,
        aovChange: null,
        latestDate: "2026-10-24",
        currentStart: "2026-09-25",
        previousStart: "2026-08-26",
      }

      const changes = computeChanges(genuineZeroPrev, emptyInventory, dummyOrders)

      const revChange = changes.find((c) => c.metric === "Revenue")
      expect(revChange?.hasHistoricalBaseline).toBe(true)
      expect(revChange?.previousValue).toBe(0)
      expect(revChange?.currentValue).toBe(1500)
      expect(revChange?.change).toBe(1500)
      expect(revChange?.changePercent).toBeNull() // undefined mathematically
      expect(revChange?.direction).toBe("up")
      expect(revChange?.magnitude).toBe("large")
    })

    it("calculates exact percentage changes when valid baseline exists", () => {
      const normalComparison = {
        currentRevenue: 1200,
        previousRevenue: 1000,
        revenueChange: 20,
        currentOrders: 12,
        previousOrders: 10,
        ordersChange: 20,
        currentUnits: 24,
        previousUnits: 20,
        currentAOV: 100,
        previousAOV: 100,
        aovChange: 0,
        latestDate: "2026-10-24",
        currentStart: "2026-09-25",
        previousStart: "2026-08-26",
      }

      const changes = computeChanges(normalComparison, emptyInventory, dummyOrders)

      const revChange = changes.find((c) => c.metric === "Revenue")
      expect(revChange?.hasHistoricalBaseline).toBe(true)
      expect(revChange?.previousValue).toBe(1000)
      expect(revChange?.changePercent).toBe(20)
      expect(revChange?.direction).toBe("up")
      expect(revChange?.magnitude).toBe("large")

      const aovChange = changes.find((c) => c.metric === "Average Order Value")
      expect(aovChange?.changePercent).toBe(0)
      expect(aovChange?.direction).toBe("unchanged")
      expect(aovChange?.magnitude).toBe("small")
    })

    it("treats inventory records as point-in-time snapshots with unavailable baseline", () => {
      const comparison = {
        currentRevenue: 1000,
        previousRevenue: 1000,
        revenueChange: 0,
        currentOrders: 10,
        previousOrders: 10,
        ordersChange: 0,
        currentUnits: 10,
        previousUnits: 10,
        currentAOV: 100,
        previousAOV: 100,
        aovChange: 0,
        latestDate: "2026-10-24",
        currentStart: "2026-09-25",
        previousStart: "2026-08-26",
      }

      const inventory = {
        totalValue: 50000,
        recordCount: 42,
        lowStockCount: 3,
        outOfStockCount: 1,
        criticalCount: 2,
        healthyCount: 36,
        hasReorderData: true,
        items: [],
      }

      const changes = computeChanges(comparison, inventory, dummyOrders)

      const invRecords = changes.find((c) => c.metric === "Inventory Records")
      expect(invRecords).toBeDefined()
      expect(invRecords?.hasHistoricalBaseline).toBe(false)
      expect(invRecords?.previousValue).toBeNull()
      expect(invRecords?.changePercent).toBeNull()

      const lowStock = changes.find((c) => c.metric === "Low Stock Items")
      expect(lowStock?.hasHistoricalBaseline).toBe(false)
      expect(lowStock?.previousValue).toBeNull()
    })
  })

  describe("Provenance & Deduplication Rules", () => {
    it("distinguishes operational ledger from uploaded datasets and demo data", () => {
      expect(getSourceProvenance("pos-sales").sourceType).toBe("operational-ledger")
      expect(getSourceProvenance("pos-suppliers").sourceType).toBe("operational-ledger")
      expect(getSourceProvenance("ds-1", "demo").sourceType).toBe("demo")
      expect(getSourceProvenance("ds-2", "upload", "march_sales.csv").sourceType).toBe("upload")
    })

    it("builds composite entity keys incorporating codes when available", () => {
      const keyWithSku = buildCompositeEntityKey("Ceramic Mug", "MUG-001", "products")
      expect(keyWithSku).toBe("products::code:mug001")

      const keyWithoutSku = buildCompositeEntityKey("Acme Logistics", null, "suppliers")
      expect(keyWithoutSku).toBe("suppliers::name:acme logistics")
    })

    it("reconciles entity catalogues without dropping non-overlapping records", () => {
      const operationalSuppliers = [
        { name: "Acme Corp", code: "SUP-01", id: "op-1" },
        { name: "Global Freight", code: "SUP-02", id: "op-2" },
      ]
      const uploadedSuppliers = [
        { name: "Acme Corp", code: "SUP-01", id: "up-1" }, // Duplicate of op-1
        { name: "Local Packaging", code: "SUP-03", id: "up-2" }, // Unique uploaded
      ]

      const result = reconcileEntities(operationalSuppliers, uploadedSuppliers, "suppliers")

      expect(result.operationalCount).toBe(2)
      expect(result.uploadedCount).toBe(2)
      expect(result.overlapCount).toBe(1)
      expect(result.reconciled.length).toBe(3)
      expect(result.reconciled.map((s) => s.name)).toContain("Local Packaging")
    })
  })

  describe("appendOperationalData - Multi-Domain Operational Bridge", () => {
    it("appends operational suppliers and projects with correct row shapes", async () => {
      const mockChain = (data: unknown) => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({ data, error: null }),
      })

      const mockSupabase = {
        from: vi.fn((table: string) => {
          if (table === "orders") return mockChain([])
          if (table === "expenses") return mockChain([])
          if (table === "products") return mockChain([])
          if (table === "suppliers")
            return mockChain([
              {
                id: "sup-1",
                name: "Apex Coffee Roasters",
                code: "SUP-A",
                location: "Seattle",
                reliability: 96,
                average_lead_time: 4,
                price_change_percent: 0,
                status: "Active",
              },
            ])
          if (table === "projects")
            return mockChain([
              {
                id: "proj-1",
                name: "POS Hardware Rollout",
                code: "PRJ-01",
                status: "in-progress",
                start_date: "2026-09-01",
                expected_end_date: "2026-11-30",
                contract_value: 50000,
                estimated_cost: 45000,
                actual_cost: 20000,
              },
            ])
          return mockChain([])
        }),
      }

      vi.doMock("@/lib/supabase/server", () => ({
        createClient: vi.fn().mockResolvedValue(mockSupabase),
      }))

      const { appendOperationalData } = await import("@/lib/pos-integration")
      const rows: Array<{ datasetId: string; rowNumber: number; row: Record<string, unknown> }> = []
      const result = await appendOperationalData("biz-123", rows)

      const supplierRows = result.filter((r) => r.datasetId === "pos-suppliers")
      expect(supplierRows.length).toBe(1)
      expect(supplierRows[0].row.supplier_name).toBe("Apex Coffee Roasters")
      expect(supplierRows[0].row.lead_time).toBe(4)

      const projectRows = result.filter((r) => r.datasetId === "pos-projects")
      expect(projectRows.length).toBe(1)
      expect(projectRows[0].row.project_name).toBe("POS Hardware Rollout")
      expect(projectRows[0].row.progress).toBe(44)
    })
  })
})
