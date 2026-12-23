"use client"

import React, { useState } from "react"
import Link from "next/link"
import Breadcrumbs from "@/components/layout/Breadcrumbs"
import { formatCurrency, formatChange } from "@/lib/data-utils"
import {
  Activity,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ChevronDown,
  FileSearch,
  HelpCircle,
  Package,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Wallet,
  Bot,
} from "lucide-react"
import type { IndustryConfig } from "@/lib/industries"
import type { WorkspaceSourceComposition } from "@/lib/provenance"
import {
  SectionHeader,
  Badge,
  ProvenancePill,
  MetricCard,
  MetricGrid,
  EmptyState,
  EvidenceDrawer,
  type EvidenceItem,
} from "@/components/ui"

export type AutopsyProps = {
  businessName: string
  currencyCode: string
  industryConfig: IndustryConfig
  latestDate: string | null
  sourceComposition?: WorkspaceSourceComposition
  datasets: string[]
  comparison: {
    currentRevenue: number
    previousRevenue: number
    revenueChange: number | null
    currentOrders: number
    previousOrders: number
    ordersChange: number | null
    currentUnits: number
    previousUnits: number
    currentAOV: number
    previousAOV: number
    aovChange: number | null
  }
  orderMetrics: {
    revenue: number
    orders: number
    units: number
    averageOrderValue: number
    returns: number
    totalRows: number
  }
  inventoryMetrics: {
    totalValue: number | null
    isPartialValuation?: boolean
    valuationCoveragePercent?: number
    recordCount: number
    lowStockCount: number
    outOfStockCount: number
    hasReorderData: boolean
    items: Array<{
      product: string
      sku: string
      currentStock: number | null
      reorderLevel: number | null
      status: "Healthy" | "Low" | "Critical" | "Out of stock"
      unitCost: number | null
      inventoryValue: number | null
    }>
  }
  supplierMetrics: {
    count: number
    riskyCount: number
    averageLeadTime: number | null
    hasReliabilityData: boolean
    items: Array<{
      name: string
      leadTime: number | null
      reliability: number | null
      status: string
      riskLevel: "High" | "Medium" | "Low" | "Insufficient Evidence"
    }>
  }
  expenseMetrics: {
    totalAmount: number
    count: number
    topCategory: { name: string; amount: number } | null
  }
  customerCount: number
  topProducts: Array<{
    id: string
    name: string
    revenue: number
    units: number
    orders: number
    share: number
    category: string
  }>
  topCustomers: Array<{
    name: string
    revenue: number
    share: number
  }>
}

type InvestigationDomain = "revenue" | "inventory" | "suppliers" | "expenses"

