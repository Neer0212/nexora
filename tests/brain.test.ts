/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach, describe, expect, it, vi } from "vitest";

type MockResult = { data: unknown; error: unknown; count: number | null };
type MockQuery = { filters: Array<[string, unknown]> };

let mockTables: Record<string, MockResult> = {};
let mockQueries: Record<string, MockQuery> = {};
const mockFrom = vi.fn((table: string) => {
  const result = mockTables[table];
  const query: MockQuery = { filters: [] };
  mockQueries[table] = query;
  const chain: any = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn((key: string, value: unknown) => {
      query.filters.push([key, value]);
      return chain;
    }),
    not: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue(result),
    then: (resolve: (value: MockResult) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return chain;
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ from: mockFrom })),
}));

import {
  BrainDataUnavailableError,
  getBrainData,
  type BrainDataSource,
} from "../src/lib/brain-data";

const business = { name: "Test Biz", currency_code: "USD", industry: "retail" };
const result = (data: unknown, count: number | null = null): MockResult => ({ data, error: null, count });

describe("Business Brain data reliability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQueries = {};
    mockTables = {
      businesses: result(business),
      orders: result([]),
      inventory: result([]),
      suppliers: result([]),
      order_items: result([]),
      customers: result(null, 0),
    };
  });

  function todayUTC() {
    return new Date().toISOString().slice(0, 10);
  }

  function addDays(date: string, days: number): string {
    const value = new Date(`${date}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() + days);
    return value.toISOString().slice(0, 10);
  }

  it("preserves current and previous 30-day revenue calculations", async () => {
    const today = todayUTC();
    const yesterday = addDays(today, -1);
    const previousEnd = addDays(today, -30);
    mockTables.orders = result([
      { total_amount: 100, order_date: today },
      { total_amount: 50, order_date: yesterday },
      { total_amount: 200, order_date: previousEnd },
      { total_amount: -25, order_date: yesterday },
    ]);

    const data = await getBrainData("biz-1");

    expect(data.currentRevenue).toBe(125);
    expect(data.previousRevenue).toBe(200);
    expect(data.revenueChange).toBe(((125 - 200) / 200) * 100);
    expect(data.currentOrdersCount).toBe(2);
    expect(mockQueries.orders.filters).toContainEqual(["business_id", "biz-1"]);
  });

  it("preserves inventory valuation and low-stock behavior", async () => {
    mockTables.inventory = result([
      { product_id: "p1", quantity: 10, reorder_level: 10, unit_cost: 5, product: { name: "Low exactly" } },
      { product_id: "p2", quantity: 5, reorder_level: 15, unit_cost: 10, product: { name: "Low strict" } },
      { product_id: "p3", quantity: 20, reorder_level: 10, unit_cost: 2, product: { name: "Healthy" } },
      { product_id: "p4", quantity: 5, reorder_level: null, unit_cost: 0, product: null },
    ]);

    const data = await getBrainData("biz-1");

    expect(data.inventoryValue).toBe(10 * 5 + 5 * 10 + 20 * 2);
    expect(data.lowStock.map((item) => item.productId)).toEqual(["p2", "p1"]);
    expect(mockQueries.inventory.filters).toContainEqual(["business_id", "biz-1"]);
  });

  it("preserves deterministic supplier-risk calculations", async () => {
    mockTables.suppliers = result([
      { id: "s1", name: "Perfect", reliability: 99, average_lead_time: 2, status: "Active" },
      { id: "s2", name: "Unreliable", reliability: 79, average_lead_time: 5, status: "Active" },
      { id: "s3", name: "Slow", reliability: 90, average_lead_time: 10, status: "Active" },
      { id: "s4", name: "Poor Status", reliability: 95, average_lead_time: 3, status: "Watch" },
      { id: "s5", name: "No data", reliability: null, average_lead_time: null, status: "Active" },
    ]);

    const data = await getBrainData("biz-1");

    expect(data.supplierRisks.map((item) => item.id)).toEqual(["s4", "s2", "s3"]);
    expect(data.suppliersCount).toBe(5);
    expect(mockQueries.suppliers.filters).toContainEqual(["business_id", "biz-1"]);
  });

  it("preserves top-product aggregation and tenant-scoped order-item reads", async () => {
    mockTables.order_items = result([
      { product_id: "p1", quantity: 2, total_amount: 100, product: { name: "Widget" } },
      { product_id: "p1", quantity: 1, total_amount: 50, product: { name: "Widget" } },
      { product_id: "p2", quantity: 5, total_amount: 25, product: { name: "Gadget" } },
      { product_id: null, quantity: 1, total_amount: 10, product: null },
    ]);
    mockTables.inventory = result([
      { product_id: "p1", quantity: 0, reorder_level: 5, unit_cost: 0, product: { name: "Widget" } },
      { product_id: "p2", quantity: 100, reorder_level: 5, unit_cost: 0, product: { name: "Gadget" } },
    ]);

    const data = await getBrainData("biz-1");

    expect(data.topProducts).toHaveLength(2);
    expect(data.topProducts[0]).toMatchObject({ id: "p1", revenue: 150, quantity: 3, lowStock: true });
    expect(data.topProducts[1]).toMatchObject({ id: "p2", revenue: 25, lowStock: false });
    expect(mockQueries.order_items.filters).toContainEqual(["order.business_id", "biz-1"]);
  });

  it("keeps valid empty sources and true zero counts as healthy data", async () => {
    mockTables.customers = result(null, 0);

    const data = await getBrainData("biz-1");

    expect(data.currentRevenue).toBe(0);
    expect(data.previousRevenue).toBe(0);
    expect(data.revenueChange).toBeNull();
    expect(data.inventoryValue).toBe(0);
    expect(data.inventoryCount).toBe(0);
    expect(data.lowStock).toEqual([]);
    expect(data.supplierRisks).toEqual([]);
    expect(data.topProducts).toEqual([]);
    expect(data.connectedSignals).toBe(0);
    expect(mockQueries.businesses.filters).toContainEqual(["id", "biz-1"]);
    expect(mockQueries.customers.filters).toContainEqual(["business_id", "biz-1"]);
  });

  it("counts active customers and includes them in connected-signal status", async () => {
    mockTables.customers = result(null, 1);

    const data = await getBrainData("biz-1");

    expect(data.connectedSignals).toBe(1);
    expect(mockQueries.customers.filters).toContainEqual(["business_id", "biz-1"]);
    expect(mockQueries.customers.filters).toContainEqual(["is_active", true]);
  });

  it.each<BrainDataSource>([
    "business",
    "orders",
    "inventory",
    "suppliers",
    "order_items",
    "customers",
  ])("fails explicitly when the %s read fails", async (source) => {
    const table = source === "business" ? "businesses" : source;
    mockTables[table] = {
      data: null,
      error: { message: "private provider diagnostic" },
      count: null,
    };

    await expect(getBrainData("biz-1")).rejects.toMatchObject({
      name: "BrainDataUnavailableError",
      source,
      failure: "read_failed",
      message: "Business intelligence could not be loaded reliably.",
    });
  });

  it.each([
    ["business", { data: null, error: null, count: null }],
    ["orders", { data: null, error: null, count: null }],
    ["inventory", { data: [null], error: null, count: null }],
    ["inventory", { data: [{ product_id: "p1", quantity: 3, reorder_level: 1, unit_cost: null }], error: null, count: null }],
    ["suppliers", { data: [{ id: "s1", name: "Bad", reliability: "NaN", average_lead_time: null, status: "Active" }], error: null, count: null }],
    ["order_items", { data: [{ product_id: "p1", quantity: "bad", total_amount: 10 }], error: null, count: null }],
    ["customers", { data: null, error: null, count: null }],
  ] as const)("rejects malformed %s results instead of fabricating metrics", async (source, response) => {
    const table = source === "business" ? "businesses" : source;
    mockTables[table] = response;

    await expect(getBrainData("biz-1")).rejects.toMatchObject({
      name: "BrainDataUnavailableError",
      source,
      failure: "invalid_result",
    });
  });

  it("rejects invalid business context before creating a client", async () => {
    await expect(getBrainData("")).rejects.toBeInstanceOf(BrainDataUnavailableError);
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
