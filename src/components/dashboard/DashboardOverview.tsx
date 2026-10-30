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
}: {
  data: DashboardData
  businessName?: string
}) {
  const maxTrend = Math.max(...data.trend.map((point) => point.value), 1)
  const maxProduct = Math.max(...data.topProducts.map((product) => product.value), 1)
  const t = data.industryConfig.terminology
  const resolvedBusinessName = businessName || data.businessName || "Your business"

  // Centralized EvidenceDrawer items
  const evidenceItems: EvidenceItem[] = [
    {
      metric: "Trailing 30d Gross Sales",
      value: formatCurrency(data.revenue, data.currencyCode),
      period: "Current 30-Day Window",
      source: "orders",
      explanation: `Calculated from ${data.ordersCount} completed sales order records.`,
    },
    {
      metric: "Net Realized Sales",
      value: formatCurrency(data.ops?.netSales ?? data.revenue, data.currencyCode),
      period: "Current 30-Day Window",
      source: "orders",
      explanation: `Gross revenue less ${data.returnsCount} processed returns/cancellations.`,
    },
    {
      metric: "Average Ticket (AOV)",
      value: formatCurrency(data.averageOrderValue, data.currencyCode),
      period: "Current 30-Day Window",
      source: "calculated",
      explanation: `Derived calculation: gross revenue divided by ${data.ordersCount} orders.`,
    },
    {
      metric: "Warehouse Stock Valuation",
      value: formatCurrency(data.inventoryValue, data.currencyCode),
      period: "Active Snapshot",
      source: "inventory",
      explanation: `Calculated from ${data.inventoryCount} tracked items (${data.lowStockCount} below reorder threshold).`,
    },
    {
      metric: "Active Supplier Ledger",
      value: `${data.suppliersCount} suppliers`,
      period: "Operational Ledger",
      source: "suppliers",
      explanation: `${data.suppliersCount} active vendor profiles monitored (${data.atRiskSuppliers} flagged for lead-time extension).`,
    },
    {
      metric: "Customer Records",
      value: `${data.customersCount} customers`,
      period: "Active Registry",
      source: "customers",
      explanation: `Active client and purchaser profiles registered in workspace.`,
    },
  ]

  return (
    <div className="space-y-6 text-shadow">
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-bone bg-surface px-3.5 py-2 text-xs font-semibold text-shadow shadow-xs transition-all hover:bg-parchment/60 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shadow"
            >
              <Database className="h-3.5 w-3.5 text-taupe" />
              <span>Connect Data</span>
            </Link>

            <Link
              href="/autopsy"
              className="inline-flex items-center gap-1.5 rounded-lg border border-bone bg-shadow text-parchment px-3.5 py-2 text-xs font-semibold shadow-xs transition-all hover:bg-gunmetal hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shadow"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Investigate in Autopsy</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />

      {/* 2. PRIMARY PERFORMANCE OVERVIEW (MetricGrid) */}
      <MetricGrid columns={4}>
        <MetricCard
          label={t.revenueLabel}
          value={data.revenue ? formatCompactCurrency(data.revenue, data.currencyCode) : "—"}
          period="Trailing 30 Days"
          detail={
            data.ordersCount
              ? `${data.ordersCount.toLocaleString()} ${t.ordersLabel.toLowerCase()}`
              : `Waiting for ${t.order.plural.toLowerCase()}`
          }
          icon={ShoppingCart}
        />

        <MetricCard
          label={t.unitsLabel}
          value={data.unitsSold ? data.unitsSold.toLocaleString() : "—"}
          period="Trailing 30 Days"
          detail={
            data.unitsSold
              ? `From completed ${t.order.plural.toLowerCase()}`
              : `Waiting for ${t.order.plural.toLowerCase()}`
          }
          icon={BarChart3}
        />

        <MetricCard
          label={t.averageOrderValueLabel}
          value={data.averageOrderValue ? formatCurrency(data.averageOrderValue, data.currencyCode) : "—"}
          period="Trailing 30 Days"
          detail={
            data.ordersCount
              ? `${t.revenueLabel} ÷ ${t.ordersLabel.toLowerCase()}`
              : `Waiting for ${t.order.plural.toLowerCase()}`
          }
          icon={Sparkles}
        />

        <MetricCard
          label={t.customersLabel}
          value={data.customersCount ? data.customersCount.toLocaleString() : "—"}
          period="Active Registry"
          detail={
            data.customersCount
              ? `Active ${t.customer.plural.toLowerCase()}`
              : `Waiting for ${t.customer.plural.toLowerCase()}`
          }
          icon={Users}
        />
      </MetricGrid>

      {/* 3. REVENUE MOVEMENT TREND & EXECUTIVE INSIGHT (Split Layout) */}
      <div className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
        {/* Left: 30-Day Daily Revenue Trend Chart */}
        <section className="rounded-2xl border border-bone bg-surface p-6 sm:p-7 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-bone pb-4">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
                  REVENUE MOVEMENT · TRAILING 30 DAYS
                </span>
                <h3 className="text-base font-semibold text-shadow mt-0.5">
                  Daily Sales Velocity
                </h3>
              </div>
              <Badge variant="success" dot status="Live Operational" />
            </div>

            <div className="pt-6 pb-2">
              {data.trend.some((point) => point.value > 0) ? (
                <div>
                  <div className="flex h-52 items-end gap-1 sm:gap-1.5">
                    {data.trend.map((point, index) => (
                      <div
                        key={`${point.label}-${index}`}
                        className="group relative flex h-full min-w-0 flex-1 flex-col justify-end"
                        title={`${point.label}: ${formatCurrency(point.value, data.currencyCode)}`}
                      >
                        <div
                          className="w-full rounded-t-sm bg-shadow/70 transition-colors group-hover:bg-shadow"
                          style={{
                            height: `${Math.max((point.value / maxTrend) * 100, 3)}%`,
                          }}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="mt-3.5 flex items-center justify-between border-t border-bone/60 pt-2 text-xs font-mono text-taupe">
                    <span>{data.trend[0]?.label}</span>
                    <span className="text-[11px] uppercase tracking-wider text-taupe">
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
        <section className="rounded-2xl border border-bone bg-surface p-6 sm:p-7 shadow-xs flex flex-col justify-between">
          <div>
            <div className="border-b border-bone pb-4 mb-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
                NEXORA&apos;S OPERATIONAL READ
              </span>
              <h3 className="text-base font-semibold text-shadow mt-0.5">
                Executive Takeaway
              </h3>
            </div>

            <div className="rounded-xl border border-bone bg-parchment/40 p-5 space-y-3.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-bone bg-parchment text-shadow shadow-2xs">
                <Brain className="h-4.5 w-4.5" />
              </div>

              <div>
                <h4 className="text-sm font-semibold text-shadow">
                  {data.insight.title}
                </h4>
                <p className="mt-1.5 text-xs text-gunmetal leading-relaxed">
                  {data.insight.description}
                </p>
              </div>

              <div className="border-t border-bone/60 pt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-status-success-text">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{data.insight.evidence}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-bone/60 flex items-center justify-between text-xs">
            <span className="text-taupe">Root-cause investigation</span>
            <Link
              href="/autopsy"
              className="inline-flex items-center gap-1 font-semibold text-shadow hover:underline underline-offset-2"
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
          className="group rounded-xl border border-bone bg-surface p-5 shadow-xs transition-all hover:bg-parchment/40 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shadow"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
              Inventory
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-bone bg-parchment text-shadow">
              <Boxes className="h-3.5 w-3.5" />
            </div>
          </div>

          <p className="mt-2 text-xl font-semibold text-shadow font-mono tabular-nums">
            {data.inventoryValue
              ? formatCompactCurrency(data.inventoryValue, data.currencyCode)
              : data.inventoryCount
              ? String(data.inventoryCount)
              : "—"}
          </p>

          <p className="mt-1 text-xs text-gunmetal leading-relaxed">
            {data.ops?.outOfStockCount
              ? `${data.ops.outOfStockCount} item${data.ops.outOfStockCount === 1 ? "" : "s"} out of stock`
              : data.lowStockCount
              ? `${data.lowStockCount} item${data.lowStockCount === 1 ? "" : "s"} below reorder threshold`
              : data.inventoryCount
              ? `${data.inventoryCount} catalogued items tracked`
              : "No inventory added yet"}
          </p>

          <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-shadow group-hover:text-gunmetal">
            <span>Inspect inventory</span>
            <ArrowRight className="h-3 w-3 text-taupe group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>

        {/* Suppliers Signal Card */}
        <Link
          href="/suppliers"
          className="group rounded-xl border border-bone bg-surface p-5 shadow-xs transition-all hover:bg-parchment/40 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shadow"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
              Suppliers
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-bone bg-parchment text-shadow">
              <Truck className="h-3.5 w-3.5" />
            </div>
          </div>

          <p className="mt-2 text-xl font-semibold text-shadow font-mono tabular-nums">
            {data.suppliersCount
              ? String(data.suppliersCount)
              : data.ops?.pendingPurchases
              ? String(data.ops.pendingPurchases)
              : "—"}
          </p>

          <p className="mt-1 text-xs text-gunmetal leading-relaxed">
            {data.ops
              ? data.ops.partiallyReceived
                ? `${data.ops.partiallyReceived} purchase${data.ops.partiallyReceived === 1 ? "" : "s"} in transit · ${data.ops.pendingPurchases} pending`
                : data.ops.pendingPurchases
                ? `${data.ops.pendingPurchases} pending purchase${data.ops.pendingPurchases === 1 ? "" : "s"}`
                : data.ops.receivedPurchases
                ? `${data.ops.receivedPurchases} received`
                : "No purchases recorded"
              : data.atRiskSuppliers
              ? `${data.atRiskSuppliers} supplier${data.atRiskSuppliers === 1 ? "" : "s"} need attention`
              : data.suppliersCount
              ? "All vendors operating within lead-time limits"
              : "Connect supplier data"}
          </p>

          <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-shadow group-hover:text-gunmetal">
            <span>Manage suppliers</span>
            <ArrowRight className="h-3 w-3 text-taupe group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>

        {/* Finance Signal Card */}
        <Link
          href="/finance"
          className="group rounded-xl border border-bone bg-surface p-5 shadow-xs transition-all hover:bg-parchment/40 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shadow"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
              Finance
            </span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-bone bg-parchment text-shadow">
              <Receipt className="h-3.5 w-3.5" />
            </div>
          </div>

          <p className="mt-2 text-xl font-semibold text-shadow font-mono tabular-nums">
            {data.ops
              ? data.ops.netSales
                ? formatCompactCurrency(data.ops.netSales, data.currencyCode)
                : "—"
              : data.grossProfit !== null
              ? formatCompactCurrency(data.grossProfit, data.currencyCode)
              : "—"}
          </p>

          <p className="mt-1 text-xs text-gunmetal leading-relaxed">
            {data.ops
              ? data.ops.netSales
                ? `Net sales${data.ops.refundsIssued ? ` · ${formatCompactCurrency(data.ops.refundsIssued, data.currencyCode)} refunded` : ""}${data.ops.expenses ? ` · ${formatCompactCurrency(data.ops.expenses, data.currencyCode)} expenses` : ""}`
                : "No sales recorded yet"
              : data.financeRevenue
              ? `Gross profit from ${formatCompactCurrency(data.financeRevenue, data.currencyCode)} revenue`
              : "Connect finance data"}
          </p>

          <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-shadow group-hover:text-gunmetal">
            <span>Open finance ledger</span>
            <ArrowRight className="h-3 w-3 text-taupe group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>
      </div>

      {/* 5. BUSINESS COVERAGE (DATA READINESS) */}
      <section className="rounded-2xl border border-bone bg-surface p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-bone pb-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
              DATA READINESS & COVERAGE
            </span>
            <h3 className="text-sm font-semibold text-shadow mt-0.5">
              Connected Operational Domains
            </h3>
          </div>
          <Database className="h-4 w-4 text-taupe" />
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
        <section className="rounded-2xl border border-bone bg-surface p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-bone pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-taupe" />
                <h3 className="text-sm font-semibold text-shadow">
                  Top Revenue Drivers
                </h3>
              </div>
              <span className="text-[11px] font-medium text-taupe font-mono">
                Trailing 30 Days
              </span>
            </div>

            {data.topProducts.length ? (
              <div className="space-y-3.5">
                {data.topProducts.map((product, index) => (
                  <div key={product.name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="min-w-0 truncate font-semibold text-shadow">
                        {index + 1}. {product.name}
                      </span>
                      <span className="shrink-0 font-mono font-medium text-shadow tabular-nums">
                        {formatCompactCurrency(product.value, data.currencyCode)}
                      </span>
                    </div>

                    <div className="h-1.5 overflow-hidden rounded-full bg-bone">
                      <div
                        className="h-full rounded-full bg-shadow transition-all duration-500"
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

          <div className="mt-4 pt-3 border-t border-bone/60 flex items-center justify-between text-xs">
            <span className="text-taupe">Catalog concentration</span>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 font-semibold text-shadow hover:underline underline-offset-2"
            >
              <span>View catalog items</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </section>

        {/* Recent Connected Orders */}
        <section className="rounded-2xl border border-bone bg-surface p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-bone pb-3 mb-4">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-taupe" />
                <h3 className="text-sm font-semibold text-shadow">
                  Recent Connected Orders
                </h3>
              </div>
              <span className="text-[11px] font-medium text-taupe font-mono">
                Latest Transactions
              </span>
            </div>

            {data.recentOrders.length ? (
              <div className="overflow-x-auto rounded-lg border border-bone bg-surface">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-bone bg-parchment/80 text-taupe uppercase text-[10px] tracking-wider font-semibold">
                    <tr>
                      <th scope="col" className="px-3.5 py-2">Order</th>
                      <th scope="col" className="px-3.5 py-2">Customer</th>
                      <th scope="col" className="px-3.5 py-2">Date</th>
                      <th scope="col" className="px-3.5 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-bone/50 text-gunmetal">
                    {data.recentOrders.map((order) => (
                      <tr key={order.orderNumber} className="hover:bg-parchment/20 transition-colors">
                        <td className="px-3.5 py-2.5 font-medium text-shadow whitespace-nowrap">
                          {order.orderNumber}
                        </td>
                        <td className="px-3.5 py-2.5 text-taupe whitespace-nowrap truncate max-w-[120px]">
                          {order.customer}
                        </td>
                        <td className="px-3.5 py-2.5 text-taupe whitespace-nowrap font-mono">
                          {formatDate(order.date)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-shadow whitespace-nowrap tabular-nums">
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

          <div className="mt-4 pt-3 border-t border-bone/60 flex items-center justify-between text-xs">
            <span className="text-taupe">Orders ledger</span>
            <Link
              href="/pos/orders"
              className="inline-flex items-center gap-1 font-semibold text-shadow hover:underline underline-offset-2"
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
        />
      </div>

      {/* 8. DATA SIGNALS & SYSTEM LINKS (3-COLUMN GRID) */}
      <section className="rounded-2xl border border-bone bg-parchment/30 p-5 sm:p-6 shadow-xs space-y-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-taupe">
          CONNECTED INTELLIGENCE MODULES
        </span>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-bone bg-surface p-4 flex items-start gap-3 shadow-2xs">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-bone bg-parchment text-shadow">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-shadow">Connected Datasets</p>
              <p className="text-sm font-mono font-bold text-shadow mt-0.5">{data.datasetCount}</p>
              <p className="text-[11px] text-taupe mt-0.5">Ready datasets in workspace</p>
            </div>
          </div>

          <div className="rounded-xl border border-bone bg-surface p-4 flex items-start gap-3 shadow-2xs">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-bone bg-parchment text-shadow">
              <RotateCcw className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-shadow">Returns & Deductions</p>
              <p className="text-sm font-mono font-bold text-shadow mt-0.5">{data.returnsCount}</p>
              <p className="text-[11px] text-taupe mt-0.5">Processed return records</p>
            </div>
          </div>

          <Link
            href="/brain"
            className="group rounded-xl border border-bone bg-surface p-4 flex items-start justify-between shadow-2xs transition-all hover:bg-parchment/50 hover:border-border-strong"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-bone bg-parchment text-shadow group-hover:bg-shadow group-hover:text-parchment transition-colors">
                <Brain className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-shadow">Business Brain</p>
                <p className="text-sm font-mono font-bold text-shadow mt-0.5">Active</p>
                <p className="text-[11px] text-taupe mt-0.5">Cross-module reasoning engine</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-taupe group-hover:text-shadow group-hover:translate-x-0.5 transition-transform mt-1" />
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
          ? "border-bone bg-surface text-shadow shadow-2xs"
          : "border-bone/50 bg-parchment/20 text-taupe/60"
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
