/**
 * Tests for Phase 3C: Analytics & Performance Overview UI Redesign
 * Uses react-dom/server renderToStaticMarkup for deterministic rendering tests without external dependencies.
 */

import React from "react"
import { describe, it, expect, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"

import DashboardOverview, { type DashboardData } from "../src/components/dashboard/DashboardOverview"
import { getIndustryConfig } from "../src/lib/industries"

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}))

describe("Phase 3C — Analytics & Performance Overview UI Redesign", () => {
  const baseMockData: DashboardData = {
    businessName: "Acme Retail Co",
    currencyCode: "USD",
    industryConfig: getIndustryConfig("general_retail"),
    hasData: true,
    revenue: 125000,
    ordersCount: 840,
    unitsSold: 1650,
    averageOrderValue: 148.81,
    inventoryValue: 62000,
    inventoryCount: 78,
    lowStockCount: 5,
    suppliersCount: 6,
    customersCount: 420,
    datasetCount: 2,
    readyDatasetCount: 2,
    trend: [
      { label: "01 Oct", value: 0 },
      { label: "15 Oct", value: 4800 },
      { label: "30 Oct", value: 5200 },
    ],
    recentOrders: [
      {
        orderNumber: "ORD-1001",
        customer: "Acme Cafe",
        amount: 240,
        status: "completed",
        date: "2026-10-30",
      },
    ],
    events: [],
    topProducts: [
      { name: "Espresso Roast 1kg", value: 38000 },
      { name: "Filter Blend 500g", value: 22000 },
    ],
    returnsCount: 8,
    atRiskSuppliers: 1,
    financeRevenue: 125000,
    cogs: null,
    operatingExpenses: 18500,
    grossProfit: null,
    connected: {
      products: true,
      inventory: true,
      suppliers: true,
      customers: true,
      finance: true,
    },
    insight: {
      title: "Revenue is concentrated in a small number of products.",
      description: "Top products generate over 35% of total sales volume.",
      evidence: "38% of revenue from top product",
    },
    ops: {
      netSales: 121000,
      returns: 4000,
      grossPaymentsCollected: 125000,
      refundsIssued: 4000,
      netPaymentsCollected: 121000,
      expenses: 18500,
      outOfStockCount: 2,
      pendingPurchases: 3,
      partiallyReceived: 1,
      receivedPurchases: 12,
    },
  }

  it("renders standardized SectionHeader with semantic theme tokens and ProvenancePill", () => {
    const html = renderToStaticMarkup(
      <DashboardOverview data={baseMockData} businessName="Acme Retail Co" />
    )

    expect(html).toContain("EXECUTIVE PERFORMANCE OVERVIEW")
    expect(html).toContain("Acme Retail Co")
    expect(html).toContain("Operational Ledger")
    expect(html).toContain("Connect Data")
    expect(html).toContain("Investigate in Autopsy")
    expect(html).toContain("border-border-default")
    expect(html).toContain("text-text-primary")
  })

  it("renders 4-column primary performance MetricGrid using MetricCard", () => {
    const html = renderToStaticMarkup(
      <DashboardOverview data={baseMockData} businessName="Acme Retail Co" />
    )

    expect(html).toContain("Trailing 30 Days")
    expect(html).toContain("840 orders")
    expect(html).toContain("1,650")
    expect(html).toContain("420")
  })

  it("renders 30-day daily revenue trend chart with bars, tooltips, and axis bounds", () => {
    const html = renderToStaticMarkup(
      <DashboardOverview data={baseMockData} businessName="Acme Retail Co" />
    )

    expect(html).toContain("REVENUE MOVEMENT · TRAILING 30 DAYS")
    expect(html).toContain("Daily Sales Velocity")
    expect(html).toContain("Live Operational")
    expect(html).toContain("01 Oct")
    expect(html).toContain("30 Oct")
    expect(html).toContain("30-Day UTC Range")
    expect(html).toContain("title=\"01 Oct: $0 (No sales recorded)\"")
    expect(html).toContain("title=\"15 Oct: $4,800\"")
  })

  it("renders Nexora operational read card with evidence and autopsy action", () => {
    const html = renderToStaticMarkup(
      <DashboardOverview data={baseMockData} businessName="Acme Retail Co" />
    )

    expect(html).toContain("NEXORA&#x27;S OPERATIONAL READ")
    expect(html).toContain("Executive Takeaway")
    expect(html).toContain("Revenue is concentrated in a small number of products.")
    expect(html).toContain("38% of revenue from top product")
    expect(html).toContain("Inspect in Autopsy")
  })

  it("renders operational domain signal cards for Inventory, Suppliers, and Finance", () => {
    const html = renderToStaticMarkup(
      <DashboardOverview data={baseMockData} businessName="Acme Retail Co" />
    )

    expect(html).toContain("Inventory")
    expect(html).toContain("2 items out of stock")
    expect(html).toContain("Suppliers")
    expect(html).toContain("1 purchase in transit · 3 pending")
    expect(html).toContain("Finance")
    expect(html).toContain("Net sales")
  })

  it("renders data readiness coverage indicators for all 5 domains", () => {
    const html = renderToStaticMarkup(
      <DashboardOverview data={baseMockData} businessName="Acme Retail Co" />
    )

    expect(html).toContain("DATA READINESS &amp; COVERAGE")
    expect(html).toContain("Connected Operational Domains")
    expect(html).toContain("Products")
    expect(html).toContain("Inventory")
    expect(html).toContain("Suppliers")
    expect(html).toContain("Customers")
    expect(html).toContain("Finance")
    expect(html).toContain("Connected")
  })

  it("renders Top Revenue Drivers proportional bars and recent orders table", () => {
    const html = renderToStaticMarkup(
      <DashboardOverview data={baseMockData} businessName="Acme Retail Co" />
    )

    expect(html).toContain("Top Revenue Drivers")
    expect(html).toContain("Espresso Roast 1kg")
    expect(html).toContain("Filter Blend 500g")
    expect(html).toContain("Recent Connected Orders")
    expect(html).toContain("ORD-1001")
    expect(html).toContain("Acme Cafe")
    expect(html).toContain("$240")
  })

  it("renders EvidenceDrawer with verified figures and provenance", () => {
    const html = renderToStaticMarkup(
      <DashboardOverview
        data={baseMockData}
        businessName="Acme Retail Co"
        defaultEvidenceOpen={true}
      />
    )

    expect(html).toContain("Verified Operational Evidence &amp; Provenance")
    expect(html).toContain("Hide evidence")
    expect(html).toContain("6 verified")
    expect(html).toContain("Trailing 30d Gross Sales")
    expect(html).toContain("Net Realized Sales")
    expect(html).toContain("Average Ticket (AOV)")
    expect(html).toContain("Estimated holding valuation: unit acquisition cost (unit_cost) × stock quantity")
    expect(html).toContain("Net sales formula: Gross Sales")
    expect(html).toContain("across 8 return records")
  })

  it("distinguishes genuine zero from unavailable data across KPIs when operational dataset is connected", () => {
    const zeroConnectedData: DashboardData = {
      ...baseMockData,
      hasData: true,
      revenue: 0,
      ordersCount: 0,
      unitsSold: 0,
      averageOrderValue: 0,
      inventoryValue: 0,
      inventoryCount: 0,
      lowStockCount: 0,
      suppliersCount: 0,
      atRiskSuppliers: 0,
      customersCount: 0,
      returnsCount: 0,
      connected: {
        products: true,
        inventory: true,
        suppliers: true,
        customers: true,
        finance: true,
      },
      ops: {
        netSales: 0,
        returns: 0,
        grossPaymentsCollected: 0,
        refundsIssued: 0,
        netPaymentsCollected: 0,
        expenses: 0,
        outOfStockCount: 0,
        pendingPurchases: 0,
        partiallyReceived: 0,
        receivedPurchases: 0,
      },
      trend: [
        { label: "01 Oct", value: 0 },
        { label: "02 Oct", value: 150 },
      ],
    }

    const html = renderToStaticMarkup(
      <DashboardOverview data={zeroConnectedData} businessName="Zero Store" />
    )

    // Primary KPI cards: genuine zero vs undefined AOV
    expect(html).toContain("$0")
    expect(html).toContain("0 completed orders in trailing 30d")
    expect(html).toContain("0 units in trailing 30d")
    expect(html).toContain("No completed orders to calculate average ticket")
    expect(html).toContain("0 active customers registered")

    // Domain signals: genuine zero
    expect(html).toContain("0 inventory items catalogued")
    expect(html).toContain("0 active suppliers registered")
    expect(html).toContain("0 net sales recorded in period")

    // Connected Modules: genuine zero returns
    expect(html).toContain("Processed return records")

    // Daily Sales Velocity chart tooltip for $0 days alongside positive days
    expect(html).toContain("title=\"01 Oct: $0 (No sales recorded)\"")
    expect(html).toContain("title=\"02 Oct: $150\"")
  })

  it("renders calm empty states and dash indicators when data is disconnected", () => {
    const emptyData: DashboardData = {
      ...baseMockData,
      hasData: false,
      revenue: 0,
      ordersCount: 0,
      unitsSold: 0,
      averageOrderValue: 0,
      inventoryValue: 0,
      inventoryCount: 0,
      lowStockCount: 0,
      suppliersCount: 0,
      customersCount: 0,
      datasetCount: 0,
      readyDatasetCount: 0,
      trend: [],
      recentOrders: [],
      topProducts: [],
      returnsCount: 0,
      atRiskSuppliers: 0,
      financeRevenue: 0,
      operatingExpenses: 0,
      connected: {
        products: false,
        inventory: false,
        suppliers: false,
        customers: false,
        finance: false,
      },
      insight: {
        title: "Connect orders or start using the POS to unlock the overview.",
        description: "Nexora will calculate revenue, orders, trends and business signals from your operational data.",
        evidence: "No sales data detected yet",
      },
      ops: null,
    }

    const html = renderToStaticMarkup(
      <DashboardOverview data={emptyData} businessName="Empty Business" />
    )

    expect(html).toContain("Awaiting Data")
    expect(html).toContain("Waiting for orders")
    expect(html).toContain("Waiting for customers")
    expect(html).toContain("No inventory added yet")
    expect(html).toContain("Connect supplier data")
    expect(html).toContain("Connect finance data")
    expect(html).toContain("Awaiting order records")
    expect(html).toContain("No revenue movement detected")
    expect(html).toContain("No product sales recorded")
    expect(html).toContain("No transaction records")
  })
})
