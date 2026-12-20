/**
 * Tests for Phase 3B: Business Brain UI Redesign
 * Uses react-dom/server renderToStaticMarkup for deterministic rendering tests without external dependencies.
 */

import React from "react"
import { describe, it, expect, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"

import BusinessBrain, { type BrainData } from "../src/components/brain/BusinessBrain"
import { getIndustryConfig } from "../src/lib/industries"

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/brain",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}))

describe("Phase 3B — Business Brain UI Redesign", () => {
  const baseMockData: BrainData = {
    businessName: "Apex Retail Co",
    currencyCode: "USD",
    industryConfig: getIndustryConfig("general_retail"),
    currentRevenue: 94000,
    previousRevenue: 80000,
    revenueChange: 17.5,
    currentOrdersCount: 620,
    previousOrdersCount: 540,
    averageOrderValue: 151.61,
    inventoryValue: 58000,
    inventoryCount: 64,
    lowStock: [
      {
        productId: "p-01",
        productName: "Signature Espresso Beans",
        quantity: 4,
        reorderLevel: 15,
      },
    ],
    topProducts: [
      {
        id: "p-01",
        name: "Signature Espresso Beans",
        category: "Beverages",
        revenue: 32000,
        quantity: 450,
        lowStock: true,
      },
      {
        id: "p-02",
        name: "Ceramic Coffee Mug",
        category: "Merchandise",
        revenue: 14000,
        quantity: 280,
        lowStock: false,
      },
    ],
    supplierRisks: [
      {
        id: "s-01",
        name: "Pacific Roast Roasters",
        reliability: 74,
        leadTime: 14,
        riskScore: 2,
      },
    ],
    suppliersCount: 5,
    datasetsCount: 1,
    readyDatasetsCount: 1,
    connectedSignals: 5,
    events: [
      {
        id: "e-01",
        title: "Q4 Seasonal Promotion Launched",
        description: "Holiday catalog live across all points of sale.",
        severity: "notice",
        occurredAt: "2026-10-25T10:00:00Z",
      },
    ],
    recommendations: [
      {
        id: "r-01",
        title: "Initiate Restock for Signature Espresso Beans",
        reason: "Stock level (4) breached configured reorder threshold (15).",
        evidence: {},
        impact: {},
        confidence: 92,
        createdAt: "2026-10-29T14:30:00Z",
      },
    ],
  }

  it("renders standardized SectionHeader with semantic theme tokens and ProvenancePill", () => {
    const html = renderToStaticMarkup(<BusinessBrain data={baseMockData} />)

    expect(html).toContain("BUSINESS CONTEXT LAYER")
    expect(html).toContain("Business Brain")
    expect(html).toContain("Apex Retail Co")
    expect(html).toContain("Operational Ledger")
    expect(html).toContain("Investigate in Autopsy")
    expect(html).toContain("border-border-default")
    expect(html).toContain("text-text-primary")
  })

  it("renders editorial context status hero with connected context gauge", () => {
    const html = renderToStaticMarkup(<BusinessBrain data={baseMockData} />)

    expect(html).toContain("Nexora&#x27;s Operational Read")
    expect(html).toContain("Connected Context")
    expect(html).toContain("5")
    expect(html).toContain("/ 5 core domains")
    expect(html).toContain("Orders")
    expect(html).toContain("Products")
    expect(html).toContain("Inventory")
    expect(html).toContain("Suppliers")
    expect(html).toContain("Customers")
  })

  it("renders 4-column operational health MetricGrid using MetricCard", () => {
    const html = renderToStaticMarkup(<BusinessBrain data={baseMockData} />)

    expect(html).toContain("Trailing 30d Revenue")
    expect(html).toContain("Average Ticket (AOV)")
    expect(html).toContain("Warehouse Stock Valuation")
    expect(html).toContain("Connected Operational Domains")
    expect(html).toContain("5 of 5")
    expect(html).toContain("620 completed orders")
    expect(html).toContain("17.5%")
  })

  it("renders master-detail signals workspace with accessible filter group and evidence detail", () => {
    const html = renderToStaticMarkup(<BusinessBrain data={baseMockData} />)

    expect(html).toContain("Signals Worth Understanding")
    expect(html).toContain('role="group"')
    expect(html).toContain('aria-label="Filter signals by category"')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain("All signals")
    expect(html).toContain("Performance")
    expect(html).toContain("Risks")
    expect(html).toContain("Opportunities")
    expect(html).toContain("Operational Rationale · Why This Matters")
    expect(html).toContain("Verified Operational Evidence")
  })

  it("renders catalog concentration and supplier turnaround entities", () => {
    const html = renderToStaticMarkup(<BusinessBrain data={baseMockData} />)

    expect(html).toContain("Catalog Sales Concentration")
    expect(html).toContain("Signature Espresso Beans")
    expect(html).toContain("Low Stock")
    expect(html).toContain("Ceramic Coffee Mug")
    expect(html).toContain("Supplier Turnaround &amp; Signals")
    expect(html).toContain("Pacific Roast Roasters")
    expect(html).toContain("14 days lead time")
    expect(html).toContain("74% reliability")
  })

  it("renders business events and decisions waiting for review", () => {
    const html = renderToStaticMarkup(<BusinessBrain data={baseMockData} />)

    expect(html).toContain("Recent Business Events")
    expect(html).toContain("Q4 Seasonal Promotion Launched")
    expect(html).toContain("Decisions Waiting for Review")
    expect(html).toContain("Initiate Restock for Signature Espresso Beans")
    expect(html).toContain("92% confidence")
  })

  it("renders EvidenceDrawer with audit provenance for all core figures", () => {
    const html = renderToStaticMarkup(<BusinessBrain data={baseMockData} />)

    expect(html).toContain("Verified Operational Evidence &amp; Provenance")
    expect(html).toContain("Inspect proof")
    expect(html).toContain("6 verified")
  })

  it("renders contextual navigation module links", () => {
    const html = renderToStaticMarkup(<BusinessBrain data={baseMockData} />)

    expect(html).toContain("Contextual Investigation Modules")
    expect(html).toContain("href=\"/autopsy\"")
    expect(html).toContain("href=\"/inventory\"")
    expect(html).toContain("href=\"/suppliers\"")
    expect(html).toContain("href=\"/pos/orders\"")
    expect(html).toContain("href=\"/dashboard\"")
  })

  it("renders empty state gracefully when zero operational records exist", () => {
    const emptyData: BrainData = {
      ...baseMockData,
      currentRevenue: 0,
      previousRevenue: 0,
      revenueChange: null,
      currentOrdersCount: 0,
      previousOrdersCount: 0,
      averageOrderValue: 0,
      inventoryValue: 0,
      inventoryCount: 0,
      lowStock: [],
      topProducts: [],
      supplierRisks: [],
      suppliersCount: 0,
      datasetsCount: 0,
      readyDatasetsCount: 0,
      connectedSignals: 0,
      events: [],
      recommendations: [],
    }

    const html = renderToStaticMarkup(<BusinessBrain data={emptyData} />)

    expect(html).toContain("Awaiting Data")
    expect(html).toContain(">0</span>")
    expect(html).toContain("/ 5 core domains")
    expect(html).toContain("No product sales recorded")
    expect(html).toContain("No Suppliers Connected")
    expect(html).toContain("No business events recorded")
    expect(html).toContain("No recommendations waiting")
  })
})
