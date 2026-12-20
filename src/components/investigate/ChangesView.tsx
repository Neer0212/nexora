"use client"

import React, { useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  TrendingUp,
  AlertCircle,
  Minus,
  Layers,
  Calendar,
  HelpCircle,
  TrendingDown,
  Info,
} from "lucide-react"
import type {
  ChangeItem,
  ProductItem,
  CustomerItem,
  ChangesIntelligence,
} from "@/lib/business-metrics"
import type { WorkspaceSourceComposition } from "@/lib/provenance"
import { formatCurrency, formatChange } from "@/lib/data-utils"

type ChangesData = {
  businessName: string
  currencyCode: string
  latestDate: string | null
  datasets: string[]
  changes: ChangeItem[]
  topProductChanges: ProductItem[]
  topCustomerChanges: CustomerItem[]
  intelligence?: ChangesIntelligence
  sourceComposition?: WorkspaceSourceComposition
}

type StatusFilter = "all" | "increases" | "decreases" | "unchanged" | "unavailable"

export default function ChangesView({ data }: { data: ChangesData }) {
  const {
    changes = [],
    topProductChanges = [],
    topCustomerChanges = [],
    currencyCode = "USD",
    intelligence,
    sourceComposition,
  } = data

  const [filter, setFilter] = useState<StatusFilter>("all")
  const [domainFilter, setDomainFilter] = useState<string>("all")

  if (data.datasets.length === 0 || changes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-surface rounded-3xl border border-border-default shadow-sm text-center">
        <Activity className="w-16 h-16 text-status-info-text mb-6" />
        <h2 className="text-2xl font-bold text-text-primary mb-2">
          Connect order data to see what changed
        </h2>
        <p className="text-text-muted mb-8 text-center max-w-md">
          Track period-over-period variance in revenue, orders, inventory, and expenditures without fabricated baselines.
        </p>
        <Link
          href="/data-hub"
          className="px-6 py-3 bg-surface-inverse text-text-inverse rounded-xl hover:bg-brand-action-hover transition-colors inline-flex items-center gap-2 font-medium"
        >
          Connect Data <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    )
  }

  const compPeriod = intelligence?.comparisonPeriod
  const productShifts = intelligence?.productShifts
  const summary = intelligence?.summary ?? {
    totalChanges: changes.length,
    verifiedIncreases: changes.filter((c) => c.statusClassification === "Verified Increase").length,
    verifiedDecreases: changes.filter((c) => c.statusClassification === "Verified Decrease").length,
    noMaterialChange: changes.filter((c) => c.statusClassification === "No Material Change").length,
    baselineUnavailable: changes.filter((c) => c.statusClassification === "Insufficient Historical Evidence").length,
  }

  const filteredChanges = changes.filter((c) => {
    if (filter === "increases" && c.statusClassification !== "Verified Increase") return false
    if (filter === "decreases" && c.statusClassification !== "Verified Decrease") return false
    if (filter === "unchanged" && c.statusClassification !== "No Material Change") return false
    if (filter === "unavailable" && c.statusClassification !== "Insufficient Historical Evidence") return false

    if (domainFilter !== "all" && c.domain.toLowerCase() !== domainFilter.toLowerCase()) return false

    return true
  })

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-status-success-bg animate-pulse" />
          <p className="text-xs font-semibold uppercase tracking-wider text-status-success-text">
            Variance Tracking & Analysis
          </p>
        </div>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-text-primary sm:text-4xl">
          What Changed
        </h1>
        <p className="mt-1.5 text-sm text-text-muted">
          Period-over-period variance tracking across your business with evidence-backed baselines and non-causal attribution.
        </p>
      </div>

      {/* Provenance & Period Context Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 bg-canvas rounded-2xl border border-border-default">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-brand-wash text-brand-link rounded-xl">
            <Layers size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Data Provenance:
              </span>
              <span className="text-xs font-bold text-text-primary bg-surface px-2 py-0.5 rounded-full border border-border-default">
                {sourceComposition?.label || "Operational & Uploaded Records"}
              </span>
            </div>
            <p className="text-xs text-text-muted mt-0.5">
              {sourceComposition?.detail || "Variance calculated from verified workspace records."}
            </p>
          </div>
        </div>

        {compPeriod?.currentStart && compPeriod?.currentEnd && (
          <div className="flex items-center gap-2 text-xs bg-surface px-3 py-2 rounded-xl border border-border-default text-text-secondary">
            <Calendar size={14} className="text-text-muted shrink-0" />
            <div>
              <span className="font-semibold text-text-primary">
                {compPeriod.currentStart} to {compPeriod.currentEnd}
              </span>
              <span className="text-text-muted"> vs </span>
              <span className="text-text-secondary">
                {compPeriod.hasHistoricalBaseline && compPeriod.previousStart
                  ? `${compPeriod.previousStart} to ${compPeriod.previousEnd}`
                  : "Prior baseline unavailable"}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Disclosure notice when historical baseline is missing or partial */}
      {compPeriod && (!compPeriod.hasHistoricalBaseline || compPeriod.isPartialCurrentWindow) && (
        <div className="flex items-center gap-2.5 px-4 py-3 bg-status-warning-bg/60 rounded-xl border border-status-warning-border text-xs text-status-warning-text">
          <Info size={16} className="text-status-warning-text shrink-0" />
          <span>
            <strong>Baseline Limitation Notice:</strong>{" "}
            {!compPeriod.hasHistoricalBaseline
              ? "Historical records for the prior 30-day window are unavailable in connected datasets. Indicators show current values with baseline unavailable."
              : "Current period reflects partial data coverage. Comparisons represent available records without manufactured historical assumptions."}
          </span>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-brand-wash rounded-lg text-brand-link">
              <Activity className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Tracked Metrics
            </h3>
          </div>
          <p className="text-3xl font-extrabold text-text-primary">{summary.totalChanges}</p>
          <p className="text-xs text-text-muted mt-2">
            Multi-dimensional operational tracking
          </p>
        </div>

        <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-status-success-bg rounded-lg text-status-success-text">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Verified Increases
            </h3>
          </div>
          <p className="text-3xl font-extrabold text-status-success-text">
            {summary.verifiedIncreases}
          </p>
          <p className="text-xs text-text-muted mt-2">
            Metrics with confirmed upward trajectory
          </p>
        </div>

        <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-status-danger-bg rounded-lg text-status-danger-text">
              <TrendingDown className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Verified Decreases
            </h3>
          </div>
          <p className="text-3xl font-extrabold text-status-danger-text">
            {summary.verifiedDecreases}
          </p>
          <p className="text-xs text-text-muted mt-2">
            Metrics with confirmed downward trajectory
          </p>
        </div>

        <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-surface-subtle rounded-lg text-text-secondary">
              <HelpCircle className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Baseline Unavailable
            </h3>
          </div>
          <p className="text-3xl font-extrabold text-text-secondary">
            {summary.baselineUnavailable}
          </p>
          <p className="text-xs text-text-muted mt-2">
            Prior historical evidence not connected
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: `All (${changes.length})` },
              { id: "increases", label: `Increases (${summary.verifiedIncreases})` },
              { id: "decreases", label: `Decreases (${summary.verifiedDecreases})` },
              { id: "unchanged", label: `Unchanged (${summary.noMaterialChange})` },
              { id: "unavailable", label: `Baseline Unavailable (${summary.baselineUnavailable})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                filter === tab.id
                  ? "bg-surface-inverse text-text-inverse"
                  : "bg-surface text-text-secondary hover:bg-surface-subtle border border-border-default"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-text-muted">Domain:</span>
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="text-xs bg-surface border border-border-default rounded-lg px-2.5 py-1.5 text-text-secondary focus:outline-none focus:ring-2 focus:ring-focus-ring/20"
          >
            <option value="all">All Domains</option>
            <option value="sales">Sales</option>
            <option value="finance">Finance</option>
            <option value="inventory">Inventory</option>
          </select>
        </div>
      </div>

      {/* Metric Comparison Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredChanges.map((change, idx) => {
          const hasBaseline = change.hasHistoricalBaseline && change.previousValue !== null
          const isPositive = hasBaseline && (change.changePercent ?? 0) > 0
          const isNegative = hasBaseline && (change.changePercent ?? 0) < 0
          const isZeroBaselineNew = hasBaseline && change.previousValue === 0 && change.currentValue > 0
          const isUnchanged = hasBaseline && change.previousValue === change.currentValue

          const isCurrency = [
            "Revenue",
            "Average Order Value",
            "Operating Expenses",
            "Net Operating Margin",
            "Inventory Value",
          ].includes(change.metric)

          const currentValStr = isCurrency
            ? formatCurrency(change.currentValue, currencyCode)
            : change.currentValue.toLocaleString()

          const prevValStr =
            change.previousValue !== null
              ? isCurrency
                ? formatCurrency(change.previousValue, currencyCode)
                : change.previousValue.toLocaleString()
              : "Unavailable"

          return (
            <div
              key={idx}
              className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm flex flex-col justify-between hover:border-border-strong transition-colors"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-text-primary">
                      {change.metric}
                    </span>
                    <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-surface-subtle text-text-secondary">
                      {change.domain}
                    </span>
                  </div>
                  {change.statusClassification && (
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                        change.statusClassification === "Verified Increase"
                          ? "bg-status-success-bg text-status-success-text border border-status-success-border"
                          : change.statusClassification === "Verified Decrease"
                          ? "bg-status-danger-bg text-status-danger-text border border-status-danger-border"
                          : change.statusClassification === "No Material Change"
                          ? "bg-surface-subtle text-text-secondary border border-border-default"
                          : "bg-surface-subtle text-text-muted border border-border-default"
                      }`}
                    >
                      {change.statusClassification}
                    </span>
                  )}
                </div>

                <div className="text-3xl font-extrabold text-text-primary mb-2">
                  {currentValStr}
                </div>

                {hasBaseline ? (
                  <div
                    className={`flex items-center gap-1.5 text-sm font-semibold mb-2 ${
                      isPositive
                        ? "text-status-success-text"
                        : isNegative
                        ? "text-status-danger-text"
                        : "text-text-muted"
                    }`}
                  >
                    {isPositive ? (
                      <ArrowUpRight className="w-4 h-4" />
                    ) : isNegative ? (
                      <ArrowDownRight className="w-4 h-4" />
                    ) : (
                      <Minus className="w-4 h-4 text-text-muted" />
                    )}
                    <span>
                      {isZeroBaselineNew
                        ? `+${change.currentValue.toLocaleString()} (prior baseline: 0)`
                        : isUnchanged
                        ? "0.0% (Unchanged)"
                        : formatChange(change.changePercent)}
                    </span>
                    <span className="text-xs text-text-muted font-normal">
                      (vs {prevValStr} prior)
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-text-muted mb-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-surface-subtle" />
                    <span>Prior baseline unavailable</span>
                  </div>
                )}

                {/* Explanation and non-causal attribution */}
                <p className="text-xs text-text-secondary mt-3 leading-relaxed">
                  {change.explanation || change.evidence}
                </p>

                {/* Evidence Note */}
                <p className="text-[11px] text-text-muted mt-2 font-mono">
                  {change.evidence}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-border-subtle flex items-center justify-between">
                <span className="text-[11px] text-text-muted">
                  {change.sourceProvenance || "Verified Data"}
                </span>
                <Link
                  href={change.investigateUrl || "/autopsy"}
                  className="text-xs font-semibold text-brand-link hover:text-brand-link inline-flex items-center gap-1 transition-colors"
                >
                  Investigate <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          )
        })}

        {filteredChanges.length === 0 && (
          <div className="col-span-full py-12 text-center text-text-muted text-sm bg-surface rounded-2xl border border-border-default">
            No changes match the selected filter criteria.
          </div>
        )}
      </div>

      {/* Product Shifts: Rising & Declining Products */}
      {productShifts && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-text-primary">
                Product Performance Shifts
              </h2>
              <p className="text-xs text-text-muted mt-0.5">
                {productShifts.hasProductHistory
                  ? "Products with the largest revenue shift between equivalent 30-day windows."
                  : "Product trend comparisons require contiguous records across both comparison periods."}
              </p>
            </div>
          </div>

          {productShifts.hasProductHistory && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Rising */}
              <div className="bg-surface rounded-2xl border border-border-default shadow-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                    <ArrowUpRight className="w-4 h-4 text-status-success-text" />
                    Top Rising Products
                  </h3>
                  <span className="text-xs text-status-success-text font-medium">
                    Expansion
                  </span>
                </div>
                {productShifts.topRising.length > 0 ? (
                  <div className="divide-y divide-zinc-100">
                    {productShifts.topRising.map((p, pIdx) => (
                      <div
                        key={pIdx}
                        className="py-3 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold text-text-primary">
                            {p.name}
                          </div>
                          <div className="text-text-muted mt-0.5">
                            {formatCurrency(p.currentRevenue, currencyCode)} vs{" "}
                            {formatCurrency(p.previousRevenue, currencyCode)} prior
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-status-success-text font-semibold">
                            +{formatCurrency(p.diff, currencyCode)}
                          </span>
                          <span className="text-text-muted ml-1">
                            {p.pctChange !== null
                              ? `(+${p.pctChange.toFixed(1)}%)`
                              : "(new)"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-text-muted py-4 text-center">
                    No products exhibited revenue growth between periods.
                  </p>
                )}
              </div>

              {/* Top Declining */}
              <div className="bg-surface rounded-2xl border border-border-default shadow-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                    <ArrowDownRight className="w-4 h-4 text-status-danger-text" />
                    Top Declining Products
                  </h3>
                  <span className="text-xs text-status-danger-text font-medium">
                    Contraction
                  </span>
                </div>
                {productShifts.topDeclining.length > 0 ? (
                  <div className="divide-y divide-zinc-100">
                    {productShifts.topDeclining.map((p, pIdx) => (
                      <div
                        key={pIdx}
                        className="py-3 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold text-text-primary">
                            {p.name}
                          </div>
                          <div className="text-text-muted mt-0.5">
                            {formatCurrency(p.currentRevenue, currencyCode)} vs{" "}
                            {formatCurrency(p.previousRevenue, currencyCode)} prior
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-status-danger-text font-semibold">
                            {formatCurrency(p.diff, currencyCode)}
                          </span>
                          <span className="text-text-muted ml-1">
                            {p.pctChange !== null
                              ? `(${p.pctChange.toFixed(1)}%)`
                              : ""}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-text-muted py-4 text-center">
                    No products exhibited revenue contraction between periods.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top Revenue Contributors Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Largest Product Revenue Contributors */}
        <div className="bg-surface rounded-2xl border border-border-default shadow-sm overflow-hidden">
          <div className="p-6 border-b border-border-default flex items-center justify-between">
            <h3 className="text-base font-semibold text-text-primary">
              Top Products by Volume
            </h3>
            <TrendingUp className="w-5 h-5 text-text-muted" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-canvas border-b border-border-default">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">
                    Product
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-text-muted uppercase tracking-wider">
                    Revenue
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-text-muted uppercase tracking-wider">
                    Share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {topProductChanges.length > 0 ? (
                  topProductChanges.map((prod, idx) => (
                    <tr key={idx} className="hover:bg-canvas/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-text-primary">
                        {prod.name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-medium text-text-primary">
                        {formatCurrency(prod.revenue, currencyCode)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-text-muted">
                        {prod.share.toFixed(1)}%
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-6 py-8 text-center text-text-muted text-sm"
                    >
                      No product data available in connected datasets.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Largest Customer Revenue Contributors */}
        <div className="bg-surface rounded-2xl border border-border-default shadow-sm overflow-hidden">
          <div className="p-6 border-b border-border-default flex items-center justify-between">
            <h3 className="text-base font-semibold text-text-primary">
              Top Customer Accounts
            </h3>
            <AlertCircle className="w-5 h-5 text-text-muted" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-canvas border-b border-border-default">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-text-muted uppercase tracking-wider">
                    Revenue
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-text-muted uppercase tracking-wider">
                    Share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {topCustomerChanges.length > 0 ? (
                  topCustomerChanges.map((cust, idx) => (
                    <tr key={idx} className="hover:bg-canvas/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-text-primary">
                        {cust.name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-medium text-text-primary">
                        {formatCurrency(cust.revenue, currencyCode)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-text-muted">
                        {cust.share.toFixed(1)}%
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-6 py-8 text-center text-text-muted text-sm"
                    >
                      No customer account data available in connected datasets.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
