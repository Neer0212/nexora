"use client"

import { useState } from "react"
import Link from "next/link"
import Breadcrumbs from "@/components/layout/Breadcrumbs"
import { formatCurrency } from "@/lib/data-utils"
import type {
  InventoryMetrics,
  InventoryItem,
  MovementMetrics,
  ReplenishmentMetrics,
  ReplenishmentItem,
} from "@/lib/business-metrics"
import type { WorkspaceSourceComposition } from "@/lib/provenance"
import {
  Package,
  AlertTriangle,
  CheckCircle,
  AlertCircle,
  Search,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Layers,
  Calendar,
  HelpCircle,
  Info,
  X,
} from "lucide-react"

type InventoryData = {
  businessName: string
  currencyCode: string
  latestDate: string | null
  datasets: string[]
  metrics: InventoryMetrics
  movements: MovementMetrics
  replenishment: ReplenishmentMetrics
  sourceComposition?: WorkspaceSourceComposition
}

type TabMode = "stock" | "movements" | "replenishment"
type StockFilter = "all" | "low" | "out" | "healthy" | "unavailable"

function StockStatusBadge({ status }: { status: InventoryItem["status"] }) {
  if (status === "Healthy") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-status-success-bg text-status-success-text border border-status-success-border">
        <CheckCircle size={12} />
        Healthy
      </span>
    )
  }
  if (status === "Low") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-status-warning-bg text-status-warning-text border border-status-warning-border">
        <AlertCircle size={12} />
        Low
      </span>
    )
  }
  if (status === "Critical") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-status-danger-bg text-status-danger-text border border-status-danger-border">
        <AlertCircle size={12} />
        Critical
      </span>
    )
  }
  if (status === "Out of stock") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-status-danger-bg text-status-danger-text border border-status-danger-border">
        <AlertTriangle size={12} />
        Out of stock
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-surface-subtle text-text-secondary border border-border-default">
      <HelpCircle size={12} />
      Unavailable
    </span>
  )
}

function MovementTypeBadge({ type }: { type: string }) {
  const norm = type.toLowerCase()
  if (norm === "purchase") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-status-success-bg text-status-success-text border border-status-success-border">
        <TrendingUp size={11} />
        Received
      </span>
    )
  }
  if (norm === "sale") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-wash text-brand-link border border-status-info-border">
        <TrendingDown size={11} />
        Issued
      </span>
    )
  }
  if (norm === "return") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-status-info-bg text-status-info-text border border-status-info-border">
        <RefreshCw size={11} />
        Return
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-surface-subtle text-text-secondary border border-border-default capitalize">
      <Layers size={11} />
      {type}
    </span>
  )
}

function RunwayBadge({ status }: { status: ReplenishmentItem["runwayStatus"] }) {
  if (status === "Stockout") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-status-danger-bg text-status-danger-text border border-status-danger-border">
        0 days (Stockout)
      </span>
    )
  }
  if (status === "Critical Runway") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-status-danger-bg text-status-danger-text border border-status-danger-border">
        &le; 7 days (Critical)
      </span>
    )
  }
  if (status === "Low Runway") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-status-warning-bg text-status-warning-text border border-status-warning-border">
        8–14 days (Low)
      </span>
    )
  }
  if (status === "Healthy Runway") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-status-success-bg text-status-success-text border border-status-success-border">
        &gt; 14 days (Healthy)
      </span>
    )
  }
  if (status === "No Sales Velocity") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-surface-subtle text-text-secondary border border-border-default">
        No sales velocity
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-surface-subtle text-text-secondary border border-border-default">
      Unknown stock
    </span>
  )
}

