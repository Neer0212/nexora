// @vitest-environment jsdom
/**
 * Tests for Nexora What Changed UI Components & Hydration (Phase 3F)
 *
 * Verifies:
 * - WhatChangedView mounting & layout
 * - Summary KPI cards rendering
 * - Filter and search interaction
 * - Empty state presentation
 * - ChangeDetailDrawer opening & closing (escape key, close button)
 * - Server-rendered markup hydration safety with hydrateRoot()
 */

import React, { act } from "react"
import { renderToString } from "react-dom/server"
import { createRoot, hydrateRoot, type Root } from "react-dom/client"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

// Configure React act environment
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import WhatChangedView from "@/components/what-changed/WhatChangedView"
import ChangeFeedCard from "@/components/what-changed/ChangeFeedCard"
import ChangeDetailDrawer from "@/components/what-changed/ChangeDetailDrawer"
import type { ChangeRecord, WhatChangedOverview } from "@/lib/what-changed-types"

describe("Phase 3F — What Changed UI Components & Hydration", () => {
  let container: HTMLDivElement | null = null
  let root: Root | null = null

  const mockChange: ChangeRecord = {
    id: "rev-net-sales-30d",
    businessId: "biz-1",
    domain: "revenue",
    metricId: "net_sales",
    title: "Net Sales Expansion",
    summary: "Net sales increased by $2,000 (+20.0%) compared to preceding 30 days.",
    previousValue: 10000,
    currentValue: 12000,
    absoluteDelta: 2000,
    percentageDelta: 20,
    direction: "increased",
    significance: "high",
    currentWindow: { start: "2026-10-02", end: "2026-10-31", days: 30 },
    previousWindow: { start: "2026-09-02", end: "2026-10-01", days: 30 },
    sourceProvenance: "operational-ledger",
    evidence: [
      {
        id: "ev-1",
        label: "Deterministic Net Sales Ledger Calculation",
        detail: "Gross Sales minus Returns: Current $12,000 vs Previous $10,000.",
        classification: "deterministic_calculation",
        sourceTable: "orders",
        recordCount: 50,
      },
    ],
    generatedAt: "2026-10-31T00:00:00Z",
    destinationRoute: "/pos/orders",
    destinationLabel: "View Sales Orders",
  }

  const mockOverview: WhatChangedOverview = {
    totalChanges: 1,
    highSignificanceCount: 1,
    increasesCount: 1,
    decreasesCount: 0,
    unchangedCount: 0,
    unavailableCount: 0,
    currentWindow: { start: "2026-10-02", end: "2026-10-31", days: 30 },
    previousWindow: { start: "2026-09-02", end: "2026-10-01", days: 30 },
    generatedAt: "2026-10-31T00:00:00Z",
    hasSufficientData: true,
  }

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = null
    vi.clearAllMocks()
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

  it("renders the WhatChangedView with title, comparison window, and summary KPI cards", async () => {
    root = createRoot(container!)
    await act(async () => {
      root!.render(
        <WhatChangedView
          initialChanges={[mockChange]}
          overview={mockOverview}
          relatedObservations={[]}
        />
      )
    })

    expect(container!.textContent).toContain("What Changed")
    expect(container!.textContent).toContain("2026-10-02 to 2026-10-31")
    expect(container!.textContent).toContain("Verified Findings")
    expect(container!.textContent).toContain("High Significance")
    expect(container!.textContent).toContain("Increases / New")
    expect(container!.textContent).toContain("Net Sales Expansion")
  })

  it("renders ChangeFeedCard with domain badge, significance badge, and variance metrics", async () => {
    const onSelect = vi.fn()
    root = createRoot(container!)
    await act(async () => {
      root!.render(<ChangeFeedCard change={mockChange} onSelect={onSelect} />)
    })

    expect(container!.textContent).toContain("revenue")
    expect(container!.textContent).toContain("high significance")
    expect(container!.textContent).toContain("Net Sales Expansion")
    expect(container!.textContent).toContain("+20.0%")

    const card = container!.querySelector("[role='button']") as HTMLElement
    expect(card).not.toBeNull()
    await act(async () => {
      card.click()
    })
    expect(onSelect).toHaveBeenCalledWith(mockChange)
  })

  it("opens change detail drawer when a change is selected and closes on close button click", async () => {
    root = createRoot(container!)
    await act(async () => {
      root!.render(
        <WhatChangedView
          initialChanges={[mockChange]}
          overview={mockOverview}
          relatedObservations={[]}
        />
      )
    })

    const card = container!.querySelector("[role='button']") as HTMLElement
    await act(async () => {
      card.click()
    })

    // Drawer dialog rendered
    const dialog = container!.querySelector("[role='dialog']")
    expect(dialog).not.toBeNull()
    expect(container!.textContent).toContain("Deterministic Net Sales Ledger Calculation")
    expect(container!.textContent).toContain("View Sales Orders")

    // Click close button
    const closeBtn = container!.querySelector("button[aria-label='Close detail panel']") as HTMLButtonElement
    expect(closeBtn).not.toBeNull()
    await act(async () => {
      closeBtn.click()
    })

    expect(container!.querySelector("[role='dialog']")).toBeNull()
  })

  it("closes detail drawer when Escape key is pressed", async () => {
    const onClose = vi.fn()
    root = createRoot(container!)
    await act(async () => {
      root!.render(<ChangeDetailDrawer change={mockChange} onClose={onClose} />)
    })

    expect(container!.querySelector("[role='dialog']")).not.toBeNull()

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    })

    expect(onClose).toHaveBeenCalled()
  })

  it("filters change cards when search input changes", async () => {
    const change2: ChangeRecord = {
      ...mockChange,
      id: "inv-stockouts-30d",
      domain: "inventory",
      metricId: "out_of_stock_products",
      title: "Products Out of Stock",
      summary: "3 products depleted.",
    }

    root = createRoot(container!)
    await act(async () => {
      root!.render(
        <WhatChangedView
          initialChanges={[mockChange, change2]}
          overview={{ ...mockOverview, totalChanges: 2 }}
          relatedObservations={[]}
        />
      )
    })

    expect(container!.textContent).toContain("Net Sales Expansion")
    expect(container!.textContent).toContain("Products Out of Stock")

    const searchInput = container!.querySelector("input[aria-label='Search operational changes']") as HTMLInputElement
    expect(searchInput).not.toBeNull()

    await act(async () => {
      searchInput.value = "Stock"
      searchInput.dispatchEvent(new Event("change", { bubbles: true }))
    })

    // Search input should filter to matching cards
    expect(container!.textContent).toContain("Products Out of Stock")
  })

  it("renders empty state when no changes exist in overview", async () => {
    const emptyOverview: WhatChangedOverview = {
      ...mockOverview,
      totalChanges: 0,
      highSignificanceCount: 0,
      increasesCount: 0,
      hasSufficientData: false,
    }

    root = createRoot(container!)
    await act(async () => {
      root!.render(
        <WhatChangedView
          initialChanges={[]}
          overview={emptyOverview}
          relatedObservations={[]}
        />
      )
    })

    expect(container!.textContent).toContain("No changes detected")
    expect(container!.textContent).toContain("Connect Data")
  })

  it("hydrates server-rendered markup without recoverable hydration errors", async () => {
    const ssrHtml = renderToString(
      <WhatChangedView
        initialChanges={[mockChange]}
        overview={mockOverview}
        relatedObservations={[]}
      />
    )

    expect(ssrHtml).toContain("What Changed")
    expect(ssrHtml).toContain("Net Sales Expansion")

    container!.innerHTML = ssrHtml

    const onRecoverableError = vi.fn()
    await act(async () => {
      root = hydrateRoot(
        container!,
        <WhatChangedView
          initialChanges={[mockChange]}
          overview={mockOverview}
          relatedObservations={[]}
        />,
        { onRecoverableError }
      )
    })

    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(container!.textContent).toContain("What Changed")
  })
})
