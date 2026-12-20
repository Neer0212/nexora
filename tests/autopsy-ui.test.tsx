// @vitest-environment jsdom

/**
 * Tests for Phase 3A: Business Autopsy UI Redesign
 * Uses react-dom/server renderToStaticMarkup for deterministic rendering tests without external dependencies.
 */

import React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { describe, it, expect, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"

import AutopsyView, { type AutopsyProps } from "../src/components/investigate/AutopsyView"
import { getIndustryConfig } from "../src/lib/industries"

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/autopsy",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}))

describe("Phase 3A — Business Autopsy UI Redesign", () => {
  const baseMockProps: AutopsyProps = {
    businessName: "Acme Enterprises",
    currencyCode: "USD",
    industryConfig: getIndustryConfig("general_retail"),
    latestDate: "2026-10-30",
    sourceComposition: {
      type: "operational",
      label: "Operational Ledger",
      detail: "Operational data active",
      operationalRows: 1250,
      uploadedRows: 0,
      demoRows: 0,
      unknownRows: 0,
    },
    datasets: ["pos_orders.csv"],
    comparison: {
      currentRevenue: 85000,
      previousRevenue: 100000,
      revenueChange: -15.0,
      currentOrders: 850,
      previousOrders: 890,
      ordersChange: -4.5,
      currentUnits: 1200,
      previousUnits: 1350,
      currentAOV: 100,
      previousAOV: 112.35,
      aovChange: -11.0,
    },
    orderMetrics: {
      revenue: 85000,
      orders: 850,
      units: 1200,
      averageOrderValue: 100,
      returns: 12,
      totalRows: 850,
    },
    inventoryMetrics: {
      totalValue: 42000,
      recordCount: 45,
      lowStockCount: 4,
      outOfStockCount: 2,
      hasReorderData: true,
      items: [
        {
          product: "Espresso Beans 1kg",
          sku: "COF-001",
          currentStock: 3,
          reorderLevel: 10,
          status: "Critical",
          unitCost: 15,
          inventoryValue: 45,
        },
      ],
    },
    supplierMetrics: {
      count: 6,
      riskyCount: 2,
      averageLeadTime: 12.4,
      hasReliabilityData: true,
      items: [
        {
          name: "Global Roast Corp",
          leadTime: 14,
          reliability: 72,
          status: "active",
          riskLevel: "High",
        },
      ],
    },
    expenseMetrics: {
      totalAmount: 18500,
      count: 24,
      topCategory: { name: "Raw Ingredients", amount: 9200 },
    },
    customerCount: 340,
    topProducts: [
      {
        id: "COF-001",
        name: "Espresso Beans 1kg",
        revenue: 28500,
        units: 420,
        orders: 380,
        share: 33.5,
        category: "Coffee",
      },
    ],
    topCustomers: [
      {
        name: "Morning Brew Cafe",
        revenue: 12400,
        share: 14.5,
      },
    ],
  }

  it("renders investigation header with semantic theme tokens and provenance badge", () => {
    const html = renderToStaticMarkup(<AutopsyView {...baseMockProps} />)

    expect(html).toContain("OPERATIONAL INVESTIGATION")
    expect(html).toContain("Business Autopsy")
    expect(html).toContain("Acme Enterprises")
    expect(html).toContain("Operational Ledger")
    expect(html).toContain("Through 2026-10-30")
    expect(html).toContain("border-border-default")
    expect(html).toContain("text-text-primary")
  })

  it("renders domain selector with revenue decline badge and inventory risk count", () => {
    const html = renderToStaticMarkup(<AutopsyView {...baseMockProps} />)

    expect(html).toContain("Revenue")
    expect(html).toContain("15.0%")
    expect(html).toContain("Inventory")
    expect(html).toContain("4 risk")
    expect(html).toContain("Suppliers")
    expect(html).toContain("2 flagged")
    expect(html).toContain("Expenses")
  })

  it("renders active investigation summary card and connected evidence timeline", () => {
    const html = renderToStaticMarkup(<AutopsyView {...baseMockProps} />)

    expect(html).toContain("Active Investigation · REVENUE")
    expect(html).toContain("High Priority")
    expect(html).toContain("Net sales decreased 15.0% over the trailing 30 days.")
    expect(html).toContain("Connected Evidence Timeline")
    expect(html).toContain("VERIFIED SIGNAL")
    expect(html).toContain("EVIDENCE · VOLUME VS TICKET SIZE")
    expect(html).toContain("CONTRIBUTING FACTOR · INVENTORY DEPLETION")
    expect(html).toContain("OPERATIONAL TRACE · SUPPLIER DEPENDENCY")
  })

  it("renders EvidenceDrawer with verified signals and responds to source composition", () => {
    const html = renderToStaticMarkup(<AutopsyView {...baseMockProps} />)

    expect(html).toContain("Verified Operational Evidence &amp; Provenance")
    expect(html).toContain("verified")
    expect(html).toContain("Inspect proof")

    // Demo provenance check
    const demoProps: AutopsyProps = {
      ...baseMockProps,
      sourceComposition: {
        type: "demo",
        label: "Demo Data",
        detail: "Synthesized sample data",
        operationalRows: 0,
        uploadedRows: 0,
        demoRows: 850,
        unknownRows: 0,
      },
    }
    const demoHtml = renderToStaticMarkup(<AutopsyView {...demoProps} />)
    expect(demoHtml).toContain("Demonstration Evidence &amp; Provenance")
  })

  it("renders secondary monitored signals with 2-column tablet and 3-column desktop layout", () => {
    const html = renderToStaticMarkup(<AutopsyView {...baseMockProps} />)
    expect(html).toContain("grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4")
  })

  it("renders operational assessment and action links", () => {
    const html = renderToStaticMarkup(<AutopsyView {...baseMockProps} />)

    expect(html).toContain("ASSESSMENT · SYNTHESIS OF OPERATIONAL EVIDENCE")
    expect(html).toContain("Likely Contributing Factor")
    expect(html).toContain("Evidence-backed")
    expect(html).toContain("Recommended Operational Actions")
    expect(html).toContain("href=\"/products\"")
    expect(html).toContain("href=\"/inventory\"")
    expect(html).toContain("href=\"/suppliers\"")
    expect(html).toContain("href=\"/pos/orders\"")
  })

  it("renders EmptyState when completely empty", () => {
    const emptyProps: AutopsyProps = {
      ...baseMockProps,
      orderMetrics: {
        revenue: 0,
        orders: 0,
        units: 0,
        averageOrderValue: 0,
        returns: 0,
        totalRows: 0,
      },
      inventoryMetrics: {
        totalValue: 0,
        recordCount: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
        hasReorderData: false,
        items: [],
      },
      supplierMetrics: {
        count: 0,
        riskyCount: 0,
        averageLeadTime: null,
        hasReliabilityData: false,
        items: [],
      },
      topProducts: [],
    }

    const html = renderToStaticMarkup(<AutopsyView {...emptyProps} />)
    expect(html).toContain("No significant operational anomalies detected.")
    expect(html).toContain("Return to Business Brain")
  })

  it("does not show missing or partial inventory valuation as a complete zero", async () => {
    const unavailableProps: AutopsyProps = {
      ...baseMockProps,
      inventoryMetrics: {
        ...baseMockProps.inventoryMetrics,
        totalValue: null,
        isPartialValuation: false,
        items: baseMockProps.inventoryMetrics.items.map((item) => ({ ...item, unitCost: null, inventoryValue: null })),
      },
    }
    const container = document.createElement("div")
    const root = createRoot(container)
    await act(async () => root.render(<AutopsyView {...unavailableProps} />))
    const inventoryButton = [...container.querySelectorAll("button")].find((button) => button.textContent?.includes("Inventory"))
    await act(async () => inventoryButton?.click())
    expect(container.innerHTML).toContain("Unavailable (unit costs missing)")
    expect(container.innerHTML).not.toContain("$0.00")
    await act(async () => root.unmount())

    const partialProps: AutopsyProps = {
      ...baseMockProps,
      inventoryMetrics: { ...baseMockProps.inventoryMetrics, isPartialValuation: true, valuationCoveragePercent: 50 },
    }
    const partialContainer = document.createElement("div")
    const partialRoot = createRoot(partialContainer)
    await act(async () => partialRoot.render(<AutopsyView {...partialProps} />))
    const partialInventoryButton = [...partialContainer.querySelectorAll("button")].find((button) => button.textContent?.includes("Inventory"))
    await act(async () => partialInventoryButton?.click())
    expect(partialContainer.innerHTML).toContain("Partial ·")
    expect(partialContainer.innerHTML).toContain("50% coverage")
    await act(async () => partialRoot.unmount())
  })

  it("renders insufficient operational evidence state when variance exists without attribution data", () => {
    const insufficientProps: AutopsyProps = {
      ...baseMockProps,
      topProducts: [],
      inventoryMetrics: {
        totalValue: 0,
        recordCount: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
        hasReorderData: false,
        items: [],
      },
      supplierMetrics: {
        count: 0,
        riskyCount: 0,
        averageLeadTime: null,
        hasReliabilityData: false,
        items: [],
      },
    }

    const html = renderToStaticMarkup(<AutopsyView {...insufficientProps} />)
    expect(html).toContain("Insufficient Operational Evidence")
    expect(html).toContain("primary drivers remain untraced")
    expect(html).toContain("Catalogue / stock trace unavailable")
  })
})
