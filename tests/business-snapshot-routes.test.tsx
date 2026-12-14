import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import ReportsPage from "@/app/reports/page"
import GoalsPage from "@/app/goals/page"
import ReportsError from "@/app/reports/error"
import GoalsError from "@/app/goals/error"
import { getBusinessSnapshot } from "@/lib/business-snapshot"

const { createClient, redirect } = vi.hoisted(() => ({
  createClient: vi.fn(),
  redirect: vi.fn((path: string): never => { throw new Error("REDIRECT:" + path) }),
}))

vi.mock("@/lib/supabase/server", () => ({ createClient }))
vi.mock("next/navigation", () => ({ redirect }))

type Row = Record<string, unknown>
type Query = {
  table: string
  columns: string
  filters: Array<[string, unknown]>
  inFilters: Array<[string, unknown[]]>
}

const approvals = {
  workspace: "workspace-a",
  outside: "workspace-b",
  dataset: "import-a",
}
const schemaColumns = new Set([
  "id", "business_id", "dataset_id", "row_number", "row_data", "created_at",
])

function seedRow(rowData: unknown, businessId = approvals.workspace): Row {
  return { dataset_id: approvals.dataset, business_id: businessId, row_number: 1, row_data: rowData }
}

function mockWorkspace({
  rows = [],
  hasUser = true,
  hasMembership = true,
  currencyCode = "INR",
  datasetsReady = true,
  failTable,
}: {
  rows?: Row[]
  hasUser?: boolean
  hasMembership?: boolean
  currencyCode?: string
  datasetsReady?: boolean
  failTable?: string
} = {}) {
  const queries: Query[] = []
  const tables: Record<string, Row[]> = {
    business_users: hasMembership ? [{ user_id: "owner", business_id: approvals.workspace }] : [],
    businesses: [{ id: approvals.workspace, name: "Synthetic Store", currency_code: currencyCode, industry: "retail" }],
    datasets: datasetsReady ? [{
      business_id: approvals.workspace, id: approvals.dataset, name: "Orders", file_name: null, row_count: rows.length, status: "ready",
    }] : [],
    dataset_rows: rows,
    goals: [{ business_id: approvals.workspace, goal_key: "revenue", target: "900" }],
    orders: [],
    products: [],
    customers: [],
    expenses: [],
  }

  createClient.mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: hasUser ? { id: "owner" } : null }, error: null }) },
    from: (table: string) => {
      const query: Query = { table, columns: "", filters: [], inFilters: [] }
      queries.push(query)
      const read = (single = false) => {
        if (table === failTable) return { data: null, error: { message: "injected read failure" } }
        if (table === "dataset_rows") {
          const unknown = query.columns.split(",").map((field) => field.trim()).find((field) => !schemaColumns.has(field))
          if (unknown) return { data: null, error: { message: "column dataset_rows." + unknown + " does not exist" } }
        }
        const data = (tables[table] ?? []).filter((row) =>
          query.filters.every(([k, v]) => row[k] === v) &&
          query.inFilters.every(([k, v]) => v.includes(row[k])),
        )
        return { data: single ? data[0] ?? null : data, error: null }
      }
      const builder = {
        select(value: string) { query.columns = value; return this },
        eq(key: string, value: unknown) { query.filters.push([key, value]); return this },
        in(key: string, values: unknown[]) { query.inFilters.push([key, values]); return this },
        order() { return this },
        limit() { return this },
        single: async () => read(true),
        maybeSingle: async () => read(true),
        then: <T,>(resolve: (value: ReturnType<typeof read>) => T) => Promise.resolve(read()).then(resolve),
      }
      return builder
    },
  })
  return queries
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("Reports and Goals with the workspace schema", () => {
  const good = seedRow({ order_id: "confirmed", revenue: 420, date: "2026-02-20" })

  it("reads schema-supported columns and restricts the imported rows to the selected workspace", async () => {
    const queries = mockWorkspace({
      rows: [good, seedRow({ order_id: "other-workspace", revenue: 7000, date: "2026-02-20" }, approvals.outside)],
    })
    const snapshot = await getBusinessSnapshot()
    expect(snapshot.revenue).toBe(420)
    expect(snapshot.rowCount).toBe(1)
    expect(queries.find((query) => query.table === "dataset_rows")).toMatchObject({
      columns: "dataset_id, row_data",
      filters: [["business_id", approvals.workspace]],
      inFilters: [["dataset_id", [approvals.dataset]]],
    })
  })

  it("renders the actual Reports page and preserves its export control", async () => {
    mockWorkspace({ rows: [good] })
    const html = renderToStaticMarkup(await ReportsPage())
    expect(html).toContain("A business brief you can take with you")
    expect(html).toContain("Synthetic Store")
    expect(html).toContain("Export brief")
    expect(html).toContain("420")
  })

  it("renders the actual Goals page and uses the saved target", async () => {
    mockWorkspace({ rows: [good] })
    const html = renderToStaticMarkup(await GoalsPage())
    expect(html).toContain("Give the business something to aim for")
    expect(html).toContain("Monthly revenue")
    expect(html).toContain('value="900"')
  })

  it("renders Goals even when the workspace has an invalid currency code", async () => {
    mockWorkspace({ rows: [good], currencyCode: "Invalid code" })
    expect(renderToStaticMarkup(await GoalsPage())).toContain("Invalid code 420")
  })

  it("does not let a malformed imported date break either route", async () => {
    mockWorkspace({ rows: [
      good,
      seedRow({ order_id: "bad-month", revenue: 5, date: "2026-13-01" }),
      seedRow({ order_id: "bad-day", revenue: 7, date: "2026-02-30" }),
      seedRow({ order_id: "bad-cell", revenue: 9, date: { toString: null } }),
      seedRow(null),
    ] })
    expect((await getBusinessSnapshot()).latestDate).toBe("2026-02-20")
    expect(renderToStaticMarkup(await ReportsPage())).toContain("2026-02-20")
    expect(renderToStaticMarkup(await GoalsPage())).toContain("2026-02-20")
  })

  it("uses no dataset query when there are no ready imports", async () => {
    const queries = mockWorkspace({ datasetsReady: false })
    expect(await getBusinessSnapshot()).toMatchObject({ datasetCount: 0, latestDate: null })
    expect(queries.some((query) => query.table === "dataset_rows")).toBe(false)
  })

  it("preserves login and onboarding redirects", async () => {
    mockWorkspace({ hasUser: false })
    await expect(ReportsPage()).rejects.toThrow("REDIRECT:/login")
    await expect(GoalsPage()).rejects.toThrow("REDIRECT:/login")
    mockWorkspace({ hasMembership: false })
    await expect(ReportsPage()).rejects.toThrow("REDIRECT:/onboarding")
    await expect(GoalsPage()).rejects.toThrow("REDIRECT:/onboarding")
  })

  it("does not substitute default targets when the saved-target read fails", async () => {
    mockWorkspace({ rows: [good], failTable: "goals" })
    await expect(GoalsPage()).rejects.toThrow("GOALS_LOAD_FAILED")
  })

  it("does not present a failed dataset read as zero revenue", async () => {
    mockWorkspace({ rows: [good], failTable: "dataset_rows" })
    await expect(ReportsPage()).rejects.toThrow("Failed to load dataset rows")
    await expect(GoalsPage()).rejects.toThrow("Failed to load dataset rows")
  })

  it("renders a recoverable, non-technical error state for each route", () => {
    expect(renderToStaticMarkup(<ReportsError />)).toContain("Reports are unavailable")
    expect(renderToStaticMarkup(<GoalsError />)).toContain("Goals and targets are unavailable")
    expect(renderToStaticMarkup(<GoalsError />)).toContain("Try Again")
  })
})
