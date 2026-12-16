import { describe, expect, it } from "vitest"
import { assertAutopsyDataUsable, AutopsyDataUnavailableError } from "@/lib/autopsy-data"
import type { WorkspaceData } from "@/lib/workspace-data"

function workspace(rows: WorkspaceData["rows"] = []): WorkspaceData {
  return {
    context: {
      businessId: "business-a",
      businessName: "Test business",
      currencyCode: "USD",
      industryConfig: {},
    } as WorkspaceData["context"],
    datasets: [],
    rows,
  }
}

describe("Business Autopsy source reliability", () => {
  it.each([
    ["sales", { revenue: "bad", quantity: 2, date: "2026-10-01" }],
    ["sales", { revenue: 0, quantity: 2, date: "not-a-date" }],
    ["sales", { revenue: 0, date: "2026-10-01" }],
    ["inventory", { product: "Tea", stock: "unknown" }],
    ["inventory", { product: "Tea" }],
    ["inventory", { product: "Tea", stock: 3, unit_cost: "not recorded as a number" }],
    ["suppliers", { supplier: "Vendor", lead_time_days: "unknown" }],
    ["suppliers", { supplier_id: "vendor-1", purchase_id: "purchase-1" }],
    ["finance", { category: "Rent", amount: "unknown" }],
  ] as const)("rejects malformed %s records instead of computing metrics", (datasetKind, row) => {
    expect(() => assertAutopsyDataUsable(workspace([
      { datasetId: "source", datasetKind, row } as WorkspaceData["rows"][number],
    ]))).toThrow(AutopsyDataUnavailableError)
  })

  it("accepts successful empty domains and genuine numeric zeroes", () => {
    expect(() => assertAutopsyDataUsable(workspace())).not.toThrow()
    expect(() => assertAutopsyDataUsable(workspace([
      { datasetId: "orders", datasetKind: "sales", row: { revenue: 0, quantity: 0, date: "2026-10-01" } },
      { datasetId: "stock", datasetKind: "inventory", row: { product: "Empty shelf", stock: 0, unit_cost: null } },
      { datasetId: "vendors", datasetKind: "suppliers", row: { supplier: "Vendor", lead_time_days: null } },
      { datasetId: "expenses", datasetKind: "finance", row: { amount: 0 } },
    ]))).not.toThrow()
  })

  it("keeps nullable inventory unit costs valid because valuation is optional", () => {
    expect(() => assertAutopsyDataUsable(workspace([
      { datasetId: "stock", datasetKind: "inventory", row: { product: "Tea", stock: 3, unit_cost: null } },
    ]))).not.toThrow()
  })

  it("rejects malformed workspace and row shapes before diagnosis", () => {
    expect(() => assertAutopsyDataUsable(null as unknown as WorkspaceData)).toThrow(AutopsyDataUnavailableError)
    expect(() => assertAutopsyDataUsable({
      ...workspace(),
      context: { ...workspace().context, businessName: "" },
    })).toThrow(AutopsyDataUnavailableError)
    expect(() => assertAutopsyDataUsable(workspace([
      { datasetId: "sales", datasetKind: "sales", row: [] } as unknown as WorkspaceData["rows"][number],
    ]))).toThrow(AutopsyDataUnavailableError)
  })
})
