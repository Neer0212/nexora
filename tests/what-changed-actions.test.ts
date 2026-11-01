/**
 * Tests for Nexora What Changed Server Actions (Phase 3F)
 *
 * Verifies:
 * - Authenticated workspace context resolution
 * - Cross-business access denial
 * - Filter state filtering (domain, direction, significance, search)
 * - Error handling & resilient execution
 */

import { describe, it, expect, vi, beforeEach } from "vitest"
import { getWhatChangedData } from "@/app/what-changed/actions"
import * as workspaceDataModule from "@/lib/workspace-data"
import { getIndustryConfig } from "@/lib/industries"
import type { WorkspaceContext, WorkspaceData } from "@/lib/workspace-data"

type MockWorkspaceContext = Awaited<ReturnType<typeof workspaceDataModule.getWorkspaceContext>>
type MockWorkspaceData = Awaited<ReturnType<typeof workspaceDataModule.getWorkspaceData>>

describe("Phase 3F — What Changed Server Actions", () => {
  const mockContext: WorkspaceContext = {
    userId: "user-1",
    userEmail: "owner@retail.com",
    businessId: "biz-1",
    businessName: "Acme Retail",
    currencyCode: "USD",
    role: "owner",
    industry: "retail",
    businessType: null,
    industryConfig: getIndustryConfig("retail"),
  }

  const mockWsData: WorkspaceData = {
    context: mockContext,
    datasets: [{ id: "pos-sales", name: "Sales", fileName: "pos", rowCount: 2, status: "ready", createdAt: "2026-10-31" }],
    rows: [
      { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-10-15", total_amount: 5000, product: "Espresso" } },
      { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-09-15", total_amount: 3000, product: "Espresso" } },
    ],
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext as unknown as MockWorkspaceContext)
    vi.spyOn(workspaceDataModule, "getWorkspaceData").mockResolvedValue(mockWsData as unknown as MockWorkspaceData)
  })

  it("denies access when caller attempts cross-business spoofing with foreign business ID", async () => {
    const res = await getWhatChangedData(undefined, "foreign-business-999")
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toContain("Access denied")
    }
  })

  it("evaluates and returns What Changed intelligence for authorized business", async () => {
    const res = await getWhatChangedData()
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.businessName).toBe("Acme Retail")
      expect(res.data.currencyCode).toBe("USD")
      expect(res.data.overview.totalChanges).toBeGreaterThan(0)
      expect(res.data.changes.some((c) => c.metricId === "net_sales")).toBe(true)
    }
  })

  it("applies domain, direction, and significance filters", async () => {
    const res = await getWhatChangedData({
      domain: "revenue",
      direction: "increased",
      significance: "all",
    })

    expect(res.success).toBe(true)
    if (res.success) {
      for (const change of res.data.changes) {
        expect(change.domain).toBe("revenue")
        expect(["increased", "new"]).toContain(change.direction)
      }
    }
  })

  it("filters changes by search query", async () => {
    const res = await getWhatChangedData({
      searchQuery: "Net Sales",
    })

    expect(res.success).toBe(true)
    if (res.success) {
      for (const change of res.data.changes) {
        const matches =
          change.title.toLowerCase().includes("net sales") ||
          change.summary.toLowerCase().includes("net sales")
        expect(matches).toBe(true)
      }
    }
  })

  it("gracefully catches and returns error when workspace data fetch fails", async () => {
    vi.spyOn(workspaceDataModule, "getWorkspaceData").mockRejectedValue(new Error("Database connection failure"))

    const res = await getWhatChangedData()
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error).toBe("Database connection failure")
    }
  })
})
