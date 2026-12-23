"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import Breadcrumbs from "@/components/layout/Breadcrumbs"
import { SectionHeader } from "@/components/ui/section-header"
import { Badge, ProvenancePill } from "@/components/ui/badge"
import { MetricCard } from "@/components/ui/metric-card"
import { MetricGrid } from "@/components/ui/metric-grid"
import { EvidenceDrawer, type EvidenceItem } from "@/components/ui/evidence-drawer"
import { EmptyState } from "@/components/ui/empty-state"
import type { IndustryConfig } from "@/lib/industries"
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  Brain,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock,
  Compass,
  Database,
  Package,
  Receipt,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Truck,
} from "lucide-react"

export type LowStockItem = {
  productId: string
  productName: string
  quantity: number
  reorderLevel: number
}

export type TopProduct = {
  id: string
  name: string
  category: string | null
  revenue: number
  quantity: number
  lowStock: boolean
}

export type SupplierRisk = {
  id: string
  name: string
  reliability: number | null
  leadTime: number | null
  riskScore: number
}

export type EventItem = {
  id: string
  title: string
  description: string | null
  severity: string | null
  occurredAt: string
}

export type Recommendation = {
  id: string
  title: string
  reason: string | null
  evidence: unknown
  impact: unknown
  confidence: number
  createdAt: string
}

export type BrainData = {
  businessName: string
  currencyCode: string
  industryConfig: IndustryConfig
  currentRevenue: number
  previousRevenue: number
  revenueChange: number | null
  currentOrdersCount: number
  previousOrdersCount: number
  averageOrderValue: number
  inventoryValue: number
  inventoryCount: number
  lowStock: LowStockItem[]
  topProducts: TopProduct[]
  supplierRisks: SupplierRisk[]
  suppliersCount: number
  datasetsCount: number
  readyDatasetsCount: number
  connectedSignals: number
  events: EventItem[]
  recommendations: Recommendation[]
}

export type Insight = {
  id: string
  category: "performance" | "risk" | "opportunity" | "context"
  title: string
  summary: string
  detail: string
  icon: typeof TrendingUp
  priority: "high" | "medium" | "low"
  evidence: string[]
  href?: string
  linkText?: string
}

const tabs = [
  { id: "all", label: "All signals" },
  { id: "performance", label: "Performance" },
  { id: "risk", label: "Risks" },
  { id: "opportunity", label: "Opportunities" },
] as const

type TabId = (typeof tabs)[number]["id"]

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

function formatChange(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—"
  const sign = value > 0 ? "↑" : value < 0 ? "↓" : "→"
  return `${sign} ${Math.abs(value).toFixed(1)}%`
}

function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      day: "2-digit",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value))
  } catch {
    return value
  }
}

