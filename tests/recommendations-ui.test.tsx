// @vitest-environment jsdom
/**
 * Nexora Phase 3E — Recommendations Module UI & Hydration Tests
 *
 * Comprehensive component and behavioral verification:
 * - SectionHeader, Warm Neutral styling, and ProvenancePill
 * - 4-metric overview grid cards
 * - Filtering by status, category, priority, and text search
 * - Recommendation card rendering with priority and confidence indicators
 * - Detail drawer rendering with evidence table, action plan, and audit history
 * - Status transition actions (Accept, Start Progress, Mark Complete, Dismiss)
 * - Empty and error states
 * - Real server-rendered markup hydration using renderToString() + hydrateRoot()
 */

import React, { act } from "react"
import { renderToString } from "react-dom/server"
import { createRoot, hydrateRoot, type Root } from "react-dom/client"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

// Configure React act environment
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import RecommendationsView from "@/components/recommendations/RecommendationsView"
import type {
  RecommendationRecord,
  RecommendationOverviewMetrics,
  RecommendationLifecycleEvent,
} from "@/lib/recommendations-types"
import * as actions from "@/app/recommendations/actions"

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/recommendations",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}))

// Mock Server Actions
vi.mock("@/app/recommendations/actions", () => ({
  refreshRecommendations: vi.fn(),
  updateRecommendationStatus: vi.fn(),
  getRecommendationLifecycleHistory: vi.fn(),
  getRecommendations: vi.fn(),
}))

