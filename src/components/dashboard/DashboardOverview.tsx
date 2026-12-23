"use client"

import React from "react"
import Link from "next/link"
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Brain,
  Compass,
  Database,
  Package,
  Receipt,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Truck,
  Users,
} from "lucide-react"
import type { IndustryConfig } from "@/lib/industries"
import { SectionHeader } from "@/components/ui/section-header"
import { Badge, ProvenancePill } from "@/components/ui/badge"
import { MetricCard } from "@/components/ui/metric-card"
import { MetricGrid } from "@/components/ui/metric-grid"
import { EvidenceDrawer, type EvidenceItem } from "@/components/ui/evidence-drawer"
import { EmptyState } from "@/components/ui/empty-state"

export type TrendPoint = { label: string; value: number }

export type RecentOrder = {
  orderNumber: string
  customer: string
  amount: number
  status: string
  date: string
}

export type ProductPoint = { name: string; value: number }

export type Insight = { title: string; description: string; evidence: string }

export type DashboardData = {
  businessName?: string
  currencyCode: string
  industryConfig: IndustryConfig
  hasData: boolean
  revenue: number
  ordersCount: number
  unitsSold: number
  averageOrderValue: number
  inventoryValue: number
  inventoryCount: number
  lowStockCount: number
  suppliersCount: number
  customersCount: number
  datasetCount: number
  readyDatasetCount: number
  trend: TrendPoint[]
  recentOrders: RecentOrder[]
  events: never[]
  topProducts: ProductPoint[]
  returnsCount: number
  atRiskSuppliers: number
  financeRevenue: number
  cogs: number | null
  operatingExpenses: number
  grossProfit: number | null
  connected: {
    products: boolean
    inventory: boolean
    suppliers: boolean
    customers: boolean
    finance: boolean
  }
  insight: Insight
  ops: {
    netSales: number
    returns: number
    grossPaymentsCollected: number
    refundsIssued: number
    netPaymentsCollected: number
    expenses: number
    outOfStockCount: number
    pendingPurchases: number
    partiallyReceived: number
    receivedPurchases: number
  } | null
}

function formatCurrency(value: number, currency: string = "USD") {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value)
  } catch {
    return `${currency} ${Math.round(value).toLocaleString()}`
  }
}

function formatCompactCurrency(value: number, currency: string = "USD") {
  const symbol = currency === "INR" ? "₹" : `${currency} `

  if (Math.abs(value) >= 10000000) {
    return `${symbol}${(value / 10000000).toFixed(1)}Cr`
  }
  if (Math.abs(value) >= 100000) {
    return `${symbol}${(value / 100000).toFixed(1)}L`
  }
  if (Math.abs(value) >= 1000) {
    return `${symbol}${(value / 1000).toFixed(1)}K`
  }

  return `${symbol}${Math.round(value).toLocaleString()}`
}

function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      day: "2-digit",
      month: "short",
    }).format(new Date(`${value}T00:00:00`))
  } catch {
    return value
  }
}

