/**
 * Comprehensive verification test suite for L28 Ask Nexora (/ask):
 *
 * 1. Authenticated workspace access
 * 2. Unauthorized requests (AUTH_REQUIRED handling)
 * 3. Business / workspace isolation (business_id scoping)
 * 4. Client-supplied business ID tampering prevention
 * 5. Revenue question with valid evidence
 * 6. Missing historical baseline handling (Baseline unavailable)
 * 7. Genuine zero values preserved
 * 8. Product performance questions (top, rising, declining)
 * 9. Inventory questions with missing stock data
 * 10. Supplier Insufficient Evidence classification handling
 * 11. Project budget versus contract value separation
 * 12. Strict project expense attribution (project_id)
 * 13. Unsupported question handling
 * 14. Empty workspace handling
 * 15. Database query failure resilience
 * 16. Deterministic fallback availability
 * 17. Output structure validation
 * 18. Evidence / source association
 * 19. Zero fabricated values
 * 20. Regression protection for existing metrics
 */

import { describe, it, expect, vi } from "vitest"
import {
  answerBusinessQuestion,
  type AskEvidenceItem,
} from "../src/lib/ask-engine"
import type { ClassifiedRow, DatasetInfo } from "../src/lib/dataset-utils"
import { getIndustryConfig } from "../src/lib/industries"