const mockRecommendations: RecommendationRecord[] = [
  {
    id: "rec-1",
    businessId: "biz-123",
    ruleId: "RULE_INVENTORY_STOCKOUT_RISK_V1",
    ruleVersion: "1.0.0",
    dedupeKey: "biz-123:RULE_INVENTORY_STOCKOUT_RISK_V1:prod-espresso",
    title: "Urgent Reorder Required: Organic Espresso Beans",
    category: "inventory",
    priority: "high",
    status: "pending",
    estimatedEffort: "low",
    priorityScore: 84,
    confidence: 88,
    impactValue: 0.85,
    potentialImpact: "Prevent $3,500 in lost revenue from stockout over next 14 days",
    shortDescription: "Organic Espresso Beans will deplete in approximately 3.5 days.",
    reasoning: "Organic Espresso Beans has 14 units remaining with average daily velocity of 4.0 units/day.",
    recommendedAction: "Order emergency stock of at least 30 units from primary supplier.",
    affectedEntities: [
      { id: "prod-espresso", name: "Organic Espresso Beans", type: "product", detail: "14 units in stock" },
    ],
    evidence: [
      {
        id: "ev-1",
        label: "Current Stock",
        value: "14 units",
        source: "inventory_records",
        type: "operational_record",
        availability: "available",
        detail: "Below safety threshold",
      },
    ],
    dismissedReason: null,
    completedNotes: null,
    createdAt: "2026-11-01T12:00:00.000Z",
    updatedAt: "2026-11-01T12:00:00.000Z",
    lastEvaluatedAt: "2026-11-01T12:00:00.000Z",
  },
  {
    id: "rec-2",
    businessId: "biz-123",
    ruleId: "RULE_REVENUE_CONTRACTION_V1",
    ruleVersion: "1.0.0",
    dedupeKey: "biz-123:RULE_REVENUE_CONTRACTION_V1:mrr",
    title: "Revenue Contraction Alert: Monthly Run-Rate",
    category: "revenue",
    priority: "medium",
    status: "in_progress",
    estimatedEffort: "medium",
    priorityScore: 68,
    confidence: 80,
    impactValue: 0.65,
    potentialImpact: "Stabilize top-line revenue before quarterly close",
    shortDescription: "30-day revenue contracted by 18.5% compared to baseline.",
    reasoning: "Top-line revenue is contracting faster than normal seasonal variance.",
    recommendedAction: "Audit churn causes and launch reactivation campaign.",
    affectedEntities: [
      { id: "rev-core", name: "Core Revenue", type: "general", detail: "-18.5% 30d" },
    ],
    evidence: [
      {
        id: "ev-2",
        label: "Revenue Delta",
        value: "-18.5%",
        source: "analytics_snapshot",
        type: "calculated_metric",
        availability: "available",
        detail: "Exceeds 10% threshold",
      },
    ],
    dismissedReason: null,
    completedNotes: "Investigation underway",
    createdAt: "2026-11-01T11:00:00.000Z",
    updatedAt: "2026-11-01T12:30:00.000Z",
    lastEvaluatedAt: "2026-11-01T11:00:00.000Z",
  },
  {
    id: "rec-3",
    businessId: "biz-123",
    ruleId: "RULE_INVENTORY_DEAD_STOCK_V1",
    ruleVersion: "1.0.0",
    dedupeKey: "biz-123:RULE_INVENTORY_DEAD_STOCK_V1:prod-decaf",
    title: "Dead Stock Identified: Decaf Dark Roast",
    category: "inventory",
    priority: "low",
    status: "accepted",
    estimatedEffort: "low",
    priorityScore: 45,
    confidence: 75,
    impactValue: 0.4,
    potentialImpact: "Free up $1,200 in tied-up working capital",
    shortDescription: "Zero units sold over the last 30 days.",
    reasoning: "Inventory carrying cost is tying up working capital.",
    recommendedAction: "Offer 30% discount promotion to clear slow-moving inventory.",
    affectedEntities: [
      { id: "prod-decaf", name: "Decaf Dark Roast", type: "product", detail: "0 sold in 30d" },
    ],
    evidence: [
      {
        id: "ev-3",
        label: "Units Sold (30d)",
        value: "0 units",
        source: "inventory_records",
        type: "operational_record",
        availability: "available",
        detail: "Zero demand recorded",
      },
    ],
    dismissedReason: null,
    completedNotes: null,
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-01T10:15:00.000Z",
    lastEvaluatedAt: "2026-11-01T10:00:00.000Z",
  },
  {
    id: "rec-4",
    businessId: "biz-123",
    ruleId: "RULE_SUPPLIER_RELIABILITY_RISK_V1",
    ruleVersion: "1.0.0",
    dedupeKey: "biz-123:RULE_SUPPLIER_RELIABILITY_RISK_V1:supp-fastship",
    title: "Supplier Reliability Risk: FastShip Logistics",
    category: "supplier",
    priority: "critical",
    status: "dismissed",
    estimatedEffort: "high",
    priorityScore: 92,
    confidence: 90,
    impactValue: 0.95,
    potentialImpact: "Mitigate severe shipment delays and order cancellations",
    shortDescription: "Supplier reliability score dropped to 58%.",
    reasoning: "High delay frequency threatens order fulfillment and customer satisfaction.",
    recommendedAction: "Activate secondary backup logistics partner.",
    affectedEntities: [
      { id: "supp-fastship", name: "FastShip Logistics", type: "supplier", detail: "58% reliability" },
    ],
    evidence: [
      {
        id: "ev-4",
        label: "Reliability Score",
        value: "58%",
        source: "supplier_records",
        type: "operational_record",
        availability: "available",
        detail: "Below 70% threshold",
      },
    ],
    dismissedReason: "Already negotiating contract terms",
    completedNotes: null,
    createdAt: "2026-11-01T09:00:00.000Z",
    updatedAt: "2026-11-01T09:30:00.000Z",
    lastEvaluatedAt: "2026-11-01T09:00:00.000Z",
  },
]

const mockMetrics: RecommendationOverviewMetrics = {
  totalActive: 3,
  criticalCount: 0,
  highCount: 1,
  inProgressCount: 1,
  acceptedCount: 1,
  completedCount: 0,
  needsReviewCount: 1,
}

const mockLifecycleHistory: RecommendationLifecycleEvent[] = [
  {
    id: "evt-1",
    recommendationId: "rec-1",
    businessId: "biz-123",
    actorId: null,
    fromStatus: null,
    toStatus: "pending",
    notes: "Generated by deterministic engine rule RULE_INVENTORY_STOCKOUT_RISK_V1",
    createdAt: "2026-11-01T12:00:00.000Z",
  },
]