export default function DashboardOverview({
  data,
  businessName,
  defaultEvidenceOpen = false,
}: {
  data: DashboardData
  businessName?: string
  defaultEvidenceOpen?: boolean
}) {
  const maxTrend = Math.max(...data.trend.map((point) => point.value), 1)
  const maxProduct = Math.max(...data.topProducts.map((product) => product.value), 1)
  const t = data.industryConfig.terminology
  const resolvedBusinessName = businessName || data.businessName || "Your business"

  // Centralized EvidenceDrawer items
  const evidenceItems: EvidenceItem[] = [
    {
      metric: "Trailing 30d Gross Sales",
      value:
        data.hasData || data.ordersCount > 0
          ? formatCurrency(data.revenue, data.currencyCode)
          : "—",
      period: "Current 30-Day UTC Window",
      source: "orders",
      explanation:
        data.hasData || data.ordersCount > 0
          ? `Calculated from ${data.ordersCount} completed sales order records prior to returns or deductions.`
          : "Gross sales unavailable until order records are connected.",
    },
    {
      metric: "Net Realized Sales",
      value:
        data.hasData || data.ordersCount > 0
          ? formatCurrency(
              data.ops?.netSales ?? (data.revenue - (data.ops?.returns ?? 0)),
              data.currencyCode
            )
          : "—",
      period: "Current 30-Day UTC Window",
      source: "orders",
      explanation:
        data.hasData || data.ordersCount > 0
          ? `Net sales formula: Gross Sales (${formatCompactCurrency(data.revenue, data.currencyCode)}) − Returns (${formatCompactCurrency(data.ops?.returns ?? 0, data.currencyCode)} across ${data.returnsCount} return records).`
          : "Net realized sales unavailable until order records are connected.",
    },
    {
      metric: "Average Ticket (AOV)",
      value:
        data.ordersCount > 0
          ? formatCurrency(data.averageOrderValue, data.currencyCode)
          : "—",
      period: "Current 30-Day UTC Window",
      source: "calculated",
      explanation:
        data.ordersCount > 0
          ? `Derived calculation: Net realized sales divided by ${data.ordersCount} completed orders.`
          : "Average ticket cannot be computed when zero completed orders exist in the reporting window.",
    },
    {
      metric: "Warehouse Stock Valuation",
      value:
        data.connected.inventory || data.inventoryCount > 0
          ? formatCurrency(data.inventoryValue, data.currencyCode)
          : "—",
      period: "Active Snapshot",
      source: "inventory",
      explanation:
        data.connected.inventory || data.inventoryCount > 0
          ? `Estimated holding valuation: unit acquisition cost (unit_cost) × stock quantity across ${data.inventoryCount} catalogued items (${data.lowStockCount} below reorder threshold, ${data.ops?.outOfStockCount ?? 0} out of stock).`
          : "Inventory valuation unavailable until product stock records are connected.",
    },
    {
      metric: "Active Supplier Ledger",
      value:
        data.connected.suppliers || data.suppliersCount > 0
          ? `${data.suppliersCount} suppliers`
          : "—",
      period: "Operational Ledger",
      source: "suppliers",
      explanation:
        data.connected.suppliers || data.suppliersCount > 0
          ? `${data.suppliersCount} active vendor profiles monitored in workspace (${data.atRiskSuppliers} flagged for lead-time extension).`
          : "Supplier data unavailable until vendor profiles are connected.",
    },
    {
      metric: "Customer Registry",
      value:
        data.connected.customers || data.customersCount > 0
          ? `${data.customersCount} customers`
          : "—",
      period: "Active Registry",
      source: "customers",
      explanation:
        data.connected.customers || data.customersCount > 0
          ? `Active client and purchaser profiles registered in workspace database.`
          : "Customer records unavailable until client profiles are connected.",
    },
  ]

  return (
    <div className="space-y-6 text-text-primary">
      {/* 1. STANDARDIZED SECTION HEADER */}
      <SectionHeader
        eyebrow="EXECUTIVE PERFORMANCE OVERVIEW"
        title={t.dashboardTagline || "Performance Overview"}
        description={`Live operational performance, 30-day sales trends, and business intelligence for ${resolvedBusinessName}.`}
        badge={
          <ProvenancePill
            dot
            variant={data.hasData ? "success" : "neutral"}
            status={data.hasData ? "Operational Ledger" : "Awaiting Data"}
          />
        }
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/data-hub"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3.5 py-2 text-xs font-semibold text-text-primary shadow-xs transition-all hover:bg-surface-subtle/60 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Database className="h-3.5 w-3.5 text-text-secondary" />
              <span>Connect Data</span>
            </Link>

            <Link
              href="/autopsy"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-default bg-surface-inverse text-text-inverse px-3.5 py-2 text-xs font-semibold shadow-xs transition-all hover:bg-brand-action-hover hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Investigate in Autopsy</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />

      {/* 2. PRIMARY PERFORMANCE OVERVIEW (MetricGrid) */}
      <MetricGrid columns={4} className="workspace-metrics">
        <MetricCard
          label={t.revenueLabel}
          value={
            data.ordersCount > 0 || data.hasData
              ? formatCompactCurrency(data.revenue, data.currencyCode)
              : "—"
          }
          period="Trailing 30 Days"
          detail={
            data.ordersCount > 0
              ? `${data.ordersCount.toLocaleString()} ${t.ordersLabel.toLowerCase()} (gross sales)`
              : data.hasData
              ? `0 completed ${t.ordersLabel.toLowerCase()} in trailing 30d`
              : `Waiting for ${t.order.plural.toLowerCase()}`
          }
          icon={ShoppingCart}
        />

        <MetricCard
          label={t.unitsLabel}
          value={
            data.ordersCount > 0 || data.hasData
              ? (data.unitsSold ?? 0).toLocaleString()
              : "—"
          }
          period="Trailing 30 Days"
          detail={
            data.unitsSold > 0
              ? `From completed ${t.order.plural.toLowerCase()}`
              : data.hasData || data.ordersCount > 0
              ? `0 units in trailing 30d`
              : `Waiting for ${t.order.plural.toLowerCase()}`
          }
          icon={BarChart3}
        />

        <MetricCard
          label={t.averageOrderValueLabel}
          value={
            data.ordersCount > 0
              ? formatCurrency(data.averageOrderValue, data.currencyCode)
              : "—"
          }
          period="Trailing 30 Days"
          detail={
            data.ordersCount > 0
              ? `Net sales ÷ completed ${t.ordersLabel.toLowerCase()}`
              : `No completed orders to calculate average ticket`
          }
          icon={Sparkles}
        />

        <MetricCard
          label={t.customersLabel}
          value={
            data.connected.customers || data.customersCount > 0
              ? data.customersCount.toLocaleString()
              : "—"
          }
          period="Active Registry"
          detail={
            data.customersCount > 0
              ? `Active ${t.customer.plural.toLowerCase()}`
              : data.connected.customers
              ? `0 active ${t.customer.plural.toLowerCase()} registered`
              : `Waiting for ${t.customer.plural.toLowerCase()}`
          }
          icon={Users}
        />
      </MetricGrid>

      {/* 3. REVENUE MOVEMENT TREND & EXECUTIVE INSIGHT (Split Layout) */}
      <div className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
        {/* Left: 30-Day Daily Revenue Trend Chart */}
        <section className="rounded-2xl border border-border-default bg-surface p-6 sm:p-7 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border-default pb-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                  REVENUE MOVEMENT · TRAILING 30 DAYS
                </span>
                <h3 className="text-base font-semibold text-text-primary mt-0.5">
                  Daily Sales Velocity
                </h3>
              </div>
              <Badge variant="success" dot status="Live Operational" />
            </div>

            <div className="pt-6 pb-2">
              {data.trend.some((point) => point.value > 0) ? (
                <div>
                  <div className="flex h-52 items-end gap-1 sm:gap-1.5">
                    {data.trend.map((point, index) => {
                      const isZero = point.value === 0
                      const tooltip = isZero
                        ? `${point.label}: $0 (No sales recorded)`
                        : `${point.label}: ${formatCurrency(point.value, data.currencyCode)}`

                      return (
                        <div
                          key={`${point.label}-${index}`}
                          className="group relative flex h-full min-w-0 flex-1 flex-col justify-end"
                          title={tooltip}
                        >
                          <div
                            className={`w-full rounded-t-sm transition-colors ${
                              isZero
                                ? "h-0.5 bg-surface-subtle group-hover:bg-surface-subtle/50"
                                : "workspace-trend-bar bg-surface-inverse/70 group-hover:bg-brand-action-hover"
                            }`}
                            style={
                              isZero
                                ? undefined
                                : {
                                    height: `${Math.max((point.value / maxTrend) * 100, 4)}%`,
                                  }
                            }
                          />
                        </div>
                      )
                    })}
                  </div>

                  <div className="mt-3.5 flex items-center justify-between border-t border-border-default/60 pt-2 text-xs font-mono text-text-secondary">
                    <span>{data.trend[0]?.label}</span>
                    <span className="text-[11px] uppercase tracking-wider text-text-secondary">
                      30-Day UTC Range
                    </span>
                    <span>{data.trend.at(-1)?.label}</span>
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="No revenue movement detected"
                  description="Connect order records or process POS transactions to generate 30-day velocity trends."
                />
              )}
            </div>
          </div>
        </section>

        {/* Right: Nexora's Operational Read */}
        <section className="rounded-2xl border border-border-default bg-surface p-6 sm:p-7 shadow-xs flex flex-col justify-between">
          <div>
            <div className="border-b border-border-default pb-4 mb-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                NEXORA&apos;S OPERATIONAL READ
              </span>
              <h3 className="text-base font-semibold text-text-primary mt-0.5">
                Executive Takeaway
              </h3>
            </div>

            <div className="rounded-xl border border-border-default bg-surface-subtle/40 p-5 space-y-3.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary shadow-2xs">
                <Brain className="h-4.5 w-4.5" />
              </div>

              <div>
                <h4 className="text-sm font-semibold text-text-primary">
                  {data.insight.title}
                </h4>
                <p className="mt-1.5 text-xs text-text-primary leading-relaxed">
                  {data.insight.description}
                </p>
              </div>

              <div className="border-t border-border-default/60 pt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-status-success-text">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{data.insight.evidence}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-border-default/60 flex items-center justify-between text-xs">
            <span className="text-text-secondary">Root-cause investigation</span>
            <Link
              href="/autopsy"
              className="inline-flex items-center gap-1 font-semibold text-text-primary hover:underline underline-offset-2"
            >
              <span>Inspect in Autopsy</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </section>
      </div>

      {/* 4. OPERATIONAL DOMAIN SIGNALS (3-COLUMN GRID) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Inventory Signal Card */}
        <Link
          href="/inventory"
          className="group rounded-xl border border-border-default bg-surface p-5 shadow-xs transition-all hover:bg-surface-subtle/40 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              Inventory
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary">
              <Boxes className="h-3.5 w-3.5" />
            </div>
          </div>

          <p className="mt-2 text-xl font-semibold text-text-primary font-mono tabular-nums">
            {data.inventoryValue > 0
              ? formatCompactCurrency(data.inventoryValue, data.currencyCode)
              : data.inventoryCount > 0
              ? `${data.inventoryCount} items`
              : data.connected.inventory
              ? "$0"
              : "—"}
          </p>

          <p className="mt-1 text-xs text-text-primary leading-relaxed">
            {data.ops?.outOfStockCount
              ? `${data.ops.outOfStockCount} item${data.ops.outOfStockCount === 1 ? "" : "s"} out of stock`
              : data.lowStockCount
              ? `${data.lowStockCount} item${data.lowStockCount === 1 ? "" : "s"} below reorder threshold`
              : data.inventoryCount > 0
              ? `${data.inventoryCount} catalogued items tracked`
              : data.connected.inventory
              ? "0 inventory items catalogued"
              : "No inventory added yet"}
          </p>

          <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-text-primary group-hover:text-text-primary">
            <span>Inspect inventory</span>
            <ArrowRight className="h-3 w-3 text-text-secondary group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>

        {/* Suppliers Signal Card */}
        <Link
          href="/suppliers"
          className="group rounded-xl border border-border-default bg-surface p-5 shadow-xs transition-all hover:bg-surface-subtle/40 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              Suppliers
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary">
              <Truck className="h-3.5 w-3.5" />
            </div>
          </div>

          <p className="mt-2 text-xl font-semibold text-text-primary font-mono tabular-nums">
            {data.connected.suppliers || data.suppliersCount > 0
              ? String(data.suppliersCount)
              : data.ops?.pendingPurchases
              ? String(data.ops.pendingPurchases)
              : "—"}
          </p>

          <p className="mt-1 text-xs text-text-primary leading-relaxed">
            {data.ops?.partiallyReceived
              ? `${data.ops.partiallyReceived} purchase${data.ops.partiallyReceived === 1 ? "" : "s"} in transit · ${data.ops.pendingPurchases} pending`
              : data.ops?.pendingPurchases
              ? `${data.ops.pendingPurchases} pending purchase${data.ops.pendingPurchases === 1 ? "" : "s"}`
              : data.atRiskSuppliers > 0
              ? `${data.atRiskSuppliers} supplier${data.atRiskSuppliers === 1 ? "" : "s"} need attention`
              : data.suppliersCount > 0
              ? "All vendors operating within lead-time limits"
              : data.connected.suppliers
              ? "0 active suppliers registered"
              : "Connect supplier data"}
          </p>

          <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-text-primary group-hover:text-text-primary">
            <span>Manage suppliers</span>
            <ArrowRight className="h-3 w-3 text-text-secondary group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>

        {/* Finance Signal Card */}
        <Link
          href="/finance"
          className="group rounded-xl border border-border-default bg-surface p-5 shadow-xs transition-all hover:bg-surface-subtle/40 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              Finance
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary">
              <Receipt className="h-3.5 w-3.5" />
            </div>
          </div>

          <p className="mt-2 text-xl font-semibold text-text-primary font-mono tabular-nums">
            {data.ops?.netSales !== undefined
              ? formatCompactCurrency(data.ops.netSales, data.currencyCode)
              : data.grossProfit !== null
              ? formatCompactCurrency(data.grossProfit, data.currencyCode)
              : data.financeRevenue !== 0
              ? formatCompactCurrency(data.financeRevenue, data.currencyCode)
              : data.connected.finance
              ? formatCompactCurrency(0, data.currencyCode)
              : "—"}
          </p>

          <p className="mt-1 text-xs text-text-primary leading-relaxed">
            {data.ops
              ? data.ops.netSales !== 0 || data.ops.refundsIssued || data.ops.expenses
                ? `Net sales${data.ops.refundsIssued ? ` · ${formatCompactCurrency(data.ops.refundsIssued, data.currencyCode)} refunded` : ""}${data.ops.expenses ? ` · ${formatCompactCurrency(data.ops.expenses, data.currencyCode)} expenses` : ""}`
                : "0 net sales recorded in period"
              : data.financeRevenue
              ? `Gross profit from ${formatCompactCurrency(data.financeRevenue, data.currencyCode)} revenue`
              : data.connected.finance
              ? "0 net sales recorded in period"
              : "Connect finance data"}
          </p>

          <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-text-primary group-hover:text-text-primary">
            <span>Open finance ledger</span>
            <ArrowRight className="h-3 w-3 text-text-secondary group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>
      </div>

      {/* 5. BUSINESS COVERAGE (DATA READINESS) */}
      <section className="rounded-2xl border border-border-default bg-surface p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-border-default pb-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              DATA READINESS & COVERAGE
            </span>
            <h3 className="text-sm font-semibold text-text-primary mt-0.5">
              Connected Operational Domains
            </h3>
          </div>
          <Database className="h-4 w-4 text-text-secondary" />
        </div>

        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <CoverageItem label="Products" connected={data.connected.products} />
          <CoverageItem label="Inventory" connected={data.connected.inventory} />
          <CoverageItem label="Suppliers" connected={data.connected.suppliers} />
          <CoverageItem label="Customers" connected={data.connected.customers} />
          <CoverageItem label="Finance" connected={data.connected.finance} />
        </div>
      </section>

      {/* 6. CATALOG PERFORMANCE & RECENT ORDER ACTIVITY (2-COLUMN GRID) */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top Revenue Drivers */}
        <section className="rounded-2xl border border-border-default bg-surface p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-border-default pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-text-secondary" />
                <h3 className="text-sm font-semibold text-text-primary">
                  Top Revenue Drivers
                </h3>
              </div>
              <span className="text-[11px] font-medium text-text-secondary font-mono">
                Trailing 30 Days
              </span>
            </div>

            {data.topProducts.length ? (
              <div className="space-y-3.5">
                {data.topProducts.map((product, index) => (
                  <div key={product.name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="min-w-0 truncate font-semibold text-text-primary">
                        {index + 1}. {product.name}
                      </span>
                      <span className="shrink-0 font-mono font-medium text-text-primary tabular-nums">
                        {formatCompactCurrency(product.value, data.currencyCode)}
                      </span>
                    </div>

                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                      <div
                        className="h-full rounded-full bg-surface-inverse transition-all duration-500"
                        style={{ width: `${(product.value / maxProduct) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No product sales recorded"
                description="Product-level sales velocity will appear after an orders dataset is connected."
              />
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-border-default/60 flex items-center justify-between text-xs">
            <span className="text-text-secondary">Catalog concentration</span>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 font-semibold text-text-primary hover:underline underline-offset-2"
            >
              <span>View catalog items</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </section>

        {/* Recent Connected Orders */}
        <section className="rounded-2xl border border-border-default bg-surface p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-border-default pb-3 mb-4">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-text-secondary" />
                <h3 className="text-sm font-semibold text-text-primary">
                  Recent Connected Orders
                </h3>
              </div>
              <span className="text-[11px] font-medium text-text-secondary font-mono">
                Latest Transactions
              </span>
            </div>

            {data.recentOrders.length ? (
              <div className="overflow-x-auto rounded-lg border border-border-default bg-surface">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-default bg-surface-subtle/80 text-text-secondary uppercase text-[10px] tracking-wider font-semibold">
                    <tr>
                      <th scope="col" className="px-3.5 py-2">Order</th>
                      <th scope="col" className="px-3.5 py-2">Customer</th>
                      <th scope="col" className="px-3.5 py-2">Date</th>
                      <th scope="col" className="px-3.5 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-default/50 text-text-primary">
                    {data.recentOrders.map((order) => (
                      <tr key={order.orderNumber} className="hover:bg-surface-subtle/20 transition-colors">
                        <td className="px-3.5 py-2.5 font-medium text-text-primary whitespace-nowrap">
                          {order.orderNumber}
                        </td>
                        <td className="px-3.5 py-2.5 text-text-secondary whitespace-nowrap truncate max-w-[120px]">
                          {order.customer}
                        </td>
                        <td className="px-3.5 py-2.5 text-text-secondary whitespace-nowrap font-mono">
                          {formatDate(order.date)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-text-primary whitespace-nowrap tabular-nums">
                          {formatCurrency(order.amount, data.currencyCode)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No transaction records"
                description="Recent orders will appear once completed checkout or POS tickets are registered."
              />
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-border-default/60 flex items-center justify-between text-xs">
            <span className="text-text-secondary">Orders ledger</span>
            <Link
              href="/pos/orders"
              className="inline-flex items-center gap-1 font-semibold text-text-primary hover:underline underline-offset-2"
            >
              <span>Review all orders</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </section>
      </div>

      {/* 7. EXECUTIVE EVIDENCE & PROVENANCE DRAWER */}
      <div>
        <EvidenceDrawer
          title="Verified Operational Evidence & Provenance"
          items={evidenceItems}
          defaultOpen={defaultEvidenceOpen}
        />
      </div>

      {/* 8. DATA SIGNALS & SYSTEM LINKS (3-COLUMN GRID) */}
      <section className="rounded-2xl border border-border-default bg-surface-subtle/30 p-5 sm:p-6 shadow-xs space-y-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          CONNECTED INTELLIGENCE MODULES
        </span>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border-default bg-surface p-4 flex items-start gap-3 shadow-2xs">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-text-primary">Connected Datasets</p>
              <p className="text-sm font-mono font-bold text-text-primary mt-0.5">{data.datasetCount}</p>
              <p className="text-[11px] text-text-secondary mt-0.5">Ready datasets in workspace</p>
            </div>
          </div>

          <div className="rounded-xl border border-border-default bg-surface p-4 flex items-start gap-3 shadow-2xs">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary">
              <RotateCcw className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-text-primary">Returns & Deductions</p>
              <p className="text-sm font-mono font-bold text-text-primary mt-0.5">
                {data.hasData || data.ordersCount > 0 ? data.returnsCount : "—"}
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                {data.hasData || data.ordersCount > 0
                  ? "Processed return records"
                  : "Awaiting order records"}
              </p>
            </div>
          </div>

          <Link
            href="/brain"
            className="group rounded-xl border border-border-default bg-surface p-4 flex items-start justify-between shadow-2xs transition-all hover:bg-surface-subtle/50 hover:border-border-strong"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary group-hover:bg-brand-action-hover group-hover:text-text-inverse transition-colors">
                <Brain className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-text-primary">Business Brain</p>
                <p className="text-sm font-mono font-bold text-text-primary mt-0.5">Active</p>
                <p className="text-[11px] text-text-secondary mt-0.5">Cross-module reasoning engine</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-text-secondary group-hover:text-text-primary group-hover:translate-x-0.5 transition-transform mt-1" />
          </Link>
        </div>
      </section>
    </div>
  )
}

function CoverageItem({
  label,
  connected,
}: {
  label: string
  connected: boolean
}) {
  return (
    <div
      className={`rounded-xl border p-3 flex items-center justify-between transition-colors ${
        connected
          ? "border-border-default bg-surface text-text-primary shadow-2xs"
          : "border-border-default/50 bg-surface-subtle/20 text-text-secondary/60"
      }`}
    >
      <span className="text-xs font-semibold">{label}</span>
      <Badge
        variant={connected ? "success" : "neutral"}
        size="sm"
        dot
        status={connected ? "Connected" : "Inactive"}
      />
    </div>
  )
}