export default function InventoryView(props: InventoryData) {
  const { metrics, movements, replenishment, currencyCode, sourceComposition } = props

  const [tab, setTab] = useState<TabMode>("stock")
  const [search, setSearch] = useState("")
  const [stockFilter, setStockFilter] = useState<StockFilter>("all")
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null)

  const hasAnyData = metrics.recordCount > 0 || movements.movementCount > 0

  if (!hasAnyData) {
    return (
      <div className="max-w-[1500px] mx-auto p-8 flex flex-col items-center justify-center min-h-[60vh] text-center">
        <Package size={48} className="text-status-info-text mb-6" />
        <h2 className="text-2xl font-light text-text-primary mb-2">No inventory data connected yet</h2>
        <p className="text-text-muted mb-8">
          Connect your stock catalogue, point-of-sale inventory, or warehouse spreadsheets to view stock intelligence.
        </p>
        <Link
          href="/data-hub"
          className="bg-surface-inverse text-text-inverse px-6 py-3 rounded-xl hover:bg-brand-action-hover transition-colors"
        >
          Go to Data Hub
        </Link>
      </div>
    )
  }

  const q = search.trim().toLowerCase()

  const filteredItems = metrics.items.filter((item) => {
    const matchesSearch =
      !q ||
      item.product.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.warehouse.toLowerCase().includes(q)

    if (!matchesSearch) return false

    if (stockFilter === "low") return item.status === "Low" || item.status === "Critical"
    if (stockFilter === "out") return item.status === "Out of stock"
    if (stockFilter === "healthy") return item.status === "Healthy"
    if (stockFilter === "unavailable") return item.status === "Unavailable"
    return true
  })

  const filteredMovements = movements.recentMovements.filter((m) => {
    return (
      !q ||
      m.product.toLowerCase().includes(q) ||
      (m.sku && m.sku.toLowerCase().includes(q)) ||
      (m.reference && m.reference.toLowerCase().includes(q)) ||
      (m.supplier && m.supplier.toLowerCase().includes(q))
    )
  })

  const filteredReplenishment = replenishment.items.filter((r) => {
    return (
      !q ||
      r.product.toLowerCase().includes(q) ||
      (r.sku && r.sku.toLowerCase().includes(q))
    )
  })

  const sourceBadgeClass =
    sourceComposition?.type === "operational"
      ? "bg-status-success-bg text-status-success-text border-status-success-border"
      : sourceComposition?.type === "hybrid"
      ? "bg-brand-wash text-brand-link border-status-info-border"
      : sourceComposition?.type === "sheets"
      ? "bg-status-info-bg text-status-info-text border-status-info-border"
      : sourceComposition?.type === "demo"
      ? "bg-status-warning-bg text-status-warning-text border-status-warning-border"
      : "bg-surface-subtle text-text-secondary border-border-default"

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-8">
      {/* Header */}
      <div>
        <Breadcrumbs
          items={[
            { label: "Overview", href: "/dashboard" },
            { label: "Investigate", href: "/autopsy" },
            { label: "Inventory Investigation" },
          ]}
        />
        <div className="mt-4 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-status-info-bg animate-pulse" />
              <p className="text-xs font-semibold uppercase tracking-wider text-status-info-text">
                Stock, Valuation &amp; Movements
              </p>
              {sourceComposition && (
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${sourceBadgeClass}`}>
                  {sourceComposition.label}
                </span>
              )}
            </div>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-text-primary sm:text-4xl">
              Inventory Investigation
            </h1>
            <p className="mt-1.5 text-sm text-text-muted">
              Audit stock on hand, valuation basis, operational ledger movements, and stockout runway for{" "}
              <span className="font-semibold text-text-primary">{props.businessName}</span>.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" size={16} />
              <input
                type="text"
                placeholder="Search products, SKUs, references..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 pr-4 py-2.5 rounded-xl border border-border-default bg-surface shadow-sm focus:outline-none focus:ring-2 focus:ring-focus-ring text-sm w-72"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border-default pb-4">
        <button
          onClick={() => setTab("stock")}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
            tab === "stock" ? "bg-surface-inverse text-text-inverse" : "bg-canvas text-text-muted hover:bg-surface-subtle"
          }`}
        >
          Stock on Hand ({metrics.recordCount})
        </button>
        <button
          onClick={() => setTab("movements")}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center gap-2 ${
            tab === "movements" ? "bg-surface-inverse text-text-inverse" : "bg-canvas text-text-muted hover:bg-surface-subtle"
          }`}
        >
          <Layers size={14} /> Stock Movements ({movements.movementCount})
        </button>
        <button
          onClick={() => setTab("replenishment")}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center gap-2 ${
            tab === "replenishment" ? "bg-surface-inverse text-text-inverse" : "bg-canvas text-text-muted hover:bg-surface-subtle"
          }`}
        >
          <TrendingUp size={14} /> Replenishment &amp; Runway ({replenishment.items.length})
        </button>
      </div>

      {/* TAB 1: STOCK ON HAND */}
      {tab === "stock" && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-brand-link">Total Valuation</p>
                {metrics.isPartialValuation && (
                  <span className="text-[10px] font-medium bg-status-warning-bg text-status-warning-text px-2 py-0.5 rounded-full border border-status-warning-border">
                    Partial ({metrics.valuationCoveragePercent}%)
                  </span>
                )}
              </div>
              <p className="text-3xl font-light text-text-primary">
                {metrics.totalValue !== null
                  ? formatCurrency(metrics.totalValue, currencyCode)
                  : "Unavailable"}
              </p>
              <p className="mt-1.5 text-xs text-text-muted">
                {metrics.totalValue !== null
                  ? metrics.isPartialValuation
                    ? `Covers ${metrics.valuedItemCount} of ${metrics.recordCount} items with purchase costs.`
                    : "Full valuation based on recorded unit purchase costs."
                  : "No reliable unit purchase costs on record."}
              </p>
            </div>

            <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
              <p className="text-xs font-semibold text-brand-link mb-2">Catalogued Products</p>
              <p className="text-3xl font-light text-text-primary">{metrics.recordCount}</p>
              <p className="mt-1.5 text-xs text-text-muted">
                {(metrics.unknownStockCount ?? 0) > 0
                  ? `${metrics.unknownStockCount} item${(metrics.unknownStockCount ?? 0) > 1 ? "s" : ""} have unknown stock quantity.`
                  : "All catalogued items have recorded stock quantities."}
              </p>
            </div>

            <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
              <p className="text-xs font-semibold text-brand-link mb-2">Low / Critical Stock</p>
              <p className="text-3xl font-light text-status-warning-text">{metrics.lowStockCount}</p>
              <p className="mt-1.5 text-xs text-text-muted">
                {metrics.criticalCount > 0
                  ? `${metrics.criticalCount} at critical levels (&le;50% threshold).`
                  : "At or below reorder threshold."}
              </p>
            </div>

            <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
              <p className="text-xs font-semibold text-brand-link mb-2">Known Stockouts</p>
              <p className="text-3xl font-light text-status-danger-text">{metrics.outOfStockCount}</p>
              <p className="mt-1.5 text-xs text-text-muted">
                Products confirmed with 0 stock on hand.
              </p>
            </div>
          </div>

          {/* Reorder and Valuation Disclosures */}
          <div className="space-y-3">
            {!metrics.hasReorderData && (
              <div className="bg-status-warning-bg border border-status-warning-border rounded-2xl p-4 flex items-center gap-3">
                <AlertCircle className="text-status-warning-text shrink-0" size={18} />
                <p className="text-xs text-status-warning-text">
                  Reorder thresholds not detected in connected data. Statuses are estimated using standard thresholds (&le;5 critical, &le;10 low).
                </p>
              </div>
            )}

            {metrics.isPartialValuation && (
              <div className="bg-brand-wash border border-status-info-border rounded-2xl p-4 flex items-center gap-3">
                <Info className="text-brand-link shrink-0" size={18} />
                <p className="text-xs text-brand-link">
                  Valuation basis: Unit purchase costs are available for {metrics.valuedItemCount} of {metrics.recordCount} products.
                  Remaining {metrics.unvaluedItemCount} products without verified unit costs are excluded from valuation to avoid mixing selling prices or estimating costs.
                </p>
              </div>
            )}
          </div>

          {/* Sub-filters */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setStockFilter("all")}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  stockFilter === "all" ? "bg-surface-inverse text-text-inverse" : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle"
                }`}
              >
                All ({metrics.recordCount})
              </button>
              <button
                onClick={() => setStockFilter("low")}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  stockFilter === "low" ? "border border-status-warning-border bg-status-warning-bg text-status-warning-text" : "border border-border-default bg-surface text-text-secondary hover:bg-surface-subtle"
                }`}
              >
                Low / Critical ({metrics.lowStockCount})
              </button>
              <button
                onClick={() => setStockFilter("out")}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  stockFilter === "out" ? "border border-status-danger-border bg-status-danger-bg text-status-danger-text" : "border border-border-default bg-surface text-text-secondary hover:bg-surface-subtle"
                }`}
              >
                Out of Stock ({metrics.outOfStockCount})
              </button>
              <button
                onClick={() => setStockFilter("healthy")}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  stockFilter === "healthy" ? "border border-status-success-border bg-status-success-bg text-status-success-text" : "border border-border-default bg-surface text-text-secondary hover:bg-surface-subtle"
                }`}
              >
                Healthy ({metrics.healthyCount})
              </button>
              {(metrics.unknownStockCount ?? 0) > 0 && (
                <button
                  onClick={() => setStockFilter("unavailable")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                    stockFilter === "unavailable" ? "bg-surface-inverse text-text-inverse" : "bg-surface-subtle text-text-secondary hover:bg-surface-subtle"
                  }`}
                >
                  Unavailable ({metrics.unknownStockCount})
                </button>
              )}
            </div>
            <p className="text-xs text-text-muted">
              Showing {filteredItems.length} of {metrics.recordCount} products
            </p>
          </div>

          {/* Stock Table */}
          <div className="bg-surface rounded-3xl border border-border-default shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-canvas text-text-muted">
                  <tr>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Product</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">SKU</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Current Stock</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Reorder Level</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Unit Cost</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Stock Value</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item, i) => (
                    <tr
                      key={item.id || `inv-${i}`}
                      onClick={() => setSelectedItem(item)}
                      className="border-b border-border-default hover:bg-canvas cursor-pointer transition-colors"
                    >
                      <td className="px-6 py-4 text-text-primary font-medium">
                        {item.product}
                        {item.warehouse && (
                          <span className="block text-[11px] text-text-muted font-normal">
                            Warehouse: {item.warehouse}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-text-muted">{item.sku || "—"}</td>
                      <td className="px-6 py-4 text-right font-medium text-text-primary">
                        {item.currentStock !== null ? (
                          <>
                            {item.currentStock}
                            {item.unit && <span className="ml-1 text-xs text-text-muted font-normal">{item.unit}</span>}
                          </>
                        ) : (
                          <span className="text-text-muted text-xs italic">Unavailable</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-text-muted text-right">{item.reorderLevel ?? "—"}</td>
                      <td className="px-6 py-4 text-text-muted text-right">
                        {item.unitCost !== null ? formatCurrency(item.unitCost, currencyCode) : "—"}
                      </td>
                      <td className="px-6 py-4 text-text-primary text-right font-medium">
                        {item.inventoryValue !== null
                          ? formatCurrency(item.inventoryValue, currencyCode)
                          : "—"}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <StockStatusBadge status={item.status} />
                      </td>
                    </tr>
                  ))}
                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-text-muted text-sm">
                        {search
                          ? `No inventory items matching "${search}"`
                          : "No items match the selected stock filter."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STOCK MOVEMENTS */}
      {tab === "movements" && (
        <div className="space-y-6">
          {/* Movement Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp size={14} className="text-status-success-text" />
                <p className="text-xs font-semibold text-status-success-text">Total Received</p>
              </div>
              <p className="text-3xl font-light text-text-primary">+{movements.totalReceived}</p>
              <p className="mt-1.5 text-xs text-text-muted">Inbound purchases and replenishment.</p>
            </div>

            <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <TrendingDown size={14} className="text-brand-link" />
                <p className="text-xs font-semibold text-brand-link">Total Issued / Sold</p>
              </div>
              <p className="text-3xl font-light text-text-primary">-{movements.totalIssued}</p>
              <p className="mt-1.5 text-xs text-text-muted">Outbound fulfillment and customer sales.</p>
            </div>

            <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <RefreshCw size={14} className="text-status-info-text" />
                <p className="text-xs font-semibold text-status-info-text">Restocked / Returns</p>
              </div>
              <p className="text-3xl font-light text-text-primary">+{movements.totalReturned}</p>
              <p className="mt-1.5 text-xs text-text-muted">Customer returns restocked to inventory.</p>
            </div>

            <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <Layers size={14} className="text-text-secondary" />
                <p className="text-xs font-semibold text-text-secondary">Net Movement</p>
              </div>
              <p className={`text-3xl font-light ${movements.netMovement >= 0 ? "text-status-success-text" : "text-status-danger-text"}`}>
                {movements.netMovement >= 0 ? `+${movements.netMovement}` : movements.netMovement}
              </p>
              <p className="mt-1.5 text-xs text-text-muted">
                Adjustments: {movements.totalAdjusted >= 0 ? `+${movements.totalAdjusted}` : movements.totalAdjusted}
              </p>
            </div>
          </div>

          {/* Audit disclosure note */}
          <div className="bg-brand-wash border border-status-info-border rounded-2xl p-4 flex items-start gap-3">
            <Info className="text-brand-link shrink-0 mt-0.5" size={18} />
            <div className="text-xs text-brand-link space-y-1">
              <p className="font-semibold">Audit Distinction: Movement Ledger vs On-Hand Balances</p>
              <p>
                Movements reflect recorded operational transactions (purchases, sales, adjustments, and returns).
                They provide transactional lineage across the ledger. Current stock balances are maintained separately
                and require opening balance audit verification before concluding that sum-of-movements equals physical on-hand stock.
              </p>
            </div>
          </div>

          {/* Movements Table */}
          <div className="bg-surface rounded-3xl border border-border-default shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-canvas text-text-muted">
                  <tr>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Date</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Product</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Type</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Quantity</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Unit Cost</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Reference</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Supplier / Party</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMovements.map((m) => (
                    <tr key={m.id} className="border-b border-border-default hover:bg-canvas transition-colors">
                      <td className="px-6 py-4 text-text-muted text-xs whitespace-nowrap">
                        {m.transactionDate ? (
                          <span className="flex items-center gap-1.5">
                            <Calendar size={12} className="text-text-muted" />
                            {m.transactionDate}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-6 py-4 text-text-primary font-medium">
                        {m.product}
                        {m.sku && <span className="block text-[11px] text-text-muted font-normal">SKU: {m.sku}</span>}
                      </td>
                      <td className="px-6 py-4">
                        <MovementTypeBadge type={m.transactionType} />
                      </td>
                      <td className={`px-6 py-4 text-right font-medium ${m.quantity >= 0 ? "text-status-success-text" : "text-status-danger-text"}`}>
                        {m.quantity >= 0 ? `+${m.quantity}` : m.quantity}
                        {m.unit && <span className="ml-1 text-xs text-text-muted font-normal">{m.unit}</span>}
                      </td>
                      <td className="px-6 py-4 text-text-muted text-right">
                        {m.unitCost !== null ? formatCurrency(m.unitCost, currencyCode) : "—"}
                      </td>
                      <td className="px-6 py-4 text-text-secondary font-mono text-xs">{m.reference || "—"}</td>
                      <td className="px-6 py-4 text-text-muted">{m.supplier || "—"}</td>
                    </tr>
                  ))}
                  {filteredMovements.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-text-muted text-sm">
                        {search
                          ? `No movement transactions matching "${search}"`
                          : "No operational movement transactions recorded in this period."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REPLENISHMENT & RUNWAY */}
      {tab === "replenishment" && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
              <p className="text-xs font-semibold text-status-danger-text mb-2">Stockout Risk</p>
              <p className="text-3xl font-light text-status-danger-text">{replenishment.riskCount}</p>
              <p className="mt-1.5 text-xs text-text-muted">
                Products either stocked out or with &le; 14 days of estimated runway.
              </p>
            </div>

            <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
              <p className="text-xs font-semibold text-brand-link mb-2">Consumption Window</p>
              <p className="text-3xl font-light text-text-primary">{replenishment.observationDays} days</p>
              <p className="mt-1.5 text-xs text-text-muted">
                Daily sales velocity calculated over verified orders in this window.
              </p>
            </div>

            <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
              <p className="text-xs font-semibold text-brand-link mb-2">Immediate Reorders</p>
              <p className="text-3xl font-light text-status-warning-text">
                {replenishment.items.filter((i) => (i.recommendedReorderQty ?? 0) > 0).length}
              </p>
              <p className="mt-1.5 text-xs text-text-muted">
                Products breaching reorder thresholds with suggested purchase quantities.
              </p>
            </div>
          </div>

          {/* Runway Explanation */}
          <div className="bg-canvas border border-border-default rounded-2xl p-4 flex items-center gap-3">
            <Info className="text-text-secondary shrink-0" size={18} />
            <p className="text-xs text-text-secondary">
              Runway is calculated strictly as <span className="font-mono text-text-primary">Current Stock / Daily Sales Velocity</span>.
              When no order history is connected for a product, runway is reported as &ldquo;No sales velocity&rdquo; rather than guessed.
            </p>
          </div>

          {/* Replenishment Table */}
          <div className="bg-surface rounded-3xl border border-border-default shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-canvas text-text-muted">
                  <tr>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Product</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Stock</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Daily Velocity</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-center">Runway</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Suggested Reorder</th>
                    <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Analysis</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReplenishment.map((r, i) => (
                    <tr key={`rep-${i}`} className="border-b border-border-default hover:bg-canvas transition-colors">
                      <td className="px-6 py-4 text-text-primary font-medium">
                        {r.product}
                        {r.sku && <span className="block text-[11px] text-text-muted font-normal">SKU: {r.sku}</span>}
                      </td>
                      <td className="px-6 py-4 text-text-primary text-right font-medium">
                        {r.currentStock !== null ? (
                          <>
                            {r.currentStock}
                            {r.unit && <span className="ml-1 text-xs text-text-muted font-normal">{r.unit}</span>}
                          </>
                        ) : (
                          <span className="text-text-muted text-xs italic">Unavailable</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-text-secondary text-right">
                        {r.dailyRunRate !== null ? `${r.dailyRunRate}/day` : "—"}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <RunwayBadge status={r.runwayStatus} />
                      </td>
                      <td className="px-6 py-4 text-right font-medium">
                        {r.recommendedReorderQty !== null && r.recommendedReorderQty > 0 ? (
                          <span className="text-status-warning-text font-semibold">
                            +{r.recommendedReorderQty}
                            {r.unit && <span className="ml-1 text-xs font-normal text-text-muted">{r.unit}</span>}
                          </span>
                        ) : (
                          <span className="text-text-muted">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-xs text-text-muted max-w-xs">{r.explanation}</td>
                    </tr>
                  ))}
                  {filteredReplenishment.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-text-muted text-sm">
                        {search ? `No products matching "${search}"` : "No replenishment records available."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Product Detail Slide-over / Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-end">
          <div className="bg-surface w-full max-w-md h-full shadow-2xl p-8 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-border-subtle">
                <div>
                  <span className="text-xs font-semibold text-status-info-text uppercase tracking-wider">Product Intelligence</span>
                  <h3 className="text-2xl font-light text-text-primary mt-1">{selectedItem.product}</h3>
                </div>
                <button
                  onClick={() => setSelectedItem(null)}
                  className="p-2 rounded-full hover:bg-surface-subtle text-text-muted hover:text-text-secondary"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="mt-6 space-y-4">
                <div className="flex justify-between items-center pb-2 border-b border-border-subtle">
                  <span className="text-sm text-text-muted">SKU</span>
                  <span className="text-sm font-medium text-text-primary">{selectedItem.sku || "Not assigned"}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-border-subtle">
                  <span className="text-sm text-text-muted">Current Stock</span>
                  <span className="text-sm font-medium text-text-primary">
                    {selectedItem.currentStock !== null ? `${selectedItem.currentStock} ${selectedItem.unit || "units"}` : "Unavailable"}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-border-subtle">
                  <span className="text-sm text-text-muted">Stock Status</span>
                  <StockStatusBadge status={selectedItem.status} />
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-border-subtle">
                  <span className="text-sm text-text-muted">Reorder Level</span>
                  <span className="text-sm font-medium text-text-primary">
                    {selectedItem.reorderLevel !== null ? `${selectedItem.reorderLevel} units` : "Not defined"}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-border-subtle">
                  <span className="text-sm text-text-muted">Unit Cost</span>
                  <span className="text-sm font-medium text-text-primary">
                    {selectedItem.unitCost !== null ? formatCurrency(selectedItem.unitCost, currencyCode) : "Unavailable on record"}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-border-subtle">
                  <span className="text-sm text-text-muted">Total Valuation</span>
                  <span className="text-sm font-medium text-text-primary">
                    {selectedItem.inventoryValue !== null
                      ? formatCurrency(selectedItem.inventoryValue, currencyCode)
                      : "Unavailable (missing cost)"}
                  </span>
                </div>
                {selectedItem.warehouse && (
                  <div className="flex justify-between items-center pb-2 border-b border-border-subtle">
                    <span className="text-sm text-text-muted">Location</span>
                    <span className="text-sm font-medium text-text-primary">{selectedItem.warehouse}</span>
                  </div>
                )}
                {selectedItem.source && (
                  <div className="flex justify-between items-center pb-2 border-b border-border-subtle">
                    <span className="text-sm text-text-muted">Data Source</span>
                    <span className="text-sm font-medium text-text-primary">{selectedItem.source}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-8 border-t border-border-subtle">
              <Link
                href="/pos/inventory"
                className="w-full bg-surface-inverse text-text-inverse py-3 rounded-xl font-medium hover:bg-brand-action-hover transition-colors flex items-center justify-center gap-2 group"
              >
                Open POS Stock Adjuster
                <ArrowRight size={16} className="text-status-info-text group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
