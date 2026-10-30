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
      <div className="flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-zinc-200 shadow-sm text-center">
        <Activity className="w-16 h-16 text-blue-200 mb-6" />
        <h2 className="text-2xl font-bold text-zinc-950 mb-2">
          Connect order data to see what changed
        </h2>
        <p className="text-zinc-500 mb-8 text-center max-w-md">
          Track period-over-period variance in revenue, orders, inventory, and expenditures without fabricated baselines.
        </p>
        <Link
          href="/data-hub"
          className="px-6 py-3 bg-zinc-950 text-white rounded-xl hover:bg-blue-800 transition-colors inline-flex items-center gap-2 font-medium"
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
          <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
            Variance Tracking & Analysis
          </p>
        </div>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl">
          What Changed
        </h1>
        <p className="mt-1.5 text-sm text-zinc-500">
          Period-over-period variance tracking across your business with evidence-backed baselines and non-causal attribution.
        </p>
      </div>

      {/* Provenance & Period Context Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 bg-zinc-50 rounded-2xl border border-zinc-200">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
            <Layers size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Data Provenance:
              </span>
              <span className="text-xs font-bold text-zinc-900 bg-white px-2 py-0.5 rounded-full border border-zinc-200">
                {sourceComposition?.label || "Operational & Uploaded Records"}
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              {sourceComposition?.detail || "Variance calculated from verified workspace records."}
            </p>
          </div>
        </div>

        {compPeriod?.currentStart && compPeriod?.currentEnd && (
          <div className="flex items-center gap-2 text-xs bg-white px-3 py-2 rounded-xl border border-zinc-200 text-zinc-700">
            <Calendar size={14} className="text-zinc-400 shrink-0" />
            <div>
              <span className="font-semibold text-zinc-900">
                {compPeriod.currentStart} to {compPeriod.currentEnd}
              </span>
              <span className="text-zinc-400"> vs </span>
              <span className="text-zinc-600">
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
        <div className="flex items-center gap-2.5 px-4 py-3 bg-amber-50/60 rounded-xl border border-amber-200 text-xs text-amber-900">
          <Info size={16} className="text-amber-600 shrink-0" />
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
        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
              <Activity className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Tracked Metrics
            </h3>
          </div>
          <p className="text-3xl font-extrabold text-zinc-950">{summary.totalChanges}</p>
          <p className="text-xs text-zinc-500 mt-2">
            Multi-dimensional operational tracking
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
              <TrendingUp className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Verified Increases
            </h3>
          </div>
          <p className="text-3xl font-extrabold text-emerald-600">
            {summary.verifiedIncreases}
          </p>
          <p className="text-xs text-zinc-500 mt-2">
            Metrics with confirmed upward trajectory
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-rose-50 rounded-lg text-rose-600">
              <TrendingDown className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Verified Decreases
            </h3>
          </div>
          <p className="text-3xl font-extrabold text-rose-600">
            {summary.verifiedDecreases}
          </p>
          <p className="text-xs text-zinc-500 mt-2">
            Metrics with confirmed downward trajectory
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-zinc-100 rounded-lg text-zinc-600">
              <HelpCircle className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Baseline Unavailable
            </h3>
          </div>
          <p className="text-3xl font-extrabold text-zinc-700">
            {summary.baselineUnavailable}
          </p>
          <p className="text-xs text-zinc-500 mt-2">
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
                  ? "bg-zinc-900 text-white"
                  : "bg-white text-zinc-600 hover:bg-zinc-100 border border-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-500">Domain:</span>
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="text-xs bg-white border border-zinc-200 rounded-lg px-2.5 py-1.5 text-zinc-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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
              className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm flex flex-col justify-between hover:border-zinc-300 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-900">
                      {change.metric}
                    </span>
                    <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600">
                      {change.domain}
                    </span>
                  </div>
                  {change.statusClassification && (
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                        change.statusClassification === "Verified Increase"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : change.statusClassification === "Verified Decrease"
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : change.statusClassification === "No Material Change"
                          ? "bg-zinc-100 text-zinc-700 border border-zinc-200"
                          : "bg-zinc-100 text-zinc-500 border border-zinc-200"
                      }`}
                    >
                      {change.statusClassification}
                    </span>
                  )}
                </div>

                <div className="text-3xl font-extrabold text-zinc-950 mb-2">
                  {currentValStr}
                </div>

                {hasBaseline ? (
                  <div
                    className={`flex items-center gap-1.5 text-sm font-semibold mb-2 ${
                      isPositive
                        ? "text-emerald-600"
                        : isNegative
                        ? "text-rose-600"
                        : "text-zinc-500"
                    }`}
                  >
                    {isPositive ? (
                      <ArrowUpRight className="w-4 h-4" />
                    ) : isNegative ? (
                      <ArrowDownRight className="w-4 h-4" />
                    ) : (
                      <Minus className="w-4 h-4 text-zinc-400" />
                    )}
                    <span>
                      {isZeroBaselineNew
                        ? `+${change.currentValue.toLocaleString()} (prior baseline: 0)`
                        : isUnchanged
                        ? "0.0% (Unchanged)"
                        : formatChange(change.changePercent)}
                    </span>
                    <span className="text-xs text-zinc-400 font-normal">
                      (vs {prevValStr} prior)
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-zinc-300" />
                    <span>Prior baseline unavailable</span>
                  </div>
                )}

                {/* Explanation and non-causal attribution */}
                <p className="text-xs text-zinc-600 mt-3 leading-relaxed">
                  {change.explanation || change.evidence}
                </p>

                {/* Evidence Note */}
                <p className="text-[11px] text-zinc-400 mt-2 font-mono">
                  {change.evidence}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-zinc-100 flex items-center justify-between">
                <span className="text-[11px] text-zinc-400">
                  {change.sourceProvenance || "Verified Data"}
                </span>
                <Link
                  href={change.investigateUrl || "/autopsy"}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1 transition-colors"
                >
                  Investigate <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          )
        })}

        {filteredChanges.length === 0 && (
          <div className="col-span-full py-12 text-center text-zinc-500 text-sm bg-white rounded-2xl border border-zinc-200">
            No changes match the selected filter criteria.
          </div>
        )}
      </div>

      {/* Product Shifts: Rising & Declining Products */}
      {productShifts && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-zinc-950">
                Product Performance Shifts
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {productShifts.hasProductHistory
                  ? "Products with the largest revenue shift between equivalent 30-day windows."
                  : "Product trend comparisons require contiguous records across both comparison periods."}
              </p>
            </div>
          </div>

          {productShifts.hasProductHistory && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Rising */}
              <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-zinc-950 flex items-center gap-2">
                    <ArrowUpRight className="w-4 h-4 text-emerald-600" />
                    Top Rising Products
                  </h3>
                  <span className="text-xs text-emerald-600 font-medium">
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
                          <div className="font-semibold text-zinc-900">
                            {p.name}
                          </div>
                          <div className="text-zinc-400 mt-0.5">
                            {formatCurrency(p.currentRevenue, currencyCode)} vs{" "}
                            {formatCurrency(p.previousRevenue, currencyCode)} prior
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-emerald-600 font-semibold">
                            +{formatCurrency(p.diff, currencyCode)}
                          </span>
                          <span className="text-zinc-400 ml-1">
                            {p.pctChange !== null
                              ? `(+${p.pctChange.toFixed(1)}%)`
                              : "(new)"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400 py-4 text-center">
                    No products exhibited revenue growth between periods.
                  </p>
                )}
              </div>

              {/* Top Declining */}
              <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-zinc-950 flex items-center gap-2">
                    <ArrowDownRight className="w-4 h-4 text-rose-600" />
                    Top Declining Products
                  </h3>
                  <span className="text-xs text-rose-600 font-medium">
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
                          <div className="font-semibold text-zinc-900">
                            {p.name}
                          </div>
                          <div className="text-zinc-400 mt-0.5">
                            {formatCurrency(p.currentRevenue, currencyCode)} vs{" "}
                            {formatCurrency(p.previousRevenue, currencyCode)} prior
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-rose-600 font-semibold">
                            {formatCurrency(p.diff, currencyCode)}
                          </span>
                          <span className="text-zinc-400 ml-1">
                            {p.pctChange !== null
                              ? `(${p.pctChange.toFixed(1)}%)`
                              : ""}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400 py-4 text-center">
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
        <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-zinc-200 flex items-center justify-between">
            <h3 className="text-base font-semibold text-zinc-950">
              Top Products by Volume
            </h3>
            <TrendingUp className="w-5 h-5 text-zinc-500" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    Product
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    Revenue
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    Share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {topProductChanges.length > 0 ? (
                  topProductChanges.map((prod, idx) => (
                    <tr key={idx} className="hover:bg-zinc-50/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-zinc-950">
                        {prod.name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-medium text-zinc-950">
                        {formatCurrency(prod.revenue, currencyCode)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-zinc-500">
                        {prod.share.toFixed(1)}%
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-6 py-8 text-center text-zinc-500 text-sm"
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
        <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-zinc-200 flex items-center justify-between">
            <h3 className="text-base font-semibold text-zinc-950">
              Top Customer Accounts
            </h3>
            <AlertCircle className="w-5 h-5 text-zinc-500" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    Revenue
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                    Share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {topCustomerChanges.length > 0 ? (
                  topCustomerChanges.map((cust, idx) => (
                    <tr key={idx} className="hover:bg-zinc-50/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-zinc-950">
                        {cust.name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-medium text-zinc-950">
                        {formatCurrency(cust.revenue, currencyCode)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-zinc-500">
                        {cust.share.toFixed(1)}%
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-6 py-8 text-center text-zinc-500 text-sm"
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