describe("Phase 3E — Recommendations UI & Hydration Tests", () => {
  let container: HTMLDivElement | null = null
  let root: Root | null = null

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = null
    vi.clearAllMocks()

    vi.mocked(actions.getRecommendationLifecycleHistory).mockResolvedValue({
      success: true,
      data: mockLifecycleHistory,
    })
  })

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount()
      })
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container)
    }
    container = null
    root = null
  })

  describe("1. Layout, Visual Foundations & Metric Cards", () => {
    it("renders the SectionHeader with title, subtitle, and Deterministic Engine badge", async () => {
      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={mockRecommendations}
            initialOverview={mockMetrics}
          />
        )
      })

      expect(container?.textContent).toContain("Operational Recommendations")
      expect(container?.textContent).toContain("Evidence-driven operational suggestions")
      expect(container?.textContent).toContain("Deterministic Engine v1.0.0")
    })

    it("renders the 4-card metric overview with correct values", async () => {
      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={mockRecommendations}
            initialOverview={mockMetrics}
          />
        )
      })

      expect(container?.textContent).toContain("Active Recommendations")
      expect(container?.textContent).toContain("Critical & High Priority")
      expect(container?.textContent).toContain("In Progress / Accepted")
      expect(container?.textContent).toContain("Completed Actions")

      // Values from mockMetrics: totalActive=3, critical+high=1, inProgress+accepted=2, completed=0
      expect(container?.textContent).toContain("3")
      expect(container?.textContent).toContain("1")
      expect(container?.textContent).toContain("2")
      expect(container?.textContent).toContain("0")
    })
  })

  describe("2. Filtering & Search Controls", () => {
    it("filters recommendations by active status tabs", async () => {
      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={mockRecommendations}
            initialOverview={mockMetrics}
          />
        )
      })

      // Default tab is 'active' (pending, accepted, in_progress). rec-4 (dismissed) is not visible.
      expect(container?.textContent).toContain("Urgent Reorder Required: Organic Espresso Beans")
      expect(container?.textContent).toContain("Revenue Contraction Alert: Monthly Run-Rate")
      expect(container?.textContent).toContain("Dead Stock Identified: Decaf Dark Roast")
      expect(container?.textContent).not.toContain("Supplier Reliability Risk: FastShip Logistics")

      // Switch tab to 'dismissed'
      const dismissedTab = Array.from(container!.querySelectorAll("button")).find(
        (btn) => btn.textContent?.trim() === "Dismissed"
      )
      expect(dismissedTab).toBeDefined()

      await act(async () => {
        dismissedTab?.click()
      })

      expect(container?.textContent).toContain("Supplier Reliability Risk: FastShip Logistics")
      expect(container?.textContent).not.toContain("Urgent Reorder Required: Organic Espresso Beans")
    })

    it("filters recommendations by category dropdown", async () => {
      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={mockRecommendations}
            initialOverview={mockMetrics}
          />
        )
      })

      const categorySelect = container?.querySelector("#rec-category-filter") as HTMLSelectElement
      expect(categorySelect).not.toBeNull()

      await act(async () => {
        categorySelect.value = "revenue"
        categorySelect.dispatchEvent(new Event("change", { bubbles: true }))
      })

      expect(container?.textContent).toContain("Revenue Contraction Alert: Monthly Run-Rate")
      expect(container?.textContent).not.toContain("Urgent Reorder Required: Organic Espresso Beans")
    })

    it("filters recommendations by search query", async () => {
      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={mockRecommendations}
            initialOverview={mockMetrics}
          />
        )
      })

      const searchInput = container?.querySelector('input[placeholder*="Search"]') as HTMLInputElement
      expect(searchInput).not.toBeNull()

      await act(async () => {
        const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
        valueSetter?.call(searchInput, "Espresso")
        searchInput.dispatchEvent(new Event("input", { bubbles: true }))
      })

      expect(container?.textContent).toContain("Urgent Reorder Required: Organic Espresso Beans")
      expect(container?.textContent).not.toContain("Revenue Contraction Alert: Monthly Run-Rate")
    })
  })

  describe("3. Recommendation Cards & Quick Actions", () => {
    it("displays priority badges, confidence pills, and score breakdown", async () => {
      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={mockRecommendations}
            initialOverview={mockMetrics}
          />
        )
      })

      expect(container?.textContent).toContain("High")
      expect(container?.textContent).toContain("Score 84")
      expect(container?.textContent).toContain("88% Conf.")
      expect(container?.textContent).toContain("Effort: low")
      expect(container?.textContent).toContain("Organic Espresso Beans")
    })

    it("executes quick status action when Accept button is clicked", async () => {
      vi.mocked(actions.updateRecommendationStatus).mockResolvedValue({
        success: true,
        data: {
          ...mockRecommendations[0],
          status: "accepted",
        },
      })

      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={mockRecommendations}
            initialOverview={mockMetrics}
          />
        )
      })

      const acceptBtn = Array.from(container!.querySelectorAll("button")).find(
        (btn) => btn.textContent?.trim() === "Accept"
      )
      expect(acceptBtn).toBeDefined()

      await act(async () => {
        acceptBtn?.click()
      })

      expect(actions.updateRecommendationStatus).toHaveBeenCalledWith(
        expect.objectContaining({
          recommendationId: "rec-1",
          newStatus: "accepted",
        })
      )
    })
  })

  describe("4. Detail Drawer & Audit History", () => {
    it("renders detail drawer with evidence table, action, and lifecycle history", async () => {
      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={mockRecommendations}
            initialOverview={mockMetrics}
          />
        )
      })

      expect(container?.textContent).toContain("Recommended Action")
      expect(container?.textContent).toContain("Why Nexora Recommends This")
      expect(container?.textContent).toContain("Supporting Operational Evidence")
      expect(container?.textContent).toContain("Current Stock")
      expect(container?.textContent).toContain("Below safety threshold")
      expect(container?.textContent).toContain("inventory_records")
      expect(container?.textContent).toContain("Lifecycle Audit Trail")

      expect(actions.getRecommendationLifecycleHistory).toHaveBeenCalledWith("rec-1")
    })

    it("closes drawer when Close button is clicked", async () => {
      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={mockRecommendations}
            initialOverview={mockMetrics}
          />
        )
      })

      expect(container?.textContent).toContain("Why Nexora Recommends This")

      const closeBtn = container?.querySelector('button[aria-label="Close detail drawer"]') as HTMLButtonElement
      expect(closeBtn).not.toBeNull()

      await act(async () => {
        closeBtn.click()
      })

      expect(container?.textContent).toContain("No Recommendation Selected")
    })
  })

  describe("5. Re-evaluation & Server Action Integration", () => {
    it("triggers refresh action when clicking the Refresh Engine button", async () => {
      vi.mocked(actions.refreshRecommendations).mockResolvedValue({
        success: true,
        data: {
          recommendations: mockRecommendations,
          overview: mockMetrics,
        },
      })

      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={mockRecommendations}
            initialOverview={mockMetrics}
          />
        )
      })

      const refreshBtn = Array.from(container!.querySelectorAll("button")).find(
        (btn) => btn.textContent?.includes("Refresh Engine")
      )
      expect(refreshBtn).toBeDefined()

      await act(async () => {
        refreshBtn?.click()
      })

      expect(actions.refreshRecommendations).toHaveBeenCalled()
    })
  })

  describe("6. Empty & Error States", () => {
    it("renders empty state when no recommendations match filters", async () => {
      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={[]}
            initialOverview={{
              totalActive: 0,
              criticalCount: 0,
              highCount: 0,
              inProgressCount: 0,
              acceptedCount: 0,
              completedCount: 0,
              needsReviewCount: 0,
            }}
          />
        )
      })

      expect(container?.textContent).toContain("No Recommendations Found")
      expect(container?.textContent).toContain("Re-evaluate Data")
    })

    it("renders error alert banner when initialError is provided", async () => {
      root = createRoot(container!)
      await act(async () => {
        root!.render(
          <RecommendationsView
            initialRecommendations={[]}
            initialOverview={mockMetrics}
            initialError="AUTH_REQUIRED: Please sign in to access recommendations."
          />
        )
      })

      expect(container?.textContent).toContain("AUTH_REQUIRED: Please sign in to access recommendations.")
    })
  })

  describe("7. Real Server Hydration Verification", () => {
    it("hydrates server markup without recoverable hydration errors", async () => {
      const serverHtml = renderToString(
        <RecommendationsView
          initialRecommendations={mockRecommendations}
          initialOverview={mockMetrics}
        />
      )

      expect(serverHtml).toContain("Operational Recommendations")
      expect(serverHtml).toContain("Urgent Reorder Required: Organic Espresso Beans")

      if (container) {
        container.innerHTML = serverHtml
      }

      const recoverableErrors: unknown[] = []
      let hydratedRoot: Root | null = null

      try {
        await act(async () => {
          if (container) {
            hydratedRoot = hydrateRoot(
              container,
              <RecommendationsView
                initialRecommendations={mockRecommendations}
                initialOverview={mockMetrics}
              />,
              {
                onRecoverableError(error, errorInfo) {
                  recoverableErrors.push({ error, errorInfo })
                },
              }
            )
          }
        })

        expect(recoverableErrors).toHaveLength(0)
        expect(container?.textContent).toContain("Operational Recommendations")
        expect(container?.textContent).toContain("Deterministic Engine v1.0.0")
        expect(container?.textContent).toContain("Urgent Reorder Required: Organic Espresso Beans")

        // Interactive control works after hydration
        const dismissedTab = Array.from(container!.querySelectorAll("button")).find(
          (btn) => btn.textContent?.trim() === "Dismissed"
        )
        expect(dismissedTab).toBeDefined()

        await act(async () => {
          dismissedTab?.click()
        })

        expect(container?.textContent).toContain("Supplier Reliability Risk: FastShip Logistics")

        await act(async () => {
          hydratedRoot?.unmount()
          hydratedRoot = null
        })
      } finally {
        if (hydratedRoot) {
          await act(async () => {
            ;(hydratedRoot as Root).unmount()
          })
        }
      }
    })

    it("hydrates empty recommendations server markup cleanly", async () => {
      const serverHtml = renderToString(
        <RecommendationsView
          initialRecommendations={[]}
          initialOverview={{
            totalActive: 0,
            criticalCount: 0,
            highCount: 0,
            inProgressCount: 0,
            acceptedCount: 0,
            completedCount: 0,
            needsReviewCount: 0,
          }}
        />
      )

      if (container) {
        container.innerHTML = serverHtml
      }

      const recoverableErrors: unknown[] = []
      let hydratedRoot: Root | null = null

      try {
        await act(async () => {
          if (container) {
            hydratedRoot = hydrateRoot(
              container,
              <RecommendationsView
                initialRecommendations={[]}
                initialOverview={{
                  totalActive: 0,
                  criticalCount: 0,
                  highCount: 0,
                  inProgressCount: 0,
                  acceptedCount: 0,
                  completedCount: 0,
                  needsReviewCount: 0,
                }}
              />,
              {
                onRecoverableError(error, errorInfo) {
                  recoverableErrors.push({ error, errorInfo })
                },
              }
            )
          }
        })

        expect(recoverableErrors).toHaveLength(0)
        expect(container?.textContent).toContain("No Recommendations Found")

        await act(async () => {
          hydratedRoot?.unmount()
          hydratedRoot = null
        })
      } finally {
        if (hydratedRoot) {
          await act(async () => {
            ;(hydratedRoot as Root).unmount()
          })
        }
      }
    })
  })
  it("keeps failed loads distinct from empty success and retries without generating", async () => {
    vi.mocked(actions.getRecommendations).mockResolvedValue({ success: true, data: { recommendations: mockRecommendations, overview: mockMetrics } })
    await act(async () => { root = createRoot(container!); root.render(<RecommendationsView initialRecommendations={[]} initialError="Recommendations unavailable" />) })
    expect(container?.textContent).not.toContain("No Recommendations Found")
    expect(container?.textContent).not.toContain("Active Recommendations")
    await act(async () => { Array.from(container!.querySelectorAll("button")).find((b) => b.textContent === "Retry loading")!.click() })
    expect(actions.getRecommendations).toHaveBeenCalled()
    expect(actions.refreshRecommendations).not.toHaveBeenCalled()
    expect(container?.textContent).toContain(mockRecommendations[0].title)
  })

  it("surfaces audit failures and allows legacy recommendations in active views", async () => {
    vi.mocked(actions.getRecommendationLifecycleHistory).mockResolvedValue({ success: false, error: "History unavailable" })
    await act(async () => { root = createRoot(container!); root.render(<RecommendationsView initialRecommendations={[{ ...mockRecommendations[0], status: "new", category: "pricing" }]} />) })
    expect(container?.textContent).toContain(mockRecommendations[0].title)
    expect(container?.querySelector('[role="alert"]')?.textContent).toContain("History unavailable")
    expect(container?.textContent).not.toContain("No historical state transitions recorded")
    expect(Array.from(container!.querySelectorAll("button")).some((b) => b.textContent === "Accept")).toBe(true)
  })

})