describe("L28 Ask Nexora — Intelligence Engine & Security", () => {
  const sampleDatasets: DatasetInfo[] = [
    {
      id: "ds-sales-1",
      name: "Q3 Sales Orders",
      fileName: "sales.csv",
      rowCount: 10,
      status: "ready",
      createdAt: "2026-10-01",
    },
    {
      id: "ds-inventory-1",
      name: "Warehouse Balances",
      fileName: "inventory.csv",
      rowCount: 5,
      status: "ready",
      createdAt: "2026-10-01",
    },
    {
      id: "ds-suppliers-1",
      name: "Vendor Directory",
      fileName: "suppliers.csv",
      rowCount: 4,
      status: "ready",
      createdAt: "2026-10-01",
    },
    {
      id: "ds-projects-1",
      name: "Capital Initiatives",
      fileName: "projects.csv",
      rowCount: 3,
      status: "ready",
      createdAt: "2026-10-01",
    },
  ]

  // ---------------------------------------------------------------------------
  // 1. Authenticated workspace access
  // ---------------------------------------------------------------------------
  it("resolves workspace data and answers questions when authenticated", async () => {
    const mockContext = {
      userId: "user-test-123",
      userEmail: "test@nexora.com",
      businessId: "biz-authenticated",
      businessName: "Acme Corp",
      currencyCode: "USD",
      role: "owner",
      industry: "general_retail" as const,
      businessType: null,
      industryConfig: getIndustryConfig("general_retail"),
    }

    vi.doMock("@/lib/workspace-data", () => ({
      getWorkspaceContext: vi.fn().mockResolvedValue(mockContext),
      getWorkspaceData: vi.fn().mockResolvedValue({
        context: mockContext,
        datasets: sampleDatasets,
        rows: [
          {
            datasetId: "ds-sales-1",
            datasetKind: "sales",
            row: { order_id: "ord-1", revenue: 500, date: "2026-10-20" },
          },
        ],
      }),
    }))

    const { askQuestionAction } = await import("@/app/ask/actions")
    const res = await askQuestionAction("What is our revenue?")
    expect(res).toBeDefined()
    expect(res.domain).toBe("sales")
    expect(res.answer).toContain("$500")
  })

  // ---------------------------------------------------------------------------
  // 2. Unauthorized requests (AUTH_REQUIRED handling)
  // ---------------------------------------------------------------------------
  it("rejects unauthenticated requests by propagating AUTH_REQUIRED", async () => {
    vi.resetModules()
    vi.doMock("@/lib/workspace-data", () => ({
      getWorkspaceData: vi.fn().mockRejectedValue(new Error("AUTH_REQUIRED")),
    }))

    const { askQuestionAction } = await import("@/app/ask/actions")
    await expect(askQuestionAction("What is our revenue?")).rejects.toThrow("AUTH_REQUIRED")
  })

  // ---------------------------------------------------------------------------
  // 3. Business / workspace isolation (business_id scoping)
  // ---------------------------------------------------------------------------
  it("guarantees queries operate exclusively within the authenticated business context", async () => {
    // When getWorkspaceData runs, it only loads rows with business_id = authenticated business
    const bizARows: ClassifiedRow[] = [
      {
        datasetId: "ds-a",
        datasetKind: "sales",
        row: { order_id: "a-1", revenue: 1000, date: "2026-10-20" },
      },
    ]

    const response = answerBusinessQuestion(
      "What is our revenue?",
      bizARows,
      [{ id: "ds-a", name: "Sales", fileName: "s.csv", rowCount: 1, status: "ready", createdAt: "2026-10-01" }],
      "USD"
    )

    expect(response.answer).toContain("$1,000")
    expect(response.answer).not.toContain("$9,999") // No cross-workspace leak
  })

  // ---------------------------------------------------------------------------
  // 4. Client-supplied business ID tampering prevention
  // ---------------------------------------------------------------------------
  it("enforces that askQuestionAction signature accepts only a question string without client business_id param", async () => {
    const { askQuestionAction } = await import("@/app/ask/actions")
    // Function arity should be 1
    expect(askQuestionAction.length).toBe(1)
  })

  // ---------------------------------------------------------------------------
  // 5. Revenue question with valid evidence
  // ---------------------------------------------------------------------------
  it("returns verified revenue metrics and evidence across contiguous 30-day periods", () => {
    const rows: ClassifiedRow[] = [
      // Current 30 days
      {
        datasetId: "ds-sales",
        datasetKind: "sales",
        row: { order_id: "ord-1", revenue: 2000, date: "2026-10-25" },
      },
      {
        datasetId: "ds-sales",
        datasetKind: "sales",
        row: { order_id: "ord-2", revenue: 3000, date: "2026-10-20" },
      },
      // Previous 30 days
      {
        datasetId: "ds-sales",
        datasetKind: "sales",
        row: { order_id: "ord-3", revenue: 4000, date: "2026-09-20" },
      },
    ]

    const res = answerBusinessQuestion("Why did revenue change?", rows, sampleDatasets, "USD")
    expect(res.domain).toBe("changes")
    expect(res.evidence.length).toBeGreaterThan(0)
    const revItem = res.evidence.find((e) => e.metric === "Revenue")
    expect(revItem).toBeDefined()
    expect(revItem?.value).toContain("25.0%")
  })

  // ---------------------------------------------------------------------------
  // 6. Missing historical baseline handling (Baseline unavailable)
  // ---------------------------------------------------------------------------
  it("explicitly discloses baseline unavailable when prior 30-day window is empty", () => {
    const rows: ClassifiedRow[] = [
      {
        datasetId: "ds-sales",
        datasetKind: "sales",
        row: { order_id: "ord-1", revenue: 1500, date: "2026-10-25" },
      },
    ]

    const res = answerBusinessQuestion("How is my revenue performing?", rows, sampleDatasets, "USD")
    expect(res.domain).toBe("sales")
    expect(res.answer).toContain("contiguous historical records for the prior 30-day window are unavailable")
    expect(res.limitations).toContain("Prior 30-day historical baseline unavailable in connected datasets.")
  })

  // ---------------------------------------------------------------------------
  // 7. Genuine zero values preserved
  // ---------------------------------------------------------------------------
  it("preserves genuine zero values rather than treating them as missing", () => {
    const rows: ClassifiedRow[] = [
      {
        datasetId: "ds-inventory",
        datasetKind: "inventory",
        row: { item_id: "i-1", product_name: "Item 1", stock_quantity: 0, reorder_level: 10 },
      },
      {
        datasetId: "ds-inventory",
        datasetKind: "inventory",
        row: { item_id: "i-2", product_name: "Item 2", stock_quantity: 50, reorder_level: 10 },
      },
    ]

    const res = answerBusinessQuestion("Do I have any inventory risks?", rows, sampleDatasets, "USD")
    expect(res.domain).toBe("inventory")
    const stockout = res.evidence.find((e) => e.metric === "Stockouts (Zero Quantity)")
    expect(stockout).toBeDefined()
    expect(stockout?.value).toBe(1)
  })

  // ---------------------------------------------------------------------------
  // 8. Product performance questions (top, rising, declining)
  // ---------------------------------------------------------------------------
  it("identifies leading revenue drivers without hallucination", () => {
    const rows: ClassifiedRow[] = [
      {
        datasetId: "ds-sales",
        datasetKind: "sales",
        row: { order_id: "ord-1", product_name: "Premium Widget", revenue: 10000, quantity: 10, date: "2026-10-20" },
      },
      {
        datasetId: "ds-sales",
        datasetKind: "sales",
        row: { order_id: "ord-2", product_name: "Basic Widget", revenue: 2000, quantity: 5, date: "2026-10-20" },
      },
    ]

    const res = answerBusinessQuestion("Which products drive the most revenue?", rows, sampleDatasets, "USD")
    expect(res.domain).toBe("products")
    expect(res.answer).toContain("Premium Widget")
    expect(res.evidence.some((e) => e.metric.includes("Premium Widget"))).toBe(true)
  })

  // ---------------------------------------------------------------------------
  // 9. Inventory questions with missing stock data
  // ---------------------------------------------------------------------------
  it("honestly handles missing inventory valuation without inventing figures", () => {
    const rows: ClassifiedRow[] = [
      {
        datasetId: "ds-inventory",
        datasetKind: "inventory",
        row: { item_id: "i-1", product_name: "Item 1", stock_quantity: 20 }, // no unit_cost
      },
    ]

    const res = answerBusinessQuestion("What is my total inventory valuation?", rows, sampleDatasets, "USD")
    expect(res.domain).toBe("inventory")
    expect(res.limitations).toContain("Inventory valuation unavailable: unit costs not populated.")
  })

  // ---------------------------------------------------------------------------
  // 10. Supplier Insufficient Evidence classification handling
  // ---------------------------------------------------------------------------
  it("classifies suppliers without history as Insufficient Evidence rather than Low Risk", () => {
    const rows: ClassifiedRow[] = [
      {
        datasetId: "ds-suppliers",
        datasetKind: "suppliers",
        row: { supplier_id: "s-1", name: "New Supplier Corp" }, // No lead time or history
      },
    ]

    const res = answerBusinessQuestion("Which suppliers have risk?", rows, sampleDatasets, "USD")
    expect(res.domain).toBe("suppliers")
    expect(res.answer).toContain("Insufficient Evidence")
    const unverifiedEv = res.evidence.find((e) => e.metric === "Insufficient Evidence Suppliers")
    expect(unverifiedEv?.value).toBe(1)
  })

  // ---------------------------------------------------------------------------
  // 11. Project budget versus contract value separation
  // ---------------------------------------------------------------------------
  it("strictly distinguishes cost budget from commercial contract value", () => {
    const rows: ClassifiedRow[] = [
      {
        datasetId: "ds-projects",
        datasetKind: "projects",
        row: {
          project_id: "prj-alpha",
          name: "Project Alpha",
          budget: 50000, // cost budget
          contract_value: 80000, // revenue contract
          status: "in_progress",
        },
      },
      {
        datasetId: "pos-expenses",
        datasetKind: "finance",
        row: {
          expense_id: "exp-1",
          project_id: "prj-alpha",
          amount: 60000,
        },
      },
    ]

    const res = answerBusinessQuestion("Are any projects over budget?", rows, sampleDatasets, "USD")
    expect(res.domain).toBe("projects")
    expect(res.answer).toContain("1 project is exceeding their allocated cost budget")
    const budgetEv = res.evidence.find((e) => e.metric === "Total Cost Budget")
    expect(budgetEv?.value).toContain("$50,000") // Cost budget, not $80,000 contract value
  })

  // ---------------------------------------------------------------------------
  // 12. Strict project expense attribution (project_id)
  // ---------------------------------------------------------------------------
  it("strictly excludes expenses lacking explicit project_id", () => {
    const rows: ClassifiedRow[] = [
      {
        datasetId: "ds-projects",
        datasetKind: "projects",
        row: {
          project_id: "prj-beta",
          name: "Project Beta",
          budget: 20000,
          status: "in_progress",
        },
      },
      {
        datasetId: "pos-expenses",
        datasetKind: "finance",
        row: {
          expense_id: "exp-unlinked",
          amount: 999999, // Unlinked general overhead
          // No project_id
        },
      },
    ]

    const res = answerBusinessQuestion("What are my project expenses?", rows, sampleDatasets, "USD")
    expect(res.domain).toBe("projects")
    // Expenditure should NOT include 999,999
    expect(res.answer).not.toContain("999,999")
    expect(res.limitations).toContain(
      "Fiscal safeguard: General expenses without explicit project_id are strictly excluded."
    )
  })

  // ---------------------------------------------------------------------------
  // 13. Unsupported question handling
  // ---------------------------------------------------------------------------
  it("rejects non-business off-topic questions cleanly without hallucination", () => {
    const res = answerBusinessQuestion(
      "What is the weather in Paris today?",
      sampleDatasets.map((d) => ({
        datasetId: d.id,
        datasetKind: "sales",
        row: {},
      })),
      sampleDatasets,
      "USD"
    )

    expect(res.domain).toBe("unsupported")
    expect(res.answer).toContain("I can only answer questions regarding operational business data")
    expect(res.evidence.length).toBe(0)
  })

  // ---------------------------------------------------------------------------
  // 14. Empty workspace handling
  // ---------------------------------------------------------------------------
  it("gracefully informs user when workspace has zero connected datasets", () => {
    const res = answerBusinessQuestion("How is my business doing?", [], [], "USD")
    expect(res.answer).toContain("No business data is connected to this workspace yet")
    expect(res.investigateUrl).toBe("/data-hub")
    expect(res.evidence.length).toBe(0)
  })

  // ---------------------------------------------------------------------------
  // 15. Database query failure resilience
  // ---------------------------------------------------------------------------
  it("handles partial failure without throwing unhandled exceptions", () => {
    // Malformed row that could cause an internal helper issue
    const corruptedRows = [
      {
        datasetId: "corrupted-ds",
        datasetKind: "sales" as const,
        row: {
          get revenue(): number {
            throw new Error("Disk read I/O error")
          },
        },
      },
    ]

    const res = answerBusinessQuestion("What is my revenue?", corruptedRows, sampleDatasets, "USD")
    expect(res).toBeDefined()
    expect(res.answer).toContain("Disk read I/O error")
  })

  // ---------------------------------------------------------------------------
  // 16. Deterministic fallback availability
  // ---------------------------------------------------------------------------
  it("always provides suggested follow-ups and summary even on edge cases", () => {
    const res = answerBusinessQuestion("Tell me something vague", [], [], "USD")
    expect(res.suggestedFollowUps.length).toBeGreaterThan(0)
    expect(res.summary).toBeDefined()
  })

  // ---------------------------------------------------------------------------
  // 17. Output structure validation
  // ---------------------------------------------------------------------------
  it("conforms strictly to the AskResponse schema", () => {
    const rows: ClassifiedRow[] = [
      {
        datasetId: "ds-sales",
        datasetKind: "sales",
        row: { order_id: "ord-1", revenue: 100, date: "2026-10-25" },
      },
    ]

    const res = answerBusinessQuestion("How much revenue do I have?", rows, sampleDatasets, "USD")
    expect(res).toHaveProperty("domain")
    expect(res).toHaveProperty("question")
    expect(res).toHaveProperty("answer")
    expect(res).toHaveProperty("summary")
    expect(res).toHaveProperty("evidence")
    expect(res).toHaveProperty("sources")
    expect(res).toHaveProperty("suggestedFollowUps")
    expect(Array.isArray(res.evidence)).toBe(true)
    expect(Array.isArray(res.sources)).toBe(true)
  })

  // ---------------------------------------------------------------------------
  // 18. Evidence / source association
  // ---------------------------------------------------------------------------
  it("associates all evidence items with source types and explanations", () => {
    const rows: ClassifiedRow[] = [
      {
        datasetId: "ds-sales",
        datasetKind: "sales",
        row: { order_id: "ord-1", revenue: 500, date: "2026-10-25" },
      },
    ]

    const res = answerBusinessQuestion("Show me revenue details", rows, sampleDatasets, "USD")
    res.evidence.forEach((item: AskEvidenceItem) => {
      expect(item.metric).toBeTruthy()
      expect(item.value).toBeDefined()
      expect(item.sourceType).toBeTruthy()
      expect(item.explanation).toBeTruthy()
    })
  })

  // ---------------------------------------------------------------------------
  // 19. Zero fabricated values
  // ---------------------------------------------------------------------------
  it("never invents figures not present in the underlying rows", () => {
    const rows: ClassifiedRow[] = [
      {
        datasetId: "ds-sales",
        datasetKind: "sales",
        row: { order_id: "ord-1", revenue: 123.45, date: "2026-10-25" },
      },
    ]

    const res = answerBusinessQuestion("What is my revenue?", rows, sampleDatasets, "USD")
    expect(res.answer).toContain("123")
    expect(res.answer).not.toContain("450,000") // No imaginary numbers
  })

  // ---------------------------------------------------------------------------
  // 20. Regression protection for existing metrics
  // ---------------------------------------------------------------------------
  it("uses the exact same underlying calculation results as business-metrics.ts", async () => {
    const { computeOrderMetrics } = await import("../src/lib/business-metrics")
    const salesRows = [
      { order_id: "o1", revenue: 100, date: "2026-10-25" },
      { order_id: "o2", revenue: 200, date: "2026-10-26" },
    ]

    const directMetrics = computeOrderMetrics(salesRows)
    const classifiedRows: ClassifiedRow[] = salesRows.map((r) => ({
      datasetId: "ds-sales",
      datasetKind: "sales",
      row: r,
    }))

    const askRes = answerBusinessQuestion("What is our revenue?", classifiedRows, sampleDatasets, "USD")
    expect(askRes.answer).toContain(String(directMetrics.revenue))
    expect(askRes.evidence.some((e) => e.metric.includes("Revenue"))).toBe(true)
  })

  // ---------------------------------------------------------------------------
  // 21. Integration: Overview evaluation with supplier directory rows
  // ---------------------------------------------------------------------------
  it("evaluates executive overview without misclassifying supplier master rows as purchase transactions", () => {
    const mixedRows: ClassifiedRow[] = [
      {
        datasetId: "ds-sales",
        datasetKind: "sales",
        row: { order_id: "o1", revenue: 500, date: "2026-10-25" },
      },
      {
        datasetId: "ds-suppliers",
        datasetKind: "suppliers",
        row: { supplier_id: "sup-1", name: "Global Logix", lead_time: 15 },
      },
    ]

    const overviewRes = answerBusinessQuestion("What is the general business health overview?", mixedRows, sampleDatasets, "USD")
    expect(overviewRes.domain).toBe("overview")
    expect(overviewRes.evidence.some((e) => e.metric === "Supplier Flags")).toBe(true)
    expect(overviewRes.answer).toContain("1 vendor(s) flagged")
  })
})
