/**
 * Tests for entities route: business-metrics functions used by /entities page
 * and EntitiesView rendering contract.
 */

import { describe, it, expect } from "vitest"
import {
  computeCustomerMetrics,
  computeProductMetrics,
  computeSupplierMetrics,
} from "../src/lib/business-metrics"

// ---------------------------------------------------------------------------
// Helpers — minimal SalesRow shapes
// ---------------------------------------------------------------------------

function makeSalesRow(
  overrides: Partial<{
    customer_name: string
    product_name: string
    product_id: string
    category: string
    total_amount: number
    quantity: number
  }> = {}
): Record<string, unknown> {
  return {
    customer_name: "Acme Corp",
    product_name: "Widget A",
    product_id: "P001",
    category: "Electronics",
    total_amount: 100,
    quantity: 1,
    ...overrides,
  }
}

function makeSupplierRow(
  overrides: Partial<{
    name: string
    average_lead_time: number | null
    reliability: number | null
    status: string
  }> = {}
): Record<string, unknown> {
  return {
    name: "Supplier X",
    average_lead_time: 5,
    reliability: 90,
    status: "active",
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// computeCustomerMetrics
// ---------------------------------------------------------------------------

describe("computeCustomerMetrics", () => {
  it("returns empty results when given zero rows", () => {
    const result = computeCustomerMetrics([])
    expect(result.uniqueCount).toBe(0)
    expect(result.topCustomers).toHaveLength(0)
    expect(result.repeatCount).toBe(0)
  })

  it("aggregates a single customer correctly", () => {
    const rows = [
      makeSalesRow({ customer_name: "Acme", total_amount: 200, quantity: 2 }),
      makeSalesRow({ customer_name: "Acme", total_amount: 300, quantity: 3 }),
    ]
    const result = computeCustomerMetrics(rows)
    expect(result.uniqueCount).toBe(1)
    expect(result.topCustomers[0].name).toBe("Acme")
    expect(result.topCustomers[0].revenue).toBe(500)
    expect(result.topCustomers[0].orders).toBe(2)
    expect(result.topCustomers[0].units).toBe(5)
  })

  it("caps topCustomers at 25 but preserves uniqueCount when >25 distinct customers", () => {
    // Create 30 distinct customers, each with 1 order
    const rows = Array.from({ length: 30 }, (_, i) =>
      makeSalesRow({ customer_name: `Customer ${String(i + 1).padStart(2, "0")}`, total_amount: 100 + i })
    )
    const result = computeCustomerMetrics(rows)
    expect(result.uniqueCount).toBe(30)
    expect(result.topCustomers.length).toBeLessThanOrEqual(25)
    // Top 25 by revenue — last customer has highest revenue (index 29 → amount 129)
    expect(result.topCustomers[0].revenue).toBeGreaterThanOrEqual(result.topCustomers[24].revenue)
  })

  it("computes revenue share summing to 100% across all returned customers", () => {
    const rows = [
      makeSalesRow({ customer_name: "A", total_amount: 600 }),
      makeSalesRow({ customer_name: "B", total_amount: 400 }),
    ]
    const result = computeCustomerMetrics(rows)
    const totalShare = result.topCustomers.reduce((sum, c) => sum + c.share, 0)
    expect(Math.round(totalShare)).toBe(100)
  })

  it("counts repeat customers (>1 order)", () => {
    const rows = [
      makeSalesRow({ customer_name: "Repeat", total_amount: 100 }),
      makeSalesRow({ customer_name: "Repeat", total_amount: 100 }),
      makeSalesRow({ customer_name: "OneTime", total_amount: 100 }),
    ]
    const result = computeCustomerMetrics(rows)
    expect(result.repeatCount).toBe(1)
    expect(result.uniqueCount).toBe(2)
  })
})

// ---------------------------------------------------------------------------
// computeProductMetrics
// ---------------------------------------------------------------------------

describe("computeProductMetrics", () => {
  it("returns empty results when given zero rows", () => {
    const result = computeProductMetrics([])
    expect(result.uniqueCount).toBe(0)
    expect(result.topProducts).toHaveLength(0)
  })

  it("aggregates a single product correctly", () => {
    // Note: product identity key is determined by schema priority order: product_id > product_name
    // When product_id is present it becomes the map key (and display name); product_name is not used
    const rows = [
      makeSalesRow({ product_name: "Widget", product_id: "P1", total_amount: 150, quantity: 3 }),
      makeSalesRow({ product_name: "Widget", product_id: "P1", total_amount: 250, quantity: 5 }),
    ]
    const result = computeProductMetrics(rows)
    expect(result.uniqueCount).toBe(1)
    // id/name is the product_id value (first in schema priority) — "P1"
    expect(result.topProducts[0].id).toBe("P1")
    expect(result.topProducts[0].revenue).toBe(400)
    expect(result.topProducts[0].units).toBe(8)
    expect(result.topProducts[0].orders).toBe(2)
  })

  it("caps topProducts at 25 but preserves uniqueCount when >25 distinct products", () => {
    const rows = Array.from({ length: 30 }, (_, i) =>
      makeSalesRow({
        product_name: `Product ${String(i + 1).padStart(2, "0")}`,
        product_id: `P${i + 1}`,
        total_amount: 100 + i,
      })
    )
    const result = computeProductMetrics(rows)
    expect(result.uniqueCount).toBe(30)
    expect(result.topProducts.length).toBeLessThanOrEqual(25)
  })

  it("attaches category from sales row", () => {
    const rows = [makeSalesRow({ product_name: "Gadget", product_id: "G1", category: "Tech" })]
    const result = computeProductMetrics(rows)
    expect(result.topProducts[0].category).toBe("Tech")
  })
})

// ---------------------------------------------------------------------------
// computeSupplierMetrics
// ---------------------------------------------------------------------------

describe("computeSupplierMetrics", () => {
  it("returns empty results when given zero rows", () => {
    const result = computeSupplierMetrics([])
    expect(result.items).toHaveLength(0)
  })

  it("classifies a supplier with good metrics as Low risk", () => {
    // reliability=95 (≥80), lead_time=3 (<10), status=active → riskScore=0
    const rows = [makeSupplierRow({ name: "GoodSupplier", average_lead_time: 3, reliability: 95, status: "active" })]
    const result = computeSupplierMetrics(rows)
    expect(result.items[0].riskLevel).toBe("Low")
    expect(result.items[0].riskScore).toBe(0)
  })

  it("classifies a supplier with elevated lead time as at least Medium risk", () => {
    // lead_time=12 (≥10) → +1 score; reliability=90 (≥80), status=active → riskScore=1 → Medium
    const rows = [makeSupplierRow({ name: "SlowSupplier", average_lead_time: 12, reliability: 90, status: "active" })]
    const result = computeSupplierMetrics(rows)
    expect(result.items[0].riskLevel).toBe("Medium")
    expect(result.items[0].riskScore).toBeGreaterThanOrEqual(1)
  })

  it("classifies a supplier with low reliability as at least Medium risk", () => {
    // reliability=70 (<80) → +1; lead_time=5 (<10), status=active → riskScore=1 → Medium
    const rows = [makeSupplierRow({ name: "Unreliable", average_lead_time: 5, reliability: 70, status: "active" })]
    const result = computeSupplierMetrics(rows)
    expect(result.items[0].riskLevel).toBe("Medium")
  })

  it("classifies a supplier with suspicious status keyword as High risk", () => {
    // status contains "delayed" → +2; lead_time=12 (+1), reliability=70 (+1) → score≥3 → High
    const rows = [makeSupplierRow({ name: "BadSupplier", average_lead_time: 12, reliability: 70, status: "delayed" })]
    const result = computeSupplierMetrics(rows)
    expect(result.items[0].riskLevel).toBe("High")
    expect(result.items[0].riskScore).toBeGreaterThanOrEqual(3)
  })

  it("handles missing lead_time column (no schema field) without crashing", () => {
    // Omit the average_lead_time field entirely so schema detection finds no leadTime column
    const rows = [{ supplier_name: "NoLeadTime", reliability: 90, status: "active" }]
    expect(() => computeSupplierMetrics(rows)).not.toThrow()
    const result = computeSupplierMetrics(rows)
    expect(result.items[0].leadTime).toBeNull()
    expect(result.items[0].name).toBe("NoLeadTime")
  })

  it("handles missing reliability column (no schema field) without crashing", () => {
    // Omit reliability field so schema detection finds no reliability column
    const rows = [{ supplier_name: "NoReliability", average_lead_time: 5, status: "active" }]
    expect(() => computeSupplierMetrics(rows)).not.toThrow()
    const result = computeSupplierMetrics(rows)
    expect(result.items[0].name).toBe("NoReliability")
    // Reliability column absent → SupplierItem.reliability is null (schema guard)
    expect(result.items[0].reliability).toBeNull()
    expect(result.items[0].riskLevel).toBeDefined()
  })

  it("handles row with no supplier metric fields — falls back to unknown name, Insufficient Evidence", () => {
    // Row with only supplier_name — no lead_time, no reliability, no risk status keywords
    const rows = [{ supplier_name: "Bare" }]
    const result = computeSupplierMetrics(rows)
    expect(result.items[0].riskLevel).toBe("Insufficient Evidence")
    expect(result.items[0].name).toBe("Bare")
  })
})

// ---------------------------------------------------------------------------
// EntitiesView data contract — structural checks (no DOM rendering)
// ---------------------------------------------------------------------------

describe("EntitiesView data contract", () => {
  it("hasAnyData is false when all counts are zero", () => {
    // Mirrors the hasAnyData logic in EntitiesView
    const props = {
      customers: [],
      products: [],
      suppliers: [],
      directEntities: [],
      directEntitiesTotal: 0,
    }
    const totalInView =
      props.customers.length + props.products.length + props.suppliers.length + props.directEntities.length
    const hasAnyData = totalInView > 0 || props.directEntitiesTotal > 0
    expect(hasAnyData).toBe(false)
  })

  it("hasAnyData is true when directEntitiesTotal > 0 even with no in-memory rows", () => {
    const props = {
      customers: [],
      products: [],
      suppliers: [],
      directEntities: [],
      directEntitiesTotal: 5,
    }
    const totalInView =
      props.customers.length + props.products.length + props.suppliers.length + props.directEntities.length
    const hasAnyData = totalInView > 0 || props.directEntitiesTotal > 0
    expect(hasAnyData).toBe(true)
  })

  it("PartialNotice shows when showing < total", () => {
    // showing=25, total=100 → should render
    const showing = 25
    const total = 100
    const shouldRender = showing < total
    expect(shouldRender).toBe(true)
  })

  it("PartialNotice is suppressed when showing >= total", () => {
    const showing = 10
    const total = 10
    const shouldRender = showing < total
    expect(shouldRender).toBe(false)
  })

  it("directEntitiesError is propagated independently of entity counts", () => {
    // An error during entities query should not prevent supplier/customer data from showing
    const props = {
      customers: [{ id: "c1", name: "Acme", orders: 1, revenue: 100, units: 1, averageOrderValue: 100, share: 100 }],
      directEntitiesError: "permission denied",
      directEntities: [],
      directEntitiesTotal: 0,
    }
    // With customers present, hasAnyData is true despite directory error
    const totalInView = props.customers.length + props.directEntities.length
    const hasAnyData = totalInView > 0 || props.directEntitiesTotal > 0
    expect(hasAnyData).toBe(true)
    expect(props.directEntitiesError).toBe("permission denied")
  })
})