export default function BusinessBrain({ data }: { data: BrainData }) {
  const [activeTab, setActiveTab] = useState<TabId>("all")
  const [selectedInsightId, setSelectedInsightId] = useState<string | null>(null)

  // Construct operational insights based strictly on existing business signals
  const insights = useMemo<Insight[]>(() => {
    const result: Insight[] = []
    const t = data.industryConfig.terminology

    // 1. REVENUE SIGNALS
    if (data.currentOrdersCount === 0) {
      result.push({
        id: "revenue-no-signal",
        category: "context",
        title: `No ${t.revenueLabel.toLowerCase()} signal detected in trailing period.`,
        summary: `Connect completed ${t.order.plural.toLowerCase()} to establish a baseline performance picture.`,
        detail:
          "Business Brain requires recorded business activity before it can compare period performance, identify movement, or trace operational variance.",
        icon: BarChart3,
        priority: "medium",
        evidence: [`Zero non-cancelled ${t.order.plural.toLowerCase()} recorded in trailing 30 days.`],
        href: "/pos/orders",
        linkText: "Open Orders Ledger",
      })
    } else if (data.revenueChange !== null) {
      const direction = data.revenueChange >= 0 ? "ahead" : "behind"
      const magnitude = Math.abs(data.revenueChange)

      result.push({
        id: "revenue-movement",
        category: "performance",
        title: `${t.revenueLabel} shifted ${data.revenueChange >= 0 ? "+" : "-"}${magnitude.toFixed(1)}% across 30-day window.`,
        summary:
          direction === "ahead"
            ? `Net sales are pacing ahead of the previous 30-day baseline period.`
            : `Net sales are pacing behind the previous 30-day baseline period.`,
        detail:
          `This represents an empirical performance signal rather than a causal diagnosis. Nexora correlates ${t.product.singular.toLowerCase()}, ${t.inventory.singular.toLowerCase()}, and ${t.supplier.singular.toLowerCase()} data in Business Autopsy to trace root causes.`,
        icon: data.revenueChange >= 0 ? TrendingUp : TrendingDown,
        priority: data.revenueChange < 0 ? "high" : "low",
        evidence: [
          `Current 30d ${t.revenueLabel.toLowerCase()}: ${formatCurrency(data.currentRevenue, data.currencyCode)}`,
          `Prior 30d baseline: ${formatCurrency(data.previousRevenue, data.currencyCode)}`,
          `Recorded transactions: ${data.currentOrdersCount.toLocaleString()} completed orders`,
        ],
        href: "/autopsy",
        linkText: "Investigate in Business Autopsy",
      })
    } else {
      result.push({
        id: "revenue-baseline",
        category: "performance",
        title: `${t.revenueLabel} baseline active with current period data.`,
        summary: "Nexora has sufficient ledger volume to establish active monitoring.",
        detail:
          "A prior comparable 30-day period is not yet available in the ledger. Nexora avoids computing synthetic deltas until sufficient history accumulates.",
        icon: BarChart3,
        priority: "low",
        evidence: [
          `Current 30d ${t.revenueLabel.toLowerCase()}: ${formatCurrency(data.currentRevenue, data.currencyCode)}`,
          `Transaction volume: ${data.currentOrdersCount.toLocaleString()} completed orders`,
        ],
        href: "/autopsy",
        linkText: "View Autopsy Baseline",
      })
    }

    // 2. INVENTORY SIGNALS
    if (data.lowStock.length > 0) {
      const highestExposure = [...data.lowStock].sort(
        (a, b) => b.reorderLevel - b.quantity - (a.reorderLevel - a.quantity)
      )[0]

      result.push({
        id: "inventory-risk",
        category: "risk",
        title: `${data.lowStock.length} catalog ${data.lowStock.length === 1 ? "SKU is" : "SKUs are"} at or below reorder threshold.`,
        summary: highestExposure
          ? `"${highestExposure.productName}" represents the highest stockout exposure.`
          : `Warehouse stock levels require replenishment review.`,
        detail:
          "Breaching a reorder threshold signals replenishment requirements based on configured safety stock levels. Inspect supplier lead times before ordering.",
        icon: Package,
        priority: "high",
        evidence: data.lowStock.slice(0, 3).map(
          (item) =>
            `${item.productName}: ${item.quantity.toLocaleString()} on hand vs ${item.reorderLevel.toLocaleString()} reorder threshold`
        ),
        href: "/inventory",
        linkText: "Inspect Warehouse Inventory",
      })
    } else if (data.inventoryCount > 0) {
      result.push({
        id: "inventory-stable",
        category: "performance",
        title: `Inventory records are operating above configured thresholds.`,
        summary: `No stockout signals detected across ${data.inventoryCount} catalogued items.`,
        detail:
          "Catalogued items are within normal stock tolerances. Replenishment timing should continue to account for supplier turnaround intervals.",
        icon: Package,
        priority: "low",
        evidence: [
          `${data.inventoryCount.toLocaleString()} catalogued inventory records verified`,
          `Total inventory valuation: ${formatCurrency(data.inventoryValue, data.currencyCode)}`,
        ],
        href: "/inventory",
        linkText: "Review Stock Valuation",
      })
    }

    // 3. SUPPLIER SIGNALS
    if (data.supplierRisks.length > 0) {
      const topRisk = data.supplierRisks[0]

      result.push({
        id: "supplier-risk",
        category: "risk",
        title: `${data.supplierRisks.length} ${t.supplier.singular.toLowerCase()} ${data.supplierRisks.length === 1 ? "exhibits" : "exhibit"} elevated turnaround risk.`,
        summary: topRisk
          ? `"${topRisk.name}" flagged for lead-time extension or reliability variance.`
          : `Vendor delivery turnaround signals require attention.`,
        detail:
          "Vendors are flagged when fulfillment lead times exceed 10 days, recorded reliability drops below 80%, or ledger status indicates delivery delay.",
        icon: Truck,
        priority: "medium",
        evidence: data.supplierRisks.slice(0, 3).map((item) => {
          const lead = item.leadTime === null ? "lead time unrecorded" : `${item.leadTime} days lead time`
          const reliability =
            item.reliability === null
              ? "reliability unrecorded"
              : `${item.reliability.toFixed(0)}% reliability`
          return `${item.name}: ${lead}; ${reliability}`
        }),
        href: "/suppliers",
        linkText: "Review Supplier Ledger",
      })
    }

    // 4. PRODUCT SALES CONCENTRATION
    const topProduct = data.topProducts[0]
    if (topProduct) {
      result.push({
        id: "product-opportunity",
        category: "opportunity",
        title: `"${topProduct.name}" leads current catalog sales concentration.`,
        summary: topProduct.lowStock
          ? "High revenue contribution coincides with stock depletion at or below reorder level."
          : `Top catalog contributor generating ${formatCurrency(topProduct.revenue, data.currencyCode)}.`,
        detail: topProduct.lowStock
          ? `High sales velocity combined with depleted warehouse stock presents an urgent replenishment priority to avoid revenue loss.`
          : `Sales concentration in top SKUs highlights product category demand. Monitor stock availability to preserve transaction velocity.`,
        icon: Target,
        priority: topProduct.lowStock ? "high" : "low",
        evidence: [
          `Realized revenue: ${formatCurrency(topProduct.revenue, data.currencyCode)}`,
          `Units sold: ${topProduct.quantity.toLocaleString()} units in 30 days`,
          topProduct.lowStock
            ? "Stock alert: Currently at or below configured reorder threshold"
            : "Stock status: Normal availability maintained",
        ],
        href: "/products",
        linkText: "Inspect Product Details",
      })
    }

    // 5. STORED RECOMMENDATIONS
    if (data.recommendations.length > 0) {
      const recommendation = data.recommendations[0]

      result.push({
        id: "stored-recommendation",
        category: "opportunity",
        title: recommendation.title,
        summary: recommendation.reason || "Operational recommendation ready for executive review.",
        detail:
          "This recommendation was generated from verified operational findings in Nexora's decision engine. Review the underlying evidence before authorizing actions.",
        icon: Sparkles,
        priority: (recommendation.confidence ?? 0) >= 80 ? "high" : "medium",
        evidence: [
          recommendation.confidence !== null && recommendation.confidence !== undefined && recommendation.confidence > 0
            ? `Confidence rating: ${recommendation.confidence.toFixed(0)}%`
            : "Confidence score: Deterministic rule match",
          recommendation.reason || "Operational rule threshold breached",
        ],
        href: "/changes",
        linkText: "Review Decision Support Card",
      })
    }

    return result
  }, [data])

  const filteredInsights =
    activeTab === "all"
      ? insights
      : insights.filter((insight) => insight.category === activeTab)

  const selectedInsight =
    insights.find((insight) => insight.id === selectedInsightId) ??
    filteredInsights[0] ??
    insights[0]

  const hasBusinessContext = data.connectedSignals > 0

  // Operational domain availability
  const hasOrders = data.currentOrdersCount > 0
  const hasProducts = data.topProducts.length > 0
  const hasInventory = data.inventoryCount > 0
  const hasSuppliers = data.suppliersCount > 0
  const knownSignals =
    (hasOrders ? 1 : 0) +
    (hasProducts ? 1 : 0) +
    (hasInventory ? 1 : 0) +
    (hasSuppliers ? 1 : 0)
  const hasCustomers = data.connectedSignals > knownSignals

  // Centralized EvidenceDrawer items with precise provenance wording
  const evidenceItems: EvidenceItem[] = [
    {
      metric: "Trailing 30d Revenue",
      value: formatCurrency(data.currentRevenue, data.currencyCode),
      period: "Current 30-Day Window",
      source: "orders",
      explanation: `Calculated from ${data.currentOrdersCount} completed sales order records (gross sales less returns).`,
    },
    {
      metric: "Prior 30d Baseline",
      value: formatCurrency(data.previousRevenue, data.currencyCode),
      period: "Prior 30-Day Window",
      source: "orders",
      explanation: `Historical baseline aggregated across ${data.previousOrdersCount} order records.`,
    },
    {
      metric: "Average Ticket (AOV)",
      value: formatCurrency(data.averageOrderValue, data.currencyCode),
      period: "Current 30-Day Window",
      source: "calculated",
      explanation: `Derived calculation: trailing 30d net revenue divided by ${data.currentOrdersCount} completed orders.`,
    },
    {
      metric: "Warehouse Stock Valuation",
      value: formatCurrency(data.inventoryValue, data.currencyCode),
      period: "Active Snapshot",
      source: "inventory",
      explanation: `${data.inventoryCount} catalogued items tracked with ${data.lowStock.length} items at or below reorder threshold.`,
    },
    {
      metric: "Active Supplier Ledger",
      value: `${data.suppliersCount} suppliers`,
      period: "Operational Ledger",
      source: "suppliers",
      explanation: `${data.suppliersCount} active vendor profiles monitored (${data.supplierRisks.length} flagged for turnaround latency or reliability).`,
    },
    {
      metric: "Connected Signal Domains",
      value: `${data.connectedSignals} of 5`,
      period: "Current Verification",
      source: "workspace_graph",
      explanation: "Data availability indicator tracking presence of records across orders, products, inventory, suppliers, and customer ledgers.",
    },
  ]

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-6 text-text-primary">
      {/* 1. TOP BREADCRUMB */}
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Context", href: "/brain" },
          { label: "Business Brain" },
        ]}
      />

      {/* 2. STANDARDIZED SECTION HEADER */}
      <SectionHeader
        eyebrow="BUSINESS CONTEXT LAYER"
        title="Business Brain"
        description={`Operational context, active entity relationships, and signal interpretation for ${data.businessName}.`}
        badge={
          <ProvenancePill
            dot
            variant={hasBusinessContext ? "success" : "neutral"}
            status={hasBusinessContext ? "Operational Ledger" : "Awaiting Data"}
          />
        }
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-full border border-border-default bg-surface px-3.5 py-1.5 shadow-xs text-xs">
              <span className="font-medium text-text-primary">
                {data.industryConfig?.name ?? "General Enterprise"}
              </span>
              <span className="text-text-inverse">|</span>
              <span className="text-text-secondary font-mono">
                {data.currencyCode}
              </span>
            </div>

            <Link
              href="/autopsy"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3.5 py-2 text-xs font-semibold text-text-primary shadow-xs transition-all hover:bg-surface-subtle/60 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Compass className="h-3.5 w-3.5 text-text-secondary" />
              <span>Investigate in Autopsy</span>
              <ArrowRight className="h-3.5 w-3.5 text-text-secondary" />
            </Link>
          </div>
        }
      />

      {/* 3. CONTEXT STATUS HERO (WARM NEUTRAL EDITORIAL SURFACE) */}
      <section className="rounded-2xl border border-border-default bg-surface p-6 sm:p-8 shadow-xs">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-default bg-surface-subtle text-text-primary shadow-2xs">
                <Brain className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                  Nexora&apos;s Operational Read
                </p>
                <p className="text-xs text-text-primary">
                  {hasBusinessContext
                    ? "Connected business signals are being interpreted in unified operational context."
                    : "Connect business ledgers to establish operational signal interpretation."}
                </p>
              </div>
            </div>

            <div className="max-w-3xl">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text-primary">
                {insights[0]?.title ?? "Business context established."}
              </h2>
              <p className="mt-2 text-sm text-text-primary leading-relaxed">
                {insights[0]?.summary ??
                  "Nexora connects isolated operational ledgers into verified business intelligence."}
              </p>
            </div>
          </div>

          {/* Right: Connected Context Gauge */}
          <div className="rounded-xl border border-border-default bg-surface-subtle/30 p-5 lg:w-80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                Connected Context
              </span>
              <span className="font-mono text-xs font-bold text-text-primary">
                {Math.round((data.connectedSignals / 5) * 100)}%
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold tracking-tight text-text-primary">
                {data.connectedSignals}
              </span>
              <span className="text-sm font-medium text-text-secondary">/ 5 core domains</span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
              <div
                className="h-full rounded-full bg-surface-inverse transition-all duration-500"
                style={{ width: `${(data.connectedSignals / 5) * 100}%` }}
              />
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
              <span
                className={`rounded px-1.5 py-0.5 font-medium border ${
                  hasOrders
                    ? "bg-surface text-text-primary border-border-default font-mono"
                    : "bg-transparent text-text-secondary/60 border-border-default/40"
                }`}
              >
                Orders
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-medium border ${
                  hasProducts
                    ? "bg-surface text-text-primary border-border-default font-mono"
                    : "bg-transparent text-text-secondary/60 border-border-default/40"
                }`}
              >
                Products
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-medium border ${
                  hasInventory
                    ? "bg-surface text-text-primary border-border-default font-mono"
                    : "bg-transparent text-text-secondary/60 border-border-default/40"
                }`}
              >
                Inventory
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-medium border ${
                  hasSuppliers
                    ? "bg-surface text-text-primary border-border-default font-mono"
                    : "bg-transparent text-text-secondary/60 border-border-default/40"
                }`}
              >
                Suppliers
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-medium border ${
                  hasCustomers
                    ? "bg-surface text-text-primary border-border-default font-mono"
                    : "bg-transparent text-text-secondary/60 border-border-default/40"
                }`}
              >
                Customers
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. OPERATIONAL HEALTH METRICS (MetricGrid) */}
      <MetricGrid columns={4}>
        <MetricCard
          label="Trailing 30d Revenue"
          value={formatCurrency(data.currentRevenue, data.currencyCode)}
          changePercent={data.revenueChange}
          period="Current 30d Window"
          detail={
            data.revenueChange === null
              ? "Initial baseline period"
              : `${formatChange(data.revenueChange)} vs prior 30d`
          }
          icon={Activity}
        />

        <MetricCard
          label="Average Ticket (AOV)"
          value={formatCurrency(data.averageOrderValue, data.currencyCode)}
          period="Current 30d Window"
          detail={`${data.currentOrdersCount.toLocaleString()} completed orders`}
          icon={Receipt}
        />

        <MetricCard
          label="Warehouse Stock Valuation"
          value={formatCurrency(data.inventoryValue, data.currencyCode)}
          period="Active Snapshot"
          detail={
            data.lowStock.length > 0
              ? `${data.lowStock.length} items below reorder threshold`
              : `${data.inventoryCount} items within safety limits`
          }
          icon={Boxes}
        />

        <MetricCard
          label="Connected Operational Domains"
          value={`${data.connectedSignals} of 5`}
          period="Active Ledger"
          detail={`${data.suppliersCount} suppliers · ${data.inventoryCount} SKUs`}
          icon={Database}
        />
      </MetricGrid>

      {/* 5. SIGNALS & EVIDENCE WORKSPACE (MASTER-DETAIL) */}
      <section className="rounded-2xl border border-border-default bg-surface p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border-default pb-4">
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-text-primary">
              Signals Worth Understanding
            </h3>
            <p className="text-xs text-text-secondary mt-0.5">
              Empirical observations surfaced from connected business records.
            </p>
          </div>

          {/* Domain Filter Tabs (Segmented Control) */}
          <div
            role="group"
            aria-label="Filter signals by category"
            className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border-default bg-surface-subtle/60 p-1"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                  activeTab === tab.id
                    ? "bg-surface-inverse text-text-inverse shadow-xs"
                    : "text-text-primary hover:text-text-primary hover:bg-surface-subtle"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Master-Detail Split Grid */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          {/* Left: Signal List */}
          <div className="divide-y divide-border-default rounded-xl border border-border-default bg-canvas/30 overflow-hidden">
            {filteredInsights.length > 0 ? (
              filteredInsights.map((insight) => {
                const Icon = insight.icon
                const selected = selectedInsight?.id === insight.id
                const badgeVariant =
                  insight.priority === "high"
                    ? "danger"
                    : insight.priority === "medium"
                    ? "warning"
                    : "neutral"

                return (
                  <button
                    key={insight.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedInsightId(insight.id)}
                    className={`group flex w-full items-start gap-4 p-4 sm:p-5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                      selected
                        ? "bg-surface shadow-xs border-l-4 border-l-shadow"
                        : "hover:bg-surface-subtle/40"
                    }`}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary shadow-2xs">
                      <Icon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs sm:text-sm font-semibold text-text-primary">
                          {insight.title}
                        </p>
                        <Badge variant={badgeVariant} dot status={insight.priority} />
                      </div>

                      <p className="mt-1 text-xs text-text-primary leading-relaxed">
                        {insight.summary}
                      </p>
                    </div>

                    <ChevronRight
                      className={`mt-1 h-4 w-4 shrink-0 text-text-secondary transition-transform ${
                        selected ? "translate-x-1 text-text-primary" : "group-hover:translate-x-0.5"
                      }`}
                    />
                  </button>
                )
              })
            ) : (
              <div className="p-8">
                <EmptyState
                  title="No signals in this filter."
                  description="As additional transactions and operational records accumulate, Nexora will place relevant observations here."
                />
              </div>
            )}
          </div>

          {/* Right: Explanation & Evidence Detail Panel */}
          <div className="rounded-xl border border-border-default bg-surface p-5 sm:p-6 shadow-xs flex flex-col justify-between">
            {selectedInsight ? (
              <div key={selectedInsight.id} className="workspace-enter space-y-5">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                    Operational Rationale · Why This Matters
                  </span>
                </div>

                <div>
                  <h4 className="text-lg font-semibold text-text-primary">
                    {selectedInsight.title}
                  </h4>
                  <p className="mt-2 text-xs sm:text-sm text-text-primary leading-relaxed">
                    {selectedInsight.detail}
                  </p>
                </div>

                {/* Evidence Checklist Container */}
                <div className="rounded-xl border border-border-default bg-surface-subtle/40 p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                    <ShieldCheck className="h-3.5 w-3.5 text-status-success-text" />
                    <span>Verified Operational Evidence</span>
                  </div>

                  <div className="workspace-evidence-list space-y-2 pt-1">
                    {selectedInsight.evidence.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs text-text-primary">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-success-text" />
                        <span className="leading-relaxed">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Investigation Deep-Link */}
                {selectedInsight.href && (
                  <div className="pt-2">
                    <Link
                      href={selectedInsight.href}
                      className="group inline-flex items-center gap-2 rounded-lg border border-border-default bg-surface-subtle/60 px-4 py-2 text-xs font-semibold text-text-primary transition-all hover:bg-brand-action-hover hover:text-text-inverse hover:border-border-strong shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                    >
                      <span>{selectedInsight.linkText ?? "Investigate the underlying data"}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <EmptyState
                title="No signal selected."
                description="Select an operational signal from the list to inspect the underlying verified evidence."
              />
            )}
          </div>
        </div>
      </section>

      {/* 6. BUSINESS ENTITIES & RELATIONSHIPS (2-COLUMN GRID) */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Entity 1: Product Sales Concentration */}
        <div className="rounded-2xl border border-border-default bg-surface p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-border-default pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-text-secondary" />
                <h3 className="text-sm font-semibold text-text-primary">
                  Catalog Sales Concentration
                </h3>
              </div>
              <span className="text-[11px] font-medium text-text-secondary font-mono">
                Trailing 30 Days
              </span>
            </div>

            {data.topProducts.length > 0 ? (
              <div className="space-y-3">
                {data.topProducts.map((product, idx) => (
                  <div
                    key={product.id}
                    className="flex items-center gap-3 rounded-xl border border-border-default bg-canvas/30 p-3 hover:bg-surface-subtle/30 transition-colors"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-[10px] font-mono font-semibold text-text-primary">
                      {String(idx + 1).padStart(2, "0")}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-text-primary">
                        {product.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-text-secondary">
                        {product.category || "General SKU"} · {product.quantity.toLocaleString()} units sold
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono text-xs font-semibold text-text-primary tabular-nums">
                        {formatCurrency(product.revenue, data.currencyCode)}
                      </p>
                      {product.lowStock && (
                        <div className="mt-0.5">
                          <Badge variant="warning" size="sm" dot status="Low Stock" />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No product sales recorded"
                description="Once order line items are connected to catalog products, Nexora will display revenue concentration."
              />
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-border-default/60 flex items-center justify-between text-xs">
            <span className="text-text-secondary">Top 5 SKU contribution</span>
            <Link
              href="/products"
              className="inline-flex items-center gap-1 font-medium text-text-primary hover:underline underline-offset-2"
            >
              <span>View catalog items</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {/* Entity 2: Supply Chain & Vendor Signals */}
        <div className="rounded-2xl border border-border-default bg-surface p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-border-default pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-text-secondary" />
                <h3 className="text-sm font-semibold text-text-primary">
                  Supplier Turnaround & Signals
                </h3>
              </div>
              <span className="text-[11px] font-medium text-text-secondary font-mono">
                {data.suppliersCount} Active Suppliers
              </span>
            </div>

            {data.supplierRisks.length > 0 ? (
              <div className="space-y-3">
                {data.supplierRisks.map((supplier) => (
                  <Link
                    key={supplier.id}
                    href="/suppliers"
                    className="group flex items-center gap-3 rounded-xl border border-border-default bg-canvas/30 p-3 hover:bg-surface-subtle/40 transition-all"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary">
                      <Truck className="h-3.5 w-3.5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-text-primary group-hover:text-text-primary">
                        {supplier.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-text-secondary">
                        {supplier.leadTime === null
                          ? "Lead time unrecorded"
                          : `${supplier.leadTime} days lead time`}
                        {supplier.reliability !== null
                          ? ` · ${supplier.reliability.toFixed(0)}% reliability`
                          : ""}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      <Badge
                        variant={supplier.riskScore >= 2 ? "danger" : "warning"}
                        dot
                        status={supplier.riskScore >= 2 ? "High Risk" : "Elevated"}
                      />
                      <ArrowRight className="h-3.5 w-3.5 text-text-secondary transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-border-default bg-surface-subtle/20 p-5 text-center">
                <ShieldCheck className="mx-auto h-6 w-6 text-status-success-text mb-2" />
                <p className="text-xs font-semibold text-text-primary">
                  {data.suppliersCount > 0
                    ? "Normal Fulfillment Tolerances"
                    : "No Suppliers Connected"}
                </p>
                <p className="mt-1 text-xs text-text-primary max-w-sm mx-auto leading-relaxed">
                  {data.suppliersCount > 0
                    ? "Active supplier turnaround intervals remain within normal 10-day operational safety thresholds."
                    : "Connect suppliers to integrate vendor lead-time monitoring into Business Brain."}
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-border-default/60 flex items-center justify-between text-xs">
            <span className="text-text-secondary">Vendor ledger</span>
            <Link
              href="/suppliers"
              className="inline-flex items-center gap-1 font-medium text-text-primary hover:underline underline-offset-2"
            >
              <span>Manage suppliers</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </section>

      {/* 7. DECISIONS & EVENTS CONTEXT (2-COLUMN GRID) */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Events Ledger */}
        <div className="rounded-2xl border border-border-default bg-surface p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-border-default pb-3 mb-4">
              <div className="flex items-center gap-2">
                <CircleAlert className="h-4 w-4 text-text-secondary" />
                <h3 className="text-sm font-semibold text-text-primary">
                  Recent Business Events
                </h3>
              </div>
              <span className="text-[11px] font-medium text-text-secondary font-mono">
                {data.events.length} Recorded
              </span>
            </div>

            {data.events.length > 0 ? (
              <div className="space-y-3">
                {data.events.map((event) => (
                  <div
                    key={event.id}
                    className="flex gap-3 rounded-xl border border-border-default bg-canvas/30 p-3"
                  >
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary">
                      <Clock className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-semibold text-text-primary">
                          {event.title}
                        </p>
                        {event.severity && (
                          <Badge variant="neutral" size="sm" status={event.severity} />
                        )}
                      </div>
                      {event.description && (
                        <p className="mt-1 text-xs text-text-primary leading-relaxed">
                          {event.description}
                        </p>
                      )}
                      <p className="mt-1 text-[10px] text-text-secondary font-mono">
                        {formatDate(event.occurredAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No business events recorded"
                description="Meaningful operational milestones and ledger events will appear here as they are registered."
              />
            )}
          </div>
        </div>

        {/* Decisions Waiting for Review (Recommendations) */}
        <div className="rounded-2xl border border-border-default bg-surface p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-border-default pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-text-secondary" />
                <h3 className="text-sm font-semibold text-text-primary">
                  Decisions Waiting for Review
                </h3>
              </div>
              <span className="text-[11px] font-medium text-text-secondary font-mono">
                {data.recommendations.length} Pending
              </span>
            </div>

            {data.recommendations.length > 0 ? (
              <div className="space-y-3">
                {data.recommendations.map((recommendation) => (
                  <Link
                    key={recommendation.id}
                    href="/recommendations"
                    className="group block rounded-xl border border-border-default bg-canvas/30 p-4 transition-all hover:bg-surface-subtle/40 hover:border-border-strong shadow-xs"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-default bg-surface-inverse text-text-inverse shadow-2xs">
                        <Sparkles className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-text-primary">
                            {recommendation.title}
                          </p>
                          {recommendation.confidence !== null && recommendation.confidence !== undefined && recommendation.confidence > 0 && (
                            <Badge
                              variant={(recommendation.confidence ?? 0) >= 80 ? "success" : "neutral"}
                              size="sm"
                              status={`${recommendation.confidence.toFixed(0)}% confidence`}
                            />
                          )}
                        </div>
                        <p className="mt-1 text-xs text-text-primary leading-relaxed">
                          {recommendation.reason || "Operational review ready."}
                        </p>
                      </div>
                      <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-text-secondary transition-transform group-hover:translate-x-1" />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No recommendations waiting"
                description="Nexora generates decision support cards only when sufficient deterministic evidence supports an operational action."
              />
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-border-default/60 flex items-center justify-between text-xs">
            <span className="text-text-secondary">Decision support engine</span>
            <Link
              href="/recommendations"
              className="inline-flex items-center gap-1 font-medium text-text-primary hover:underline underline-offset-2"
            >
              <span>Review all decisions</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </section>

      {/* 8. EXECUTIVE EVIDENCE & PROVENANCE DRAWER */}
      <div>
        <EvidenceDrawer
          title="Verified Operational Evidence & Provenance"
          items={evidenceItems}
        />
      </div>

      {/* 9. CONTEXTUAL NAVIGATION (QUICK ACTION GRID) */}
      <section className="space-y-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          Contextual Investigation Modules
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Link
            href="/autopsy"
            className="group flex items-center justify-between rounded-xl border border-border-default bg-surface p-4 transition-all hover:bg-surface-subtle/50 hover:border-border-strong hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary group-hover:bg-brand-action-hover group-hover:text-text-inverse transition-colors shadow-2xs">
                <Compass className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-text-primary">Business Autopsy</p>
                <p className="text-[11px] text-text-secondary">Root-cause investigation</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-text-secondary group-hover:text-text-primary group-hover:translate-x-0.5 transition-transform" />
          </Link>

          <Link
            href="/inventory"
            className="group flex items-center justify-between rounded-xl border border-border-default bg-surface p-4 transition-all hover:bg-surface-subtle/50 hover:border-border-strong hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary group-hover:bg-brand-action-hover group-hover:text-text-inverse transition-colors shadow-2xs">
                <Boxes className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-text-primary">Warehouse Inventory</p>
                <p className="text-[11px] text-text-secondary">Reorders & stockouts</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-text-secondary group-hover:text-text-primary group-hover:translate-x-0.5 transition-transform" />
          </Link>

          <Link
            href="/suppliers"
            className="group flex items-center justify-between rounded-xl border border-border-default bg-surface p-4 transition-all hover:bg-surface-subtle/50 hover:border-border-strong hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary group-hover:bg-brand-action-hover group-hover:text-text-inverse transition-colors shadow-2xs">
                <Truck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-text-primary">Supplier Ledger</p>
                <p className="text-[11px] text-text-secondary">Lead times & orders</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-text-secondary group-hover:text-text-primary group-hover:translate-x-0.5 transition-transform" />
          </Link>

          <Link
            href="/pos/orders"
            className="group flex items-center justify-between rounded-xl border border-border-default bg-surface p-4 transition-all hover:bg-surface-subtle/50 hover:border-border-strong hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary group-hover:bg-brand-action-hover group-hover:text-text-inverse transition-colors shadow-2xs">
                <Receipt className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-text-primary">POS Transactions</p>
                <p className="text-[11px] text-text-secondary">Granular receipts</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-text-secondary group-hover:text-text-primary group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </section>

      {/* 10. ARCHITECTURAL PRINCIPLE BANNER */}
      <section className="rounded-2xl border border-border-default bg-surface-subtle/30 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-default bg-surface-subtle text-text-primary">
              <AlertTriangle className="h-4 w-4 text-text-secondary" />
            </div>
            <div>
              <p className="text-xs font-semibold text-text-primary">
                Nexora strictly separates empirical evidence from operational interpretation.
              </p>
              <p className="mt-1 max-w-3xl text-xs text-text-primary leading-relaxed">
                A signal is an empirical observation, not a speculative cause. Business Brain presents verified business context so executives can validate findings before committing operational decisions.
              </p>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="group inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-text-primary hover:underline underline-offset-2"
          >
            <span>Return to Executive Dashboard</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </section>
    </div>
  )
}
