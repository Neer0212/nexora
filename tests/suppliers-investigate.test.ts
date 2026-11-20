/**
 * Comprehensive tests for Supplier Intelligence (/suppliers):
 * - Operational supplier integration & directory fields
 * - Uploaded supplier records & alternate column mappings
 * - Supplier identity and reconciliation
 * - Purchase history aggregation & procurement spend
 * - Supplier-product relationships
 * - Lead-time calculations (provided vs observed) & missing lead times
 * - Deterministic risk scoring and classifications (Verified, Potential, Low, Insufficient)
 * - Insufficient evidence handling
 * - Empty directories & mixed provenance
 * - Workspace isolation & database error resiliency
 */

import { describe, it, expect, vi } from "vitest"
import {
  computeSupplierMetrics,
  isPurchaseRow,
} from "../src/lib/business-metrics"
import {
  buildCompositeEntityKey,
  reconcileEntities,
  detectWorkspaceSourceComposition,
} from "../src/lib/provenance"

describe("Supplier Intelligence Architecture", () => {
  // -------------------------------------------------------------------------
  // 1. Operational supplier integration
  // -------------------------------------------------------------------------
  it("integrates operational supplier directory fields correctly", () => {
    const operationalRows = [
      {
        id: "sup-001",
        name: "Summit Coffee Roasters",
        code: "SCR",
        location: "Portland, OR",
        contact_name: "Sarah Jenkins",
        email: "sarah@summitroasters.com",
        phone: "+1-555-0199",
        average_lead_time: 4,
        reliability: 98,
        status: "Active",
        source: "operational-ledger",
      },
    ]

    const metrics = computeSupplierMetrics(operationalRows)
    expect(metrics.count).toBe(1)
    expect(metrics.activeSupplierCount).toBe(1)

    const s = metrics.items[0]
    expect(s.id).toBe("sup-001")
    expect(s.name).toBe("Summit Coffee Roasters")
    expect(s.code).toBe("SCR")
    expect(s.location).toBe("Portland, OR")
    expect(s.contactName).toBe("Sarah Jenkins")
    expect(s.email).toBe("sarah@summitroasters.com")
    expect(s.phone).toBe("+1-555-0199")
    expect(s.leadTime).toBe(4)
    expect(s.leadTimeBasis).toBe("Provided")
    expect(s.reliability).toBe(98)
    expect(s.status).toBe("Active")
    expect(s.riskLevel).toBe("Low")
    expect(s.riskClassification).toBe("Low Risk")
  })

  // -------------------------------------------------------------------------
  // 2. Uploaded supplier records & alternative column mappings
  // -------------------------------------------------------------------------
  it("processes uploaded vendor spreadsheets with alternative column names", () => {
    const uploadedRows = [
      {
        vendor_name: "Cascade Packaging Co",
        lead_time_days: 12,
        reliability_score: 75,
        supplier_status: "Active",
      },
    ]

    const metrics = computeSupplierMetrics(uploadedRows)
    expect(metrics.count).toBe(1)
    const s = metrics.items[0]
    expect(s.name).toBe("Cascade Packaging Co")
    expect(s.leadTime).toBe(12)
    expect(s.reliability).toBe(75)
    // leadTime >= 10 (+1) and reliability < 80 (+1) -> score 2 -> Medium
    expect(s.riskScore).toBe(2)
    expect(s.riskLevel).toBe("Medium")
    expect(s.riskClassification).toBe("Potential Risk")
  })

  // -------------------------------------------------------------------------
  // 3. Supplier identity and reconciliation
  // -------------------------------------------------------------------------
  it("reconciles operational and uploaded suppliers without duplicating known entities", () => {
    type TestSupplier = {
      id: string
      name: string
      code?: string
      location?: string
      average_lead_time?: number
    }

    const operationalSuppliers: TestSupplier[] = [
      { id: "sup-1", name: "Peak Dairy", code: "PD-01", average_lead_time: 2 },
    ]
    const uploadedSuppliers: TestSupplier[] = [
      { id: "up-1", name: "Peak Dairy", code: "PD-01", location: "Seattle" },
      { id: "up-2", name: "Highland Syrup", code: "HS-01", location: "Vermont" },
    ]

    const { reconciled, operationalCount, uploadedCount, overlapCount } = reconcileEntities(
      operationalSuppliers,
      uploadedSuppliers,
      "supplier"
    )

    expect(operationalCount).toBe(1)
    expect(uploadedCount).toBe(2)
    expect(overlapCount).toBe(1) // Peak Dairy overlaps
    expect(reconciled).toHaveLength(2) // Peak Dairy (operational) + Highland Syrup (uploaded)

    // Key generation enforces code and domain
    const key1 = buildCompositeEntityKey("Peak Dairy", "PD-01", "supplier")
    const key2 = buildCompositeEntityKey("Peak Dairy", "OTHER-CODE", "supplier")
    expect(key1).not.toBe(key2) // Must not merge if codes conflict
  })

  // -------------------------------------------------------------------------
  // 4. Purchase history aggregation & 5. Supplier-product relationships
  // -------------------------------------------------------------------------
  it("aggregates purchasing volume, orders count, and associated products per supplier", () => {
    const supplierRows = [
      { id: "sup-1", name: "Apex Roasters", status: "Active", average_lead_time: 5, reliability: 95 },
      { id: "sup-2", name: "Bakery Direct", status: "Active", average_lead_time: 3, reliability: 99 },
    ]

    const purchaseRows = [
      {
        purchase_id: "po-1",
        purchase_number: "PO-101",
        supplier_id: "sup-1",
        total_amount: 1500,
        order_date: "2026-10-01",
        products: ["Espresso Beans", "Cold Brew Blend"],
      },
      {
        purchase_id: "po-2",
        purchase_number: "PO-102",
        supplier_id: "sup-1",
        total_amount: 1000,
        order_date: "2026-10-15",
        products: ["Espresso Beans", "Decaf Blend"],
      },
      {
        purchase_id: "po-3",
        purchase_number: "PO-103",
        supplier_id: "sup-2",
        total_amount: 500,
        order_date: "2026-10-10",
        products: ["Croissants"],
      },
    ]

    const metrics = computeSupplierMetrics(supplierRows, undefined, purchaseRows)
    expect(metrics.count).toBe(2)
    expect(metrics.totalProcurementSpend).toBe(3000)

    const apex = metrics.items.find((s) => s.name === "Apex Roasters")!
    expect(apex.totalSpend).toBe(2500)
    expect(apex.purchaseCount).toBe(2)
    expect(apex.lastPurchaseDate).toBe("2026-10-15")
    // Unique products supplied: Espresso Beans, Cold Brew Blend, Decaf Blend
    expect(apex.productsSupplied).toHaveLength(3)
    expect(apex.productsSupplied).toContain("Espresso Beans")
    expect(apex.productsSupplied).toContain("Cold Brew Blend")
    expect(apex.productsSupplied).toContain("Decaf Blend")
    // Concentration: 2500 / 3000 = 83.3% -> concentration risk factor!
    expect(apex.procurementSharePercent).toBe(83.3)
    expect(apex.riskFactors?.some((f) => f.includes("Concentration risk"))).toBe(true)

    const bakery = metrics.items.find((s) => s.name === "Bakery Direct")!
    expect(bakery.totalSpend).toBe(500)
    expect(bakery.purchaseCount).toBe(1)
    expect(bakery.productsSupplied).toEqual(["Croissants"])
  })

  // -------------------------------------------------------------------------
  // 6. Lead-time calculations (Provided vs Observed)
  // -------------------------------------------------------------------------
  it("calculates observed lead time from delivery dates when supplier has no provided lead time", () => {
    const supplierRows = [
      {
        id: "sup-obs",
        name: "Observed Supplier",
        average_lead_time: null, // No registry lead time
        reliability: 90,
      },
    ]

    const purchaseRows = [
      {
        purchase_number: "PO-OBS-1",
        supplier_id: "sup-obs",
        order_date: "2026-10-01",
        expected_date: "2026-10-07",
        received_date: "2026-10-06", // 5 days lead time
        total_amount: 400,
      },
      {
        purchase_number: "PO-OBS-2",
        supplier_id: "sup-obs",
        order_date: "2026-10-10",
        expected_date: "2026-10-18",
        received_date: "2026-10-17", // 7 days lead time
        total_amount: 600,
      },
    ]

    const metrics = computeSupplierMetrics(supplierRows, undefined, purchaseRows)
    const s = metrics.items[0]
    // Average observed = (5 + 7) / 2 = 6 days
    expect(s.leadTime).toBe(6)
    expect(s.leadTimeBasis).toBe("Observed")
  })

  // -------------------------------------------------------------------------
  // 7. Missing lead-time values
  // -------------------------------------------------------------------------
  it("handles missing lead-time safely and reports it as unavailable rather than fabricating zero", () => {
    const supplierRows = [
      {
        name: "Unknown Lead Supplier",
        average_lead_time: null,
        reliability: null,
      },
    ]

    const metrics = computeSupplierMetrics(supplierRows)
    const s = metrics.items[0]
    expect(s.leadTime).toBeNull()
    expect(s.leadTimeBasis).toBe("Unavailable")
  })

  // -------------------------------------------------------------------------
  // 8. Reliability and risk classifications
  // -------------------------------------------------------------------------
  it("classifies documented late deliveries as Verified Risk", () => {
    const supplierRows = [
      {
        id: "sup-late",
        name: "Late Logistics",
        average_lead_time: 5,
        reliability: 90,
        status: "Active",
      },
    ]

    const purchaseRows = [
      {
        purchase_number: "PO-L1",
        supplier_id: "sup-late",
        order_date: "2026-10-01",
        expected_date: "2026-10-05",
        received_date: "2026-10-08", // Late by 3 days!
        total_amount: 1000,
      },
    ]

    const metrics = computeSupplierMetrics(supplierRows, undefined, purchaseRows)
    const s = metrics.items[0]
    expect(s.lateDeliveryCount).toBe(1)
    expect(s.riskClassification).toBe("Verified Risk")
    expect(s.riskFactors?.some((f) => f.includes("arrived after expected delivery date"))).toBe(true)
  })

  // -------------------------------------------------------------------------
  // 9. Insufficient evidence handling
  // -------------------------------------------------------------------------
  it("classifies new suppliers without metrics as Insufficient Evidence rather than penalized", () => {
    const supplierRows = [
      {
        name: "Brand New Supplier",
        average_lead_time: null,
        reliability: null,
        status: "Active",
      },
    ]

    const metrics = computeSupplierMetrics(supplierRows)
    const s = metrics.items[0]
    expect(s.riskClassification).toBe("Insufficient Evidence")
    expect(s.riskLevel).toBe("Insufficient Evidence")
    expect(s.riskFactors?.[0]).toContain("No lead time, reliability ratings, or purchase orders recorded yet.")
  })

  // -------------------------------------------------------------------------
  // 10. Empty supplier directories
  // -------------------------------------------------------------------------
  it("returns zero metrics when no supplier data exists", () => {
    const metrics = computeSupplierMetrics([])
    expect(metrics.count).toBe(0)
    expect(metrics.riskyCount).toBe(0)
    expect(metrics.averageLeadTime).toBeNull()
    expect(metrics.hasReliabilityData).toBe(false)
    expect(metrics.items).toHaveLength(0)
  })

  // -------------------------------------------------------------------------
  // 11. Mixed provenance
  // -------------------------------------------------------------------------
  it("accurately classifies workspace provenance for suppliers", () => {
    const datasets = [
      { id: "pos-suppliers", name: "Operational Suppliers", fileName: "operational-ledger" },
      { id: "upload-1", name: "Vendor List", fileName: "vendors.csv", source_type: null },
    ]

    const opRows = [{ datasetId: "pos-suppliers" }]
    const sheetRows = [{ datasetId: "upload-1" }]
    const hybridRows = [{ datasetId: "pos-suppliers" }, { datasetId: "upload-1" }]

    expect(detectWorkspaceSourceComposition(datasets, opRows).type).toBe("operational")
    expect(detectWorkspaceSourceComposition(datasets, sheetRows).type).toBe("sheets")
    expect(detectWorkspaceSourceComposition(datasets, hybridRows).type).toBe("hybrid")
  })

  // -------------------------------------------------------------------------
  // 12. Workspace isolation
  // -------------------------------------------------------------------------
  it("ensures operational bridge filters suppliers by business_id", async () => {
    vi.resetModules()
    const mockFrom = vi.fn().mockImplementation(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockImplementation((col: string, val: string) => {
        expect(col).toBe("business_id")
        expect(val).toBe("test-biz-999")
        return Promise.resolve({ data: [], error: null })
      }),
    }))

    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn().mockResolvedValue({ from: mockFrom }),
    }))

    const { appendOperationalData } = await import("../src/lib/pos-integration")
    const rows = await appendOperationalData("test-biz-999", [])
    expect(Array.isArray(rows)).toBe(true)
  })

  // -------------------------------------------------------------------------
  // 13. Database and permission failures
  // -------------------------------------------------------------------------
  it("surfaces database query failures instead of reporting incomplete suppliers", async () => {
    vi.resetModules()
    const mockFrom = vi.fn().mockImplementation(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ data: null, error: { message: "relation purchases does not exist" } }),
    }))

    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn().mockResolvedValue({ from: mockFrom }),
    }))

    const { appendOperationalData } = await import("../src/lib/pos-integration")
    await expect(appendOperationalData("biz-fail", [])).rejects.toThrow("relation purchases does not exist")
  })

  // -------------------------------------------------------------------------
  // Helper: isPurchaseRow
  // -------------------------------------------------------------------------
  it("correctly identifies purchase rows vs master supplier rows", () => {
    expect(isPurchaseRow({ purchase_number: "PO-1" })).toBe(true)
    expect(isPurchaseRow({ datasetId: "pos-purchases" })).toBe(true)
    expect(isPurchaseRow({ transaction_type: "purchase", supplier_id: "s1" })).toBe(true)
    expect(isPurchaseRow({ name: "Supplier Corp", average_lead_time: 5 })).toBe(false)
  })
})
