import { beforeEach, describe, expect, it, vi } from "vitest"
import { operationalSalesRows } from "@/lib/operational-sales"

const { from } = vi.hoisted(() => ({ from: vi.fn() }))
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from }) }))
import { appendOperationalData } from "@/lib/pos-integration"

const order = { id: "sale", order_number: "ORD-1", order_date: "2026-11-15", status: "confirmed", total_amount: 27 }
const items = [
  { id: "a", quantity: 1, total_amount: 10, product_name_snapshot: "A" },
  { id: "b", quantity: 2, total_amount: 20, product_name_snapshot: "B" },
]

describe("recorded operational ledger normalization", () => {
  it("includes order discounts in allocated product revenue", () => {
    const rows = operationalSalesRows({ ...order, items })
    expect(rows.map(r => r.revenue)).toEqual([9, 18])
    expect(rows.every(r => r.order_status === "confirmed" && r.status === "posted")).toBe(true)
  })
  it("nets a partial return without dropping its signed refund", () => {
    const sale = operationalSalesRows({ ...order, items })
    const refund = operationalSalesRows({ ...order, id: "refund", status: "returned", total_amount: -9, items: [{ ...items[0], quantity: -1, total_amount: -9 }] })
    expect([...sale, ...refund].reduce((n, r) => n + r.revenue, 0)).toBe(18)
    expect(refund[0]).toMatchObject({ transaction_type: "refund", quantity: -1, order_status: "returned" })
  })
  it("nets a fully returned original and its mirror without double subtraction", () => {
    const rows = [
      ...operationalSalesRows({ ...order, status: "returned", items }),
      ...operationalSalesRows({ ...order, id: "refund", status: "returned", total_amount: -27 }),
    ]
    expect(rows.reduce((n, r) => n + r.revenue, 0)).toBe(0)
  })
  it.each([0.01, -0.01, 0])("preserves the exact recorded total %s across awkward cent allocations", total => {
    const rows = operationalSalesRows({ ...order, total_amount: total, items: [...items, { id: "c", quantity: 1, total_amount: 10 }] })
    expect(rows.reduce((n, r) => n + Math.round(r.revenue * 100), 0)).toBe(Math.round(total * 100))
  })
  it("retains a header with unusable line details instead of fabricating product revenue", () => {
    expect(operationalSalesRows({ ...order, items: [{ quantity: 1 }] })[0]).toMatchObject({ revenue: 27, allocation_basis: "order_header" })
  })
  it.each(["draft", "cancelled"])("excludes unposted %s orders", status => {
    expect(operationalSalesRows({ ...order, status, items })).toEqual([])
  })
})

describe("strict operational source reads (mocked Supabase)", () => {
  beforeEach(() => vi.clearAllMocks())
  it.each(["orders", "expenses", "products", "suppliers", "projects", "inventory_transactions", "purchases"])("rejects failed %s reads used for governed decisions", async failed => {
    from.mockImplementation((table: string) => ({ select: () => ({ eq: async () => ({ data: [], error: table === failed ? { message: `${table} unavailable` } : null }) }) }))
    await expect(appendOperationalData("tenant-a", [])).rejects.toThrow(`${failed} unavailable`)
  })
  it("passes the active tenant to all seven reads", async () => {
    const eq = vi.fn().mockResolvedValue({ data: [], error: null })
    from.mockReturnValue({ select: () => ({ eq }) })
    expect(await appendOperationalData("tenant-a", [], { strict: true })).toEqual([])
    expect(eq).toHaveBeenCalledTimes(7)
    expect(eq.mock.calls.every(args => args[0] === "business_id" && args[1] === "tenant-a")).toBe(true)
  })
  it("allows a caller to select only the operational sources it consumes", async () => {
    const queried: string[] = []
    from.mockImplementation((table: string) => ({
      select: () => ({
        eq: async () => {
          queried.push(table)
          return { data: [], error: null }
        },
      }),
    }))
    const rows = await appendOperationalData("tenant-a", [], {
      validateSources: true,
      sources: ["orders", "expenses", "products", "suppliers", "purchases"],
    })
    expect(rows).toEqual([])
    expect(queried).toEqual(["orders", "expenses", "products", "suppliers", "purchases"])
  })
})