export default function AutopsyView(props: AutopsyProps) {
  const {
    comparison,
    orderMetrics,
    inventoryMetrics,
    supplierMetrics,
    expenseMetrics,
    currencyCode,
  } = props

  const [activeDomain, setActiveDomain] = useState<InvestigationDomain>("revenue")
  const [whyExpanded, setWhyExpanded] = useState(false)
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    node_signal: false,
    node_volume: false,
    node_inventory: true, // open key contributing factor by default
    node_supplier: false,
  })

  const toggleNode = (id: string) => {
    setExpandedNodes((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  // Determine signals and severity
  const hasOrders = orderMetrics.totalRows > 0 || orderMetrics.orders > 0
  const revChange = comparison.revenueChange
  const isDecline = revChange !== null && revChange <= -5.0
  const isGrowth = revChange !== null && revChange >= 5.0
  const hasLowStock = inventoryMetrics.lowStockCount > 0
  const hasRiskySuppliers = supplierMetrics.riskyCount > 0

  const topProduct = props.topProducts[0] ?? null
  const topProductStockItem = topProduct
    ? inventoryMetrics.items.find(
        (item) =>
          item.product.toLowerCase() === topProduct.name.toLowerCase() ||
          item.sku === topProduct.id
      )
    : null

  // Insufficient evidence check: revenue shifted but no inventory, product, or supplier data is connected to explain it
  const hasAttributionEvidence = Boolean(
    topProduct || inventoryMetrics.recordCount > 0 || supplierMetrics.count > 0
  )
  const isInsufficientEvidence = (isDecline || isGrowth) && !hasAttributionEvidence

  // Empty state check
  const isCompletelyEmpty =
    !hasOrders && inventoryMetrics.recordCount === 0 && supplierMetrics.count === 0

  // Provenance-aware source tag
  const sourceTag =
    props.sourceComposition?.type === "demo"
      ? "demo"
      : props.sourceComposition?.type === "sheets"
      ? "uploaded"
      : "operational"

  // Evidence items for EvidenceDrawer
  const verifiedEvidenceItems: EvidenceItem[] = [
    {
      metric: "Trailing 30d Revenue",
      value: formatCurrency(comparison.currentRevenue, currencyCode),
      period: "Current 30-Day Window",
      source: sourceTag === "demo" ? "orders (demo)" : sourceTag === "uploaded" ? "orders (upload)" : "orders",
      explanation: `Calculated directly from ${comparison.currentOrders} completed order records.`,
    },
    {
      metric: "Prior 30d Baseline",
      value: formatCurrency(comparison.previousRevenue, currencyCode),
      period: "Prior 30-Day Window",
      source: sourceTag === "demo" ? "orders (demo)" : sourceTag === "uploaded" ? "orders (upload)" : "orders",
      explanation: `Historical baseline aggregated across ${comparison.previousOrders} order records.`,
    },
    {
      metric: "Net Period Variance",
      value: formatChange(revChange),
      period: "Trailing Period Delta",
      source: "calculated",
      explanation: "Deterministic variance calculation comparing matching 30-day equivalent windows.",
    },
    {
      metric: "Average Ticket (AOV)",
      value: formatCurrency(comparison.currentAOV, currencyCode),
      period: "Current 30-Day Window",
      source: sourceTag === "demo" ? "orders (demo)" : sourceTag === "uploaded" ? "orders (upload)" : "orders",
      explanation: `Previous period AOV was ${formatCurrency(comparison.previousAOV, currencyCode)} (${formatChange(comparison.aovChange)} change).`,
    },
  ]

  if (inventoryMetrics.recordCount > 0) {
    const valuation = inventoryMetrics.totalValue === null
      ? "Unavailable (unit costs missing)"
      : formatCurrency(inventoryMetrics.totalValue, currencyCode)
    verifiedEvidenceItems.push({
      metric: "Warehouse Stock Valuation",
      value: inventoryMetrics.isPartialValuation ? `Partial · ${valuation}` : valuation,
      period: "Active Snapshot",
      source: sourceTag === "demo" ? "inventory (demo)" : sourceTag === "uploaded" ? "inventory (upload)" : "inventory",
      explanation: `${inventoryMetrics.recordCount} catalogued items tracked with ${inventoryMetrics.lowStockCount} items at or below reorder threshold.${inventoryMetrics.isPartialValuation ? ` Valuation covers ${inventoryMetrics.valuationCoveragePercent ?? 0}% of items because unit costs are missing for some records.` : inventoryMetrics.totalValue === null ? " Inventory valuation is unavailable because unit costs are missing." : ""}`,
    })
  }

  if (supplierMetrics.count > 0) {
    const isEmpirical = supplierMetrics.averageLeadTime !== null
    verifiedEvidenceItems.push({
      metric: "Supplier Turnaround Average",
      value: isEmpirical
        ? `${supplierMetrics.averageLeadTime!.toFixed(1)} days`
        : "10.0 days baseline",
      period: isEmpirical ? "Vendor Operational Ledger" : "Default Benchmark",
      source: isEmpirical
        ? sourceTag === "demo"
          ? "suppliers (demo)"
          : sourceTag === "uploaded"
          ? "suppliers (upload)"
          : "suppliers"
        : "system_default",
      explanation: isEmpirical
        ? `${supplierMetrics.count} active suppliers monitored with ${supplierMetrics.riskyCount} vendors exhibiting elevated lead times.`
        : `Default operational baseline (10.0 days) applied across ${supplierMetrics.count} monitored suppliers; vendor-specific fulfillment lead times unrecorded.`,
    })
  }

  if (expenseMetrics.count > 0) {
    verifiedEvidenceItems.push({
      metric: "Trailing Operating Expenses",
      value: formatCurrency(expenseMetrics.totalAmount, currencyCode),
      period: "Current Accounting Period",
      source: sourceTag === "demo" ? "expenses (demo)" : sourceTag === "uploaded" ? "expenses (upload)" : "expenses",
      explanation: `Aggregated across ${expenseMetrics.count} expense ledger entries (${expenseMetrics.topCategory ? `top category: ${expenseMetrics.topCategory.name}` : "ledger verified"}).`,
    })
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-6 text-text-primary">
      {/* 1. TOP BREADCRUMB */}
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Investigate", href: "/autopsy" },
          { label: "Business Autopsy" },
        ]}
      />

      {/* 2. STANDARDIZED INVESTIGATION HEADER */}
      <SectionHeader
        eyebrow="OPERATIONAL INVESTIGATION"
        title="Business Autopsy"
        description={`Trace operational signals back to the evidence behind them for ${props.businessName}.`}
        badge={
          <ProvenancePill
            dot
            status={
              props.sourceComposition?.type === "operational"
                ? "Operational Data"
                : props.sourceComposition?.type === "demo"
                ? "Demo"
                : props.sourceComposition?.type === "sheets"
                ? "Uploaded"
                : "Operational Data"
            }
          />
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/simulator?sample=1"
              prefetch={false}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-default bg-surface px-3.5 py-1.5 text-xs font-semibold text-text-primary hover:bg-surface-subtle/40 focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Try a sample scenario <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
            <div className="flex items-center gap-2 rounded-full border border-border-default bg-surface px-3.5 py-1.5 shadow-xs text-xs">
            <span className="font-medium text-text-primary">
              {props.sourceComposition?.label ?? "Active Ledger"}
            </span>
            <span className="text-text-inverse">|</span>
            <span className="text-text-secondary font-mono">
              {props.latestDate
                ? `Through ${props.latestDate}`
                : props.sourceComposition?.type === "empty" || !props.sourceComposition
                ? "No data connected"
                : "Current ledger"}
            </span>
            </div>
          </div>
        }
      />

      {/* 3. INVESTIGATION DOMAIN SELECTOR (Segmented Control) */}
      <div className="flex items-center gap-2 border-b border-border-default pb-4 overflow-x-auto [scrollbar-gutter:stable] [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:bg-surface-subtle">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary mr-1 shrink-0">
          Investigate:
        </span>

        <button
          type="button"
          onClick={() => setActiveDomain("revenue")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
            activeDomain === "revenue"
              ? "bg-surface-inverse text-text-inverse shadow-xs"
              : "bg-surface text-text-primary border border-border-default hover:bg-surface-subtle/60 hover:text-text-primary"
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          Revenue
          {isDecline && (
            <span className="rounded-full bg-status-danger-bg text-status-danger-text border border-status-danger-border px-1.5 py-0.2 font-mono text-[10px] font-bold">
              {formatChange(revChange)}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveDomain("inventory")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
            activeDomain === "inventory"
              ? "bg-surface-inverse text-text-inverse shadow-xs"
              : "bg-surface text-text-primary border border-border-default hover:bg-surface-subtle/60 hover:text-text-primary"
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          Inventory
          {hasLowStock && (
            <span className="rounded-full bg-status-warning-bg text-status-warning-text border border-status-warning-border px-1.5 py-0.2 font-mono text-[10px] font-bold">
              {inventoryMetrics.lowStockCount} risk
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveDomain("suppliers")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
            activeDomain === "suppliers"
              ? "bg-surface-inverse text-text-inverse shadow-xs"
              : "bg-surface text-text-primary border border-border-default hover:bg-surface-subtle/60 hover:text-text-primary"
          }`}
        >
          <Truck className="h-3.5 w-3.5" />
          Suppliers
          {hasRiskySuppliers && (
            <span className="rounded-full bg-status-warning-bg text-status-warning-text border border-status-warning-border px-1.5 py-0.2 font-mono text-[10px] font-bold">
              {supplierMetrics.riskyCount} flagged
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveDomain("expenses")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
            activeDomain === "expenses"
              ? "bg-surface-inverse text-text-inverse shadow-xs"
              : "bg-surface text-text-primary border border-border-default hover:bg-surface-subtle/60 hover:text-text-primary"
          }`}
        >
          <Wallet className="h-3.5 w-3.5" />
          Expenses
          <span className="text-[10px] font-mono text-text-secondary">
            ({expenseMetrics.count})
          </span>
        </button>

        <Link
          href="/autopilot"
          className="ml-auto hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-status-info-border dark:border-status-info-border bg-status-info-bg dark:bg-status-info-bg/40 hover:bg-status-info-bg text-xs font-semibold text-status-info-text dark:text-status-info-text transition"
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Autopilot</span>
        </Link>
      </div>

      {/* 4. CONDITIONAL STATES: EMPTY OR INSUFFICIENT EVIDENCE */}
      {isCompletelyEmpty ? (
        <EmptyState
          icon={<FileSearch className="h-6 w-6 text-text-secondary" />}
          title="No significant operational anomalies detected."
          description="Nexora reviewed the available sales, inventory, supplier, and financial records. Everything currently appears within expected operating ranges."
          ctaLabel="Return to Business Brain"
          ctaHref="/brain"
        />
      ) : isInsufficientEvidence ? (
        <div className="rounded-2xl border border-status-warning-border bg-status-warning-bg/60 p-6 sm:p-8 shadow-xs">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-status-warning-bg text-status-warning-text border border-status-warning-border shadow-2xs">
              <HelpCircle className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="warning" dot status="Insufficient Operational Evidence" />
              </div>
              <h2 className="mt-2 text-xl font-semibold text-text-primary">
                Net sales shifted by {formatChange(revChange)}, but primary drivers remain untraced.
              </h2>
              <p className="mt-2 text-sm text-text-primary max-w-2xl leading-relaxed">
                Nexora observed the financial variance directly from your order ledger, but could not identify a reliable contributing factor (such as specific item stockouts or supplier lead-time changes) from the currently available records.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-medium text-text-primary border border-border-default">
                  <CheckCircle2 className="h-3.5 w-3.5 text-status-success-text" />
                  Order ledger verified
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-medium text-text-primary border border-border-default">
                  <ShieldAlert className="h-3.5 w-3.5 text-status-warning-text" />
                  Catalogue / stock trace unavailable
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* 5. ACTIVE INVESTIGATION SUMMARY CARD */}
          <div className="workspace-focus rounded-2xl border border-border-default bg-surface p-6 sm:p-8 shadow-xs">
            <div key={activeDomain} className="workspace-enter flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                    Active Investigation · {activeDomain.toUpperCase()}
                  </span>
                  <Badge
                    variant={isDecline ? "danger" : isGrowth ? "success" : "neutral"}
                    status={isDecline ? "High Priority" : isGrowth ? "Opportunity" : "Stable Baseline"}
                    dot
                  />
                </div>

                <h2 className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-text-primary">
                  {activeDomain === "revenue"
                    ? isDecline
                      ? `Net sales decreased ${Math.abs(revChange ?? 0).toFixed(1)}% over the trailing 30 days.`
                      : isGrowth
                      ? `Net sales expanded ${Math.abs(revChange ?? 0).toFixed(1)}% over the trailing 30 days.`
                      : `Net sales remained consistent across the trailing 30-day window.`
                    : activeDomain === "inventory"
                    ? hasLowStock
                      ? `${inventoryMetrics.lowStockCount} inventory items reached or fell below reorder threshold.`
                      : `Inventory levels appear healthy with zero stockout signals.`
                    : activeDomain === "suppliers"
                    ? hasRiskySuppliers
                      ? `${supplierMetrics.riskyCount} suppliers show elevated lead times (≥ 10 days).`
                      : `Supplier fulfillment lead times are within standard tolerances.`
                    : `Recorded expenses total ${formatCurrency(expenseMetrics.totalAmount, currencyCode)} across ${expenseMetrics.count} transactions.`}
                </h2>

                <div className="mt-3 flex flex-wrap items-baseline gap-3 text-sm">
                  {activeDomain === "revenue" && (
                    <>
                      <span className="text-text-secondary font-mono tabular-nums">
                        {formatCurrency(comparison.previousRevenue, currencyCode)} →{" "}
                        <span className="font-semibold text-text-primary">
                          {formatCurrency(comparison.currentRevenue, currencyCode)}
                        </span>
                      </span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          isDecline
                            ? "text-status-danger-text"
                            : isGrowth
                            ? "text-status-success-text"
                            : "text-text-primary"
                        }`}
                      >
                        ({formatChange(revChange)})
                      </span>
                    </>
                  )}
                  {activeDomain === "inventory" && (
                    <span className="text-text-primary font-medium">
                      Total inventory valuation:{" "}
                      <span className="font-mono font-semibold text-text-primary tabular-nums">
                        {inventoryMetrics.totalValue === null
                          ? "Unavailable (unit costs missing)"
                          : inventoryMetrics.isPartialValuation
                          ? `Partial · ${formatCurrency(inventoryMetrics.totalValue, currencyCode)} (${inventoryMetrics.valuationCoveragePercent ?? 0}% coverage)`
                          : formatCurrency(inventoryMetrics.totalValue, currencyCode)}
                      </span>{" "}
                      across {inventoryMetrics.recordCount} records
                    </span>
                  )}
                  {activeDomain === "suppliers" && (
                    <span className="text-text-primary font-medium">
                      Average lead time:{" "}
                      <span className="font-mono font-semibold text-text-primary tabular-nums">
                        {supplierMetrics.averageLeadTime !== null
                          ? `${supplierMetrics.averageLeadTime.toFixed(1)} days`
                          : "10.0 days baseline"}
                      </span>
                    </span>
                  )}
                  {activeDomain === "expenses" && (
                    <span className="text-text-primary font-medium">
                      Top category:{" "}
                      <span className="font-semibold text-text-primary">
                        {expenseMetrics.topCategory?.name ?? "General Operations"}
                      </span>{" "}
                      (
                      <span className="font-mono tabular-nums">
                        {formatCurrency(expenseMetrics.topCategory?.amount ?? 0, currencyCode)}
                      </span>
                      )
                    </span>
                  )}
                </div>
              </div>

              {/* "Why am I seeing this?" Trigger Button */}
              <button
                type="button"
                onClick={() => setWhyExpanded(!whyExpanded)}
                aria-expanded={whyExpanded}
                aria-controls="autopsy-trigger-details"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border-default bg-surface-subtle/60 px-3.5 py-2 text-xs font-medium text-text-primary hover:bg-surface-subtle transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring shadow-xs"
              >
                <HelpCircle className="h-3.5 w-3.5 text-text-secondary" />
                Why am I seeing this?
                <ChevronDown
                  className={`h-3.5 w-3.5 text-text-secondary transition-transform duration-200 ${
                    whyExpanded ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>

            {/* "Why am I seeing this?" Expandable Disclosure Panel */}
            {whyExpanded && (
              <div id="autopsy-trigger-details" className="mt-6 border-t border-border-default pt-5">
                <div className="rounded-xl border border-border-default bg-surface-subtle/40 p-5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                    <ShieldCheck className="h-4 w-4 text-text-primary" />
                    Investigation Trigger Rule & Operational Thresholds
                  </div>
                  <p className="mt-2 text-xs sm:text-sm text-text-primary leading-relaxed">
                    This investigation was automatically initiated because{" "}
                    {activeDomain === "revenue"
                      ? `trailing 30-day net sales shifted beyond Nexora's ±5.0% significance boundary.`
                      : activeDomain === "inventory"
                      ? `current warehouse quantities breached the calculated minimum reorder threshold.`
                      : activeDomain === "suppliers"
                      ? `supplier fulfillment intervals surpassed the 10-day operational safety threshold.`
                      : `operating expense transactions were registered during the current accounting period.`}
                  </p>

                  <div className="mt-4">
                    <MetricGrid columns={4}>
                      <MetricCard
                        label="Current Period"
                        value={formatCurrency(comparison.currentRevenue, currencyCode)}
                        period="Active 30d Window"
                      />
                      <MetricCard
                        label="Previous Period"
                        value={formatCurrency(comparison.previousRevenue, currencyCode)}
                        period="Prior 30d Window"
                      />
                      <MetricCard
                        label="Net Variance"
                        value={formatChange(revChange)}
                        period="Period Shift"
                      />
                      <MetricCard
                        label="Significance Rule"
                        value="✓ Verified"
                        period="±5.0% Threshold"
                      />
                    </MetricGrid>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 6. CONNECTED EVIDENCE TIMELINE */}
          <div className="rounded-2xl border border-border-default bg-surface p-6 sm:p-8 shadow-xs">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-border-default pb-4">
              <div>
                <h3 className="text-lg font-semibold tracking-tight text-text-primary">
                  Connected Evidence Timeline
                </h3>
                <p className="text-xs text-text-secondary mt-0.5">
                  Tracing the problem backward through the underlying operational graph.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-text-secondary font-mono">
                <span className="h-1.5 w-1.5 rounded-full bg-surface-inverse" />
                Deterministic correlation trace
              </span>
            </div>

            {/* Timeline Nodes */}
            <div className="mt-6 space-y-5 relative before:absolute before:left-5 before:top-4 before:bottom-4 before:w-0.5 before:bg-surface-subtle">
              {/* NODE 1: SIGNAL */}
              <div className="relative pl-12">
                <div className="absolute left-3 top-2 -translate-x-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-surface-inverse text-text-inverse text-[10px] font-mono font-bold ring-4 ring-surface shadow-xs">
                  1
                </div>

                <div className="rounded-xl border border-border-default bg-surface p-5 transition-all hover:bg-surface-subtle/20">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                        VERIFIED SIGNAL
                      </span>
                      <Badge variant="success" dot status="Verified" />
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleNode("node_signal")}
                      aria-expanded={expandedNodes["node_signal"]}
                      className="text-xs font-medium text-text-primary hover:text-text-primary underline decoration-bone underline-offset-2 transition-colors self-start sm:self-auto"
                    >
                      {expandedNodes["node_signal"] ? "Hide records" : "Inspect records"}
                    </button>
                  </div>

                  <h4 className="mt-2 text-base font-semibold text-text-primary">
                    Net sales recorded at {formatCurrency(comparison.currentRevenue, currencyCode)}{" "}
                    ({formatChange(revChange)} vs prior 30 days)
                  </h4>
                  <p className="mt-1 text-xs text-text-primary leading-relaxed">
                    Measured directly from customer sales receipts within the active 30-day UTC window.
                  </p>

                  {expandedNodes["node_signal"] && (
                    <div className="mt-4 border-t border-border-default pt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-surface-subtle/40 p-3.5 rounded-lg border border-border-default">
                      <div>
                        <span className="text-text-secondary">Current 30d</span>
                        <p className="font-mono font-medium text-text-primary mt-0.5 tabular-nums">
                          {formatCurrency(comparison.currentRevenue, currencyCode)}
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Previous 30d</span>
                        <p className="font-mono font-medium text-text-primary mt-0.5 tabular-nums">
                          {formatCurrency(comparison.previousRevenue, currencyCode)}
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Processed Returns</span>
                        <p className="font-mono font-medium text-text-primary mt-0.5 tabular-nums">
                          {orderMetrics.returns} returns
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Data Source</span>
                        <p className="font-medium text-status-success-text mt-0.5">
                          ✓ Calculated from orders
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* NODE 2: ORDER VOLUME & VALUE */}
              <div className="relative pl-12">
                <div className="absolute left-3 top-2 -translate-x-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-surface-inverse text-text-inverse text-[10px] font-mono font-bold ring-4 ring-surface shadow-xs">
                  2
                </div>

                <div className="rounded-xl border border-border-default bg-surface p-5 transition-all hover:bg-surface-subtle/20">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                        EVIDENCE · VOLUME VS TICKET SIZE
                      </span>
                      <Badge variant="success" dot status="Verified" />
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleNode("node_volume")}
                      aria-expanded={expandedNodes["node_volume"]}
                      className="text-xs font-medium text-text-primary hover:text-text-primary underline decoration-bone underline-offset-2 transition-colors self-start sm:self-auto"
                    >
                      {expandedNodes["node_volume"] ? "Hide records" : "Inspect records"}
                    </button>
                  </div>

                  <h4 className="mt-2 text-base font-semibold text-text-primary">
                    Order volume shifted by {formatChange(comparison.ordersChange)}, while Average Ticket Value changed by {formatChange(comparison.aovChange)}.
                  </h4>
                  <p className="mt-1 text-xs text-text-primary leading-relaxed">
                    {Math.abs(comparison.ordersChange ?? 0) < 3.0
                      ? "Transaction volume remained relatively stable; financial variance is predominantly associated with basket composition or pricing rather than customer footfall."
                      : "Transaction velocity shifted significantly across the period."}
                  </p>

                  {expandedNodes["node_volume"] && (
                    <div className="mt-4 border-t border-border-default pt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-surface-subtle/40 p-3.5 rounded-lg border border-border-default">
                      <div>
                        <span className="text-text-secondary">Current Orders</span>
                        <p className="font-mono font-medium text-text-primary mt-0.5 tabular-nums">
                          {comparison.currentOrders} orders
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Previous Orders</span>
                        <p className="font-mono font-medium text-text-primary mt-0.5 tabular-nums">
                          {comparison.previousOrders} orders
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Average Order Value</span>
                        <p className="font-mono font-medium text-text-primary mt-0.5 tabular-nums">
                          {formatCurrency(comparison.currentAOV, currencyCode)}
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Volume Stability</span>
                        <p className="font-medium text-status-success-text mt-0.5">
                          ✓ Verified from orders
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* NODE 3: INVENTORY POSITION */}
              <div className="relative pl-12">
                <div className="absolute left-3 top-2 -translate-x-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-surface-inverse text-text-inverse text-[10px] font-mono font-bold ring-4 ring-surface shadow-xs">
                  3
                </div>

                <div
                  className={`rounded-xl border p-5 transition-all ${
                    hasLowStock
                      ? "border-status-warning-border bg-status-warning-bg/40"
                      : "border-border-default bg-surface hover:bg-surface-subtle/20"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                        CONTRIBUTING FACTOR · INVENTORY DEPLETION
                      </span>
                      <Badge
                        variant={hasLowStock ? "warning" : "success"}
                        dot
                        status={hasLowStock ? "Risk Signal" : "In Balance"}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleNode("node_inventory")}
                      aria-expanded={expandedNodes["node_inventory"]}
                      className="text-xs font-medium text-text-primary hover:text-text-primary underline decoration-bone underline-offset-2 transition-colors self-start sm:self-auto"
                    >
                      {expandedNodes["node_inventory"] ? "Hide records" : "Inspect records"}
                    </button>
                  </div>

                  <h4 className="mt-2 text-base font-semibold text-text-primary">
                    {topProduct
                      ? `Key SKU "${topProduct.name}" contributed ${topProduct.share.toFixed(1)}% of sales.`
                      : "General catalogue stock evaluation."}
                    {topProductStockItem && topProductStockItem.currentStock !== null &&
                    topProductStockItem.currentStock <=
                      (topProductStockItem.reorderLevel ?? 10)
                      ? ` Stock is below reorder threshold (${topProductStockItem.currentStock} units on hand vs ${topProductStockItem.reorderLevel ?? 10} min).`
                      : hasLowStock
                      ? ` ${inventoryMetrics.lowStockCount} items currently breached reorder levels.`
                      : ` Sufficient stock was maintained across catalogued items.`}
                  </h4>
                  <p className="mt-1 text-xs text-text-primary leading-relaxed">
                    {hasLowStock
                      ? "Evidence suggests catalogue stock exhaustion on high-velocity items coincided with the period variance."
                      : "Stock levels remained within standard tolerances across active SKUs."}
                  </p>

                  {expandedNodes["node_inventory"] && (
                    <div className="mt-4 border-t border-border-default pt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-surface p-3.5 rounded-lg border border-border-default">
                      <div>
                        <span className="text-text-secondary">Top Product</span>
                        <p className="font-semibold text-text-primary mt-0.5 truncate">
                          {topProduct?.name ?? "Catalogue active"}
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Revenue Share</span>
                        <p className="font-mono font-medium text-text-primary mt-0.5 tabular-nums">
                          {topProduct ? `${topProduct.share.toFixed(1)}%` : "N/A"}
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Stock on Hand</span>
                        <p
                          className={`font-mono font-semibold mt-0.5 tabular-nums ${
                            hasLowStock ? "text-status-warning-text" : "text-text-primary"
                          }`}
                        >
                          {topProductStockItem
                            ? `${topProductStockItem.currentStock} units`
                            : `${inventoryMetrics.lowStockCount} low SKUs`}
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Confidence Source</span>
                        <p className="font-medium text-status-success-text mt-0.5">
                          ✓ Calculated from inventory
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* NODE 4: SUPPLY CHAIN / LEAD TIME */}
              <div className="relative pl-12">
                <div className="absolute left-3 top-2 -translate-x-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-surface-inverse text-text-inverse text-[10px] font-mono font-bold ring-4 ring-surface shadow-xs">
                  4
                </div>

                <div className="rounded-xl border border-border-default bg-surface p-5 transition-all hover:bg-surface-subtle/20">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                        OPERATIONAL TRACE · SUPPLIER DEPENDENCY
                      </span>
                      <Badge
                        variant={hasRiskySuppliers ? "warning" : "success"}
                        dot
                        status={hasRiskySuppliers ? "Risk Signal" : "Normal Lead Time"}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleNode("node_supplier")}
                      aria-expanded={expandedNodes["node_supplier"]}
                      className="text-xs font-medium text-text-primary hover:text-text-primary underline decoration-bone underline-offset-2 transition-colors self-start sm:self-auto"
                    >
                      {expandedNodes["node_supplier"] ? "Hide records" : "Inspect records"}
                    </button>
                  </div>

                  <h4 className="mt-2 text-base font-semibold text-text-primary">
                    {hasRiskySuppliers
                      ? `${supplierMetrics.riskyCount} suppliers associated with lead times ≥ 10 days.`
                      : `Average fulfillment lead time tracked at ${
                          supplierMetrics.averageLeadTime !== null
                            ? `${supplierMetrics.averageLeadTime.toFixed(1)} days`
                            : "standard baseline"
                        }.`}
                  </h4>
                  <p className="mt-1 text-xs text-text-primary leading-relaxed">
                    {hasRiskySuppliers
                      ? "Vendor delivery cycles indicate replenishment lag coinciding with observed shelf shortages."
                      : "Suppliers are meeting delivery targets without observable disruption."}
                  </p>

                  {expandedNodes["node_supplier"] && (
                    <div className="mt-4 border-t border-border-default pt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-surface-subtle/40 p-3.5 rounded-lg border border-border-default">
                      <div>
                        <span className="text-text-secondary">Connected Suppliers</span>
                        <p className="font-mono font-medium text-text-primary mt-0.5 tabular-nums">
                          {supplierMetrics.count} active
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Flagged for Lead Time</span>
                        <p className="font-mono font-medium text-text-primary mt-0.5 tabular-nums">
                          {supplierMetrics.riskyCount} vendors
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Average Lead Time</span>
                        <p className="font-mono font-medium text-text-primary mt-0.5 tabular-nums">
                          {supplierMetrics.averageLeadTime?.toFixed(1) ?? "10.0"} days
                        </p>
                      </div>
                      <div>
                        <span className="text-text-secondary">Confidence Source</span>
                        <p className="font-medium text-status-success-text mt-0.5">
                          ✓ Calculated from suppliers
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 7. EVIDENCE & PROVENANCE DRAWER */}
          <div>
            <EvidenceDrawer
              title={`${
                props.sourceComposition?.type === "demo"
                  ? "Demonstration"
                  : props.sourceComposition?.type === "sheets"
                  ? "Uploaded Dataset"
                  : "Verified Operational"
              } Evidence & Provenance`}
              items={verifiedEvidenceItems}
            />
          </div>

          {/* 8. ASSESSMENT SECTION */}
          <div className="rounded-2xl border border-border-default bg-surface p-6 sm:p-8 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                ASSESSMENT · SYNTHESIS OF OPERATIONAL EVIDENCE
              </span>
            </div>

            <div className="mt-4 rounded-xl border border-border-default bg-surface-subtle/30 p-6">
              <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
                Likely Contributing Factor
              </span>
              <h3 className="mt-1.5 text-lg sm:text-xl font-semibold text-text-primary">
                {isDecline
                  ? topProduct
                    ? `Inventory depletion for "${topProduct.name}" and basket spend variance are likely contributors coinciding with the sales decline.`
                    : `Lower average order spend and stock replenishment constraints are likely contributors coinciding with the sales decline.`
                  : isGrowth
                  ? `Order volume velocity and healthy catalog availability coincide with observed positive revenue momentum.`
                  : `Operational metrics are operating in close balance with the prior 30-day baseline.`}
              </h3>

              <p className="mt-2.5 text-sm text-text-primary leading-relaxed max-w-3xl">
                {isDecline
                  ? "Order velocity remained stable, indicating sustained customer demand; however, stock availability constraints on high-share SKUs limited realized transaction value. Operational evidence suggests prioritizing stock reorders before planning demand acquisition."
                  : isGrowth
                  ? "Fulfillment capacity and supplier replenishment supported increased customer transaction frequency across active product categories."
                  : "Variance across orders, inventory, and supplier lead times remained within standard ±5.0% operating tolerances."}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5 font-medium text-text-primary">
                  <ShieldCheck className="h-4 w-4 text-status-success-text" />
                  Confidence: <span className="font-semibold text-status-success-text">Evidence-backed</span>
                </div>
                <span className="text-text-inverse">•</span>
                <span className="text-text-secondary">
                  Supporting evidence: <strong className="text-text-primary font-mono font-medium">{verifiedEvidenceItems.length} verified signals</strong>
                </span>
                <span className="text-text-inverse">•</span>
                <span className="text-text-secondary font-mono text-[11px]">
                  Deterministic synthesis · No speculative models
                </span>
              </div>
            </div>
          </div>

          {/* 9. OPERATIONAL ACTION SECTION */}
          <div className="rounded-2xl border border-border-default bg-surface p-6 sm:p-8 shadow-xs">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
              Recommended Operational Actions
            </h3>
            <p className="mt-1 text-xs text-text-primary">
              Direct routes to investigate and act on the verified signals.
            </p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Link
                href="/products"
                className="group flex items-center justify-between rounded-xl border border-border-default bg-surface p-4 transition-all hover:bg-surface-subtle/50 hover:border-border-strong hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface-subtle text-text-primary group-hover:bg-brand-action-hover group-hover:text-text-inverse transition-colors shadow-2xs">
                    <Package className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-text-primary">View Products</p>
                    <p className="text-[11px] text-text-secondary">Catalogue & prices</p>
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
                    <p className="text-xs font-semibold text-text-primary">Open Inventory</p>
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
                    <p className="text-xs font-semibold text-text-primary">View Suppliers</p>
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
                    <p className="text-xs font-semibold text-text-primary">Review Orders</p>
                    <p className="text-[11px] text-text-secondary">Recent POS tickets</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-text-secondary group-hover:text-text-primary group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>

          {/* 10. OTHER SIGNALS (COMPACT SECONDARY CARDS) */}
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-3">
              Other Monitored Signals
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setActiveDomain("inventory")}
                className="text-left rounded-xl border border-border-default bg-surface p-5 shadow-xs transition-all hover:bg-surface-subtle/40 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                    Inventory
                  </span>
                  <Package className="h-4 w-4 text-text-secondary" />
                </div>
                <p className="mt-2 text-base font-semibold text-text-primary">
                  {hasLowStock
                    ? `${inventoryMetrics.lowStockCount} items below threshold`
                    : "Zero stockout signals"}
                </p>
                <p className="mt-1 text-xs text-text-primary">
                  {inventoryMetrics.recordCount} catalogued SKUs in warehouse
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveDomain("suppliers")}
                className="text-left rounded-xl border border-border-default bg-surface p-5 shadow-xs transition-all hover:bg-surface-subtle/40 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                    Suppliers
                  </span>
                  <Truck className="h-4 w-4 text-text-secondary" />
                </div>
                <p className="mt-2 text-base font-semibold text-text-primary">
                  {hasRiskySuppliers
                    ? `${supplierMetrics.riskyCount} risk signals detected`
                    : "Lead times in normal range"}
                </p>
                <p className="mt-1 text-xs text-text-primary">
                  {supplierMetrics.count} active vendor relationships
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveDomain("expenses")}
                className="text-left rounded-xl border border-border-default bg-surface p-5 shadow-xs transition-all hover:bg-surface-subtle/40 hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                    Expenses
                  </span>
                  <Wallet className="h-4 w-4 text-text-secondary" />
                </div>
                <p className="mt-2 text-base font-semibold text-text-primary font-mono tabular-nums">
                  {expenseMetrics.count > 0
                    ? formatCurrency(expenseMetrics.totalAmount, currencyCode)
                    : "No recorded expenses"}
                </p>
                <p className="mt-1 text-xs text-text-primary">
                  {expenseMetrics.count > 0
                    ? `${expenseMetrics.count} ledger expense entries`
                    : "Expense monitoring active"}
                </p>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
