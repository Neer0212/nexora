import { beforeEach, describe, expect, it, vi } from "vitest"
import { getWorkspaceData } from "@/lib/workspace-data"
import { AUTOPSY_OPERATIONAL_SOURCES } from "@/lib/autopsy-data"

const { createClient, state } = vi.hoisted(() => ({
  createClient: vi.fn(),
  state: {
    user: { id: "user-a" } as { id: string } | null,
    membership: { business_id: "tenant-a", role: "owner" } as { business_id: string; role: string } | null,
    failTable: "" as string,
    malformedTable: "" as string,
    queries: [] as Array<{ table: string; filters: Array<[string, unknown]> }>,
  },
}))

vi.mock("@/lib/supabase/server", () => ({ createClient }))

const tables: Record<string, Array<Record<string, unknown>>> = {
  business_users: [{ user_id: "user-a", business_id: "tenant-a", role: "owner" }],
  businesses: [{ id: "tenant-a", name: "Store", currency_code: "USD", industry: "retail", business_type: null }],
  datasets: [{ id: "orders-a", business_id: "tenant-a", name: "Orders", file_name: null, row_count: 1, status: "ready", created_at: "2026-10-01" }],
  dataset_rows: [{ dataset_id: "orders-a", business_id: "tenant-a", row_number: 1, row_data: { order_id: "order-a", revenue: 12, quantity: 1, date: "2026-10-01" } }],
  orders: [],
  expenses: [],
  products: [],
  suppliers: [],
  projects: [],
  inventory_transactions: [],
  purchases: [],
}

function installClient() {
  state.queries = []
  createClient.mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: state.user }, error: null }) },
    from: (table: string) => {
      const query = { table, filters: [] as Array<[string, unknown]> }
      state.queries.push(query)
      const read = (single = false) => {
        if (table === state.failTable) return { data: null, error: { message: "provider detail" } }
        if (table === state.malformedTable) return { data: null, error: null }
        const found = (tables[table] ?? []).filter((row) => query.filters.every(([key, value]) => row[key] === value))
        const data = table === "business_users" ? state.membership : found
        return { data: single ? (Array.isArray(data) ? data[0] ?? null : data) : data, error: null }
      }
      const builder = {
        select() { return this },
        eq(key: string, value: unknown) { query.filters.push([key, value]); return this },
        in() { return this },
        order() { return this },
        limit() { return this },
        single: async () => read(true),
        maybeSingle: async () => read(true),
        then: <T,>(resolve: (value: ReturnType<typeof read>) => T) => Promise.resolve(read()).then(resolve),
      }
      return builder
    },
  })
}

describe("Autopsy workspace authentication and tenancy", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state.user = { id: "user-a" }
    state.membership = { business_id: "tenant-a", role: "owner" }
    state.failTable = ""
    state.malformedTable = ""
    installClient()
  })

  it("derives workspace identity from the signed-in user's membership and scopes every source read", async () => {
    const data = await getWorkspaceData({ validateSources: true })
    expect(data.context.businessId).toBe("tenant-a")
    expect(state.queries.find((query) => query.table === "business_users")?.filters).toContainEqual(["user_id", "user-a"])
    for (const query of state.queries.filter((query) => query.table !== "business_users")) {
      const key = query.table === "businesses" ? "id" : "business_id"
      expect(query.filters).toContainEqual([key, "tenant-a"])
    }
    expect(state.queries.map((query) => query.table)).toEqual(expect.arrayContaining([
      "orders", "expenses", "products", "suppliers", "projects", "inventory_transactions", "purchases",
    ]))
  })

  it("does not query business data without an authenticated user or membership", async () => {
    state.user = null
    await expect(getWorkspaceData({ validateSources: true })).rejects.toThrow("AUTH_REQUIRED")
    expect(state.queries).toEqual([])

    state.user = { id: "user-a" }
    state.membership = null
    await expect(getWorkspaceData({ validateSources: true })).rejects.toThrow("BUSINESS_REQUIRED")
    expect(state.queries.map((query) => query.table)).toEqual(["business_users"])
  })

  it("propagates source read failures instead of returning an empty ledger", async () => {
    for (const table of ["business_users", "businesses", "datasets", "dataset_rows", "orders", "expenses", "products", "suppliers", "purchases"]) {
      state.failTable = table
      installClient()
      await expect(getWorkspaceData({
        validateSources: true,
        operationalSources: AUTOPSY_OPERATIONAL_SOURCES,
      })).rejects.toThrow("provider detail")
    }
  })

  it("does not query or fail on operational sources used only by other workspace features", async () => {
    state.failTable = "projects"
    const result = await getWorkspaceData({
      validateSources: true,
      operationalSources: AUTOPSY_OPERATIONAL_SOURCES,
    })
    expect(result.context.businessId).toBe("tenant-a")
    expect(state.queries.map((query) => query.table)).not.toContain("projects")
    expect(state.queries.map((query) => query.table)).not.toContain("inventory_transactions")
    expect(state.queries.map((query) => query.table)).toContain("purchases")
  })

  it("keeps successful empty optional domains as empty data", async () => {
    const result = await getWorkspaceData({
      validateSources: true,
      operationalSources: AUTOPSY_OPERATIONAL_SOURCES,
    })
    expect(result.rows.filter((row) => ["inventory", "suppliers", "finance"].includes(row.datasetKind))).toEqual([])
    expect(state.queries.map((query) => query.table)).toEqual(expect.arrayContaining(["orders", "expenses", "products", "suppliers", "purchases"]))
  })

  it("rejects malformed successful source responses rather than treating null as empty", async () => {
    state.malformedTable = "orders"
    installClient()
    await expect(getWorkspaceData({
      validateSources: true,
      operationalSources: AUTOPSY_OPERATIONAL_SOURCES,
    })).rejects.toThrow("POS orders response was unusable")
  })
})
