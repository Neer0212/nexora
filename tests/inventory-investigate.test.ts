/**
 * Comprehensive tests for Inventory Investigation (/inventory):
 * - Operational inventory integration
 * - Uploaded inventory datasets & mixed sources
 * - Empty inventory & missing/zero stock handling
 * - Missing opening balances & movement transactions
 * - Stock movement calculations (purchases, sales, returns, adjustments)
 * - Inventory valuation (complete, partial, unavailable)
 * - Stockout runway & replenishment intelligence
 * - Workspace isolation & database error handling
 * - Source provenance classification
 */

import { describe, it, expect, vi } from "vitest"
import {
  computeInventoryMetrics,
  computeMovementMetrics,
  computeReplenishmentIntelligence,
  isInventoryMovementRow,
  type InventoryItem,
} from "../src/lib/business-metrics"
import { detectWorkspaceSourceComposition } from "../src/lib/provenance"

describe("Inventory Investigation Architecture", () => {
  // -------------------------------------------------------------------------
  // 1. Operational inventory integration
  // -------------------------------------------------------------------------
  it("integrates operational product records into inventory items", () => {
    const operationalRows = [
      {
        product_id: "prod-1",
        product: "Artisan Dark Roast",
        product_name: "Artisan Dark Roast",
        sku: "ADR-001",
        unit: "kg",
        stock_qty: 35,
        unit_cost: 15,
        reorder_level: 20,
        source: "operational-ledger",
      },
    ]

    const metrics = computeInventoryMetrics(operationalRows)
    expect(metrics.recordCount).toBe(1)
    expect(metrics.items[0].product).toBe("Artisan Dark Roast")
    expect(metrics.items[0].sku).toBe("ADR-001")
    expect(metrics.items[0].currentStock).toBe(35)
    expect(metrics.items[0].unitCost).toBe(15)
    expect(metrics.items[0].inventoryValue).toBe(35 * 15)
    expect(metrics.items[0].status).toBe("Healthy")
  })

  // -------------------------------------------------------------------------
  // 2. Uploaded inventory datasets
  // -------------------------------------------------------------------------
  it("processes uploaded inventory sheets with alternative column names", () => {
    const uploadedRows = [
      {
        item: "Steel Widget A",
        quantity_in_stock: 4,
        reorder_level: 10,
        unit_cost: 25,
        warehouse: "North Hub",
      },
      {
        item: "Brass Widget B",
        quantity_in_stock: 20,
        reorder_level: 10,
        unit_cost: 40,
        warehouse: "South Hub",
      },
    ]

    const metrics = computeInventoryMetrics(uploadedRows)
    expect(metrics.recordCount).toBe(2)
    expect(metrics.items[0].product).toBe("Steel Widget A")
    expect(metrics.items[0].currentStock).toBe(4)
    expect(metrics.items[0].status).toBe("Critical") // 4 <= 10 * 0.5
    expect(metrics.items[1].product).toBe("Brass Widget B")
    expect(metrics.items[1].currentStock).toBe(20)
    expect(metrics.items[1].status).toBe("Healthy")
  })

  // -------------------------------------------------------------------------
  // 3. Mixed operational and uploaded sources
  // -------------------------------------------------------------------------
  it("separates stock balances from movement rows in a mixed dataset", () => {
    const mixedRows = [
      // Balance row
      {
        product: "Whole Milk",
        stock_qty: 12,
        reorder_level: 15,
        unit_cost: 2.5,
      },
      // Movement row
      {
        product: "Whole Milk",
        transaction_type: "purchase",
        quantity: 50,
        unit_cost: 2.5,
        transaction_date: "2026-10-15",
      },
    ]

    const balanceMetrics = computeInventoryMetrics(mixedRows)
    // Movement row must not be counted as a second stock item
    expect(balanceMetrics.recordCount).toBe(1)
    expect(balanceMetrics.items[0].product).toBe("Whole Milk")
    expect(balanceMetrics.items[0].currentStock).toBe(12)

    const movementMetrics = computeMovementMetrics(mixedRows)
    expect(movementMetrics.movementCount).toBe(1)
    expect(movementMetrics.totalReceived).toBe(50)
  })

  // -------------------------------------------------------------------------
  // 4. Empty inventory
  // -------------------------------------------------------------------------
  it("handles completely empty inventory gracefully", () => {
    const metrics = computeInventoryMetrics([])
    expect(metrics.recordCount).toBe(0)
    expect(metrics.items).toHaveLength(0)
    expect(metrics.totalValue).toBe(0)
    expect(metrics.lowStockCount).toBe(0)
    expect(metrics.outOfStockCount).toBe(0)

    const movements = computeMovementMetrics([])
    expect(movements.movementCount).toBe(0)
    expect(movements.hasMovements).toBe(false)
    expect(movements.totalReceived).toBe(0)
  })

  // -------------------------------------------------------------------------
  // 5. Missing stock quantities vs 6. Genuine zero stock
  // -------------------------------------------------------------------------
  it("distinguishes missing stock quantities from genuine zero stock", () => {
    const rows = [
      // Product with missing stock quantity (null)
      {
        product: "Uncounted Item",
        stock_qty: null,
        reorder_level: 10,
        unit_cost: 20,
      },
      // Product with genuine zero stock
      {
        product: "Stocked Out Item",
        stock_qty: 0,
        reorder_level: 10,
        unit_cost: 20,
      },
      // Product with positive stock
      {
        product: "In Stock Item",
        stock_qty: 25,
        reorder_level: 10,
        unit_cost: 20,
      },
    ]

    const metrics = computeInventoryMetrics(rows)
    expect(metrics.recordCount).toBe(3)

    const uncounted = metrics.items.find((i) => i.product === "Uncounted Item")!
    expect(uncounted.currentStock).toBeNull()
    expect(uncounted.status).toBe("Unavailable")
    expect(uncounted.inventoryValue).toBeNull()

    const stockedOut = metrics.items.find((i) => i.product === "Stocked Out Item")!
    expect(stockedOut.currentStock).toBe(0)
    expect(stockedOut.status).toBe("Out of stock")
    expect(stockedOut.inventoryValue).toBe(0)

    // Uncounted item must NOT be classified as out of stock
    expect(metrics.outOfStockCount).toBe(1)
    expect(metrics.unknownStockCount).toBe(1)
  })

  // -------------------------------------------------------------------------
  // 7. Missing opening balances & movement transactions
  // -------------------------------------------------------------------------
  it("computes movement summaries without fabricating an opening balance", () => {
    const transactions = [
      {
        product: "Espresso Beans",
        transaction_type: "purchase",
        quantity: 100,
        transaction_date: "2026-10-01",
        reference: "PO-1001",
      },
      {
        product: "Espresso Beans",
        transaction_type: "sale",
        quantity: -40,
        transaction_date: "2026-10-05",
        reference: "ORD-501",
      },
      {
        product: "Espresso Beans",
        transaction_type: "return",
        quantity: 5,
        transaction_date: "2026-10-06",
        reference: "RET-001",
      },
      {
        product: "Espresso Beans",
        transaction_type: "adjustment",
        quantity: -2,
        transaction_date: "2026-10-08",
        reference: "ADJ-001",
      },
    ]

    const movements = computeMovementMetrics(transactions)
    expect(movements.movementCount).toBe(4)
    expect(movements.totalReceived).toBe(100)
    expect(movements.totalIssued).toBe(40)
    expect(movements.totalReturned).toBe(5)
    expect(movements.totalAdjusted).toBe(-2)
    // Net = 100 - 40 + 5 + (-2) = 63
    expect(movements.netMovement).toBe(63)
    expect(movements.startDate).toBe("2026-10-01")
    expect(movements.endDate).toBe("2026-10-08")
    expect(movements.hasMovements).toBe(true)
  })

  // -------------------------------------------------------------------------
  // 8. Incomplete transaction history
  // -------------------------------------------------------------------------
  it("handles transactions with missing optional fields safely", () => {
    const incompleteTransactions = [
      {
        product: "Mystery Item",
        transaction_type: "purchase",
        quantity: 10,
        // No date, reference, unit_cost, or supplier
      },
    ]

    const movements = computeMovementMetrics(incompleteTransactions)
    expect(movements.movementCount).toBe(1)
    expect(movements.totalReceived).toBe(10)
    expect(movements.recentMovements[0].unitCost).toBeNull()
    expect(movements.recentMovements[0].reference).toBeNull()
    expect(movements.recentMovements[0].supplier).toBeNull()
    expect(movements.recentMovements[0].transactionDate).toBeNull()
  })

  // -------------------------------------------------------------------------
  // 9. Stock movement calculations
  // -------------------------------------------------------------------------
  it("correctly identifies movement rows vs balance rows via isInventoryMovementRow", () => {
    expect(isInventoryMovementRow({ transaction_type: "purchase", quantity: 10 })).toBe(true)
    expect(isInventoryMovementRow({ movement_type: "inbound", qty: 5 })).toBe(true)
    expect(isInventoryMovementRow({ datasetId: "pos-inventory-movements" })).toBe(true)
    expect(isInventoryMovementRow({ product_name: "Coffee", stock_qty: 50 })).toBe(false)
  })

  // -------------------------------------------------------------------------
  // 10. Inventory valuation with missing costs
  // -------------------------------------------------------------------------
  it("identifies partial valuation and excludes items with missing purchase cost", () => {
    const rows = [
      { product: "Item A", stock_qty: 10, unit_cost: 100 }, // value 1000
      { product: "Item B", stock_qty: 5, unit_cost: null },  // no cost
      { product: "Item C", stock_qty: 8, unit_cost: 50 },   // value 400
    ]

    const metrics = computeInventoryMetrics(rows)
    expect(metrics.recordCount).toBe(3)
    expect(metrics.valuedItemCount).toBe(2)
    expect(metrics.unvaluedItemCount).toBe(1)
    expect(metrics.isPartialValuation).toBe(true)
    expect(metrics.valuationCoveragePercent).toBe(67) // 2/3
    // Total value only sums items with verified costs: 1000 + 400 = 1400
    expect(metrics.totalValue).toBe(1400)

    const itemB = metrics.items.find((i) => i.product === "Item B")!
    expect(itemB.inventoryValue).toBeNull()
    expect(itemB.hasValuation).toBe(false)
  })

  it("reports totalValue as null when zero items have unit cost data", () => {
    const rows = [
      { product: "Item X", stock_qty: 10, unit_cost: null },
      { product: "Item Y", stock_qty: 20, unit_cost: null },
    ]

    const metrics = computeInventoryMetrics(rows)
    expect(metrics.recordCount).toBe(2)
    expect(metrics.valuedItemCount).toBe(0)
    expect(metrics.totalValue).toBeNull()
    expect(metrics.isPartialValuation).toBe(false)
  })

  // -------------------------------------------------------------------------
  // 11. Stockout runway calculations & 12. Supplier lead-time information
  // -------------------------------------------------------------------------
  it("computes defensible days of stock runway based on sales velocity", () => {
    const items: InventoryItem[] = [
      {
        product: "Vanilla Syrup",
        sku: "VS-01",
        currentStock: 30,
        reorderLevel: 20,
        unitCost: 10,
        inventoryValue: 300,
        hasValuation: true,
        status: "Healthy",
        warehouse: "Main",
      },
      {
        product: "Paper Cups",
        sku: "PC-01",
        currentStock: 0,
        reorderLevel: 100,
        unitCost: 0.1,
        inventoryValue: 0,
        hasValuation: true,
        status: "Out of stock",
        warehouse: "Main",
      },
      {
        product: "Obsolete Mug",
        sku: "OM-01",
        currentStock: 15,
        reorderLevel: 5,
        unitCost: 5,
        inventoryValue: 75,
        hasValuation: true,
        status: "Healthy",
        warehouse: "Main",
      },
    ]

    // 30 days of sales rows
    const salesRows = [
      // 60 units sold of Vanilla Syrup over 30 days = 2 units/day
      { product: "Vanilla Syrup", quantity: 60, order_date: "2026-10-01" },
      { product: "Vanilla Syrup", quantity: 0, order_date: "2026-10-30" }, // anchor 30 days
      // 0 units of Paper Cups or Obsolete Mug
    ]

    const replenishment = computeReplenishmentIntelligence(items, salesRows)
    expect(replenishment.observationDays).toBe(30)

    const vanilla = replenishment.items.find((i) => i.product === "Vanilla Syrup")!
    expect(vanilla.dailyRunRate).toBe(2)
    // 30 stock / 2 units per day = 15 days
    expect(vanilla.daysOfStock).toBe(15)
    expect(vanilla.runwayStatus).toBe("Healthy Runway")

    const cups = replenishment.items.find((i) => i.product === "Paper Cups")!
    expect(cups.currentStock).toBe(0)
    expect(cups.daysOfStock).toBe(0)
    expect(cups.runwayStatus).toBe("Stockout")
    expect(cups.recommendedReorderQty).toBe(100) // Reorder to threshold

    const mug = replenishment.items.find((i) => i.product === "Obsolete Mug")!
    expect(mug.dailyRunRate).toBeNull()
    expect(mug.daysOfStock).toBeNull()
    expect(mug.runwayStatus).toBe("No Sales Velocity")
  })

  // -------------------------------------------------------------------------
  // 13. Workspace isolation
  // -------------------------------------------------------------------------
  it("ensures operational bridge filters by business_id", async () => {
    vi.resetModules()
    const mockFrom = vi.fn().mockImplementation(() => {
      const query = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation((col: string, val: string) => {
          expect(col).toBe("business_id")
          expect(val).toBe("target-biz-123")
          return Promise.resolve({ data: [], error: null })
        }),
      }
      return query
    })

    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn().mockResolvedValue({ from: mockFrom }),
    }))

    const { appendOperationalData } = await import("../src/lib/pos-integration")
    const rows = await appendOperationalData("target-biz-123", [])
    expect(Array.isArray(rows)).toBe(true)
  })

  // -------------------------------------------------------------------------
  // 14. Database and permission failures
  // -------------------------------------------------------------------------
  it("surfaces database query failures instead of reporting incomplete inventory", async () => {
    vi.resetModules()
    const mockFrom = vi.fn().mockImplementation(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ data: null, error: { message: "permission denied for table products" } }),
    }))

    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn().mockResolvedValue({ from: mockFrom }),
    }))

    const { appendOperationalData } = await import("../src/lib/pos-integration")
    await expect(appendOperationalData("biz-err", [])).rejects.toThrow("permission denied for table products")
  })

  // -------------------------------------------------------------------------
  // 15. Demo and unknown provenance
  // -------------------------------------------------------------------------
  it("classifies source provenance honestly for demo and operational datasets", () => {
    const datasets = [
      { id: "pos-inventory", name: "POS Inventory Data", fileName: "pos-system" },
      { id: "demo-sheet", name: "Sample Stock", fileName: "sample_inventory.xlsx", source_type: "demo" },
    ]

    const operationalRows = [{ datasetId: "pos-inventory" }]
    const demoRows = [{ datasetId: "demo-sheet" }]
    const hybridRows = [{ datasetId: "pos-inventory" }, { datasetId: "demo-sheet" }]

    expect(detectWorkspaceSourceComposition(datasets, operationalRows).type).toBe("operational")
    expect(detectWorkspaceSourceComposition(datasets, demoRows).type).toBe("demo")
    expect(detectWorkspaceSourceComposition(datasets, hybridRows).type).toBe("hybrid")
  })
})
