"use client"

import React from "react"
import {
  TrendingUp,
  TrendingDown,
  Minus,
  ArrowRight,
  Database,
} from "lucide-react"
import type { ChangeRecord } from "@/lib/what-changed-types"
import { formatCurrency } from "@/lib/data-utils"

interface ChangeFeedCardProps {
  change: ChangeRecord
  currencyCode?: string
  onSelect: (change: ChangeRecord) => void
}

export default function ChangeFeedCard({
  change,
  currencyCode = "USD",
  onSelect,
}: ChangeFeedCardProps) {
  const getDomainBadge = (domain: string) => {
    switch (domain) {
      case "revenue":
        return "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50"
      case "inventory":
        return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50"
      case "supplier":
        return "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/50"
      case "expense":
        return "bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/50"
      case "customer":
        return "bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/50"
      default:
        return "bg-stone-50 text-stone-800 border-stone-200 dark:bg-stone-900 dark:text-stone-300 dark:border-stone-800"
    }
  }

  const getSignificanceBadge = (sig: string) => {
    switch (sig) {
      case "high":
        return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50"
      case "medium":
        return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50"
      default:
        return "bg-stone-50 text-stone-600 border-stone-200 dark:bg-stone-900 dark:text-stone-400 dark:border-stone-800"
    }
  }

  const getDirectionPill = () => {
    if (change.direction === "increased" || change.direction === "new") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100/70 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
          <TrendingUp className="w-3.5 h-3.5" />
          {change.percentageDelta !== null ? `+${change.percentageDelta.toFixed(1)}%` : "New Activity"}
        </span>
      )
    }
    if (change.direction === "decreased" || change.direction === "resolved") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100/70 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
          <TrendingDown className="w-3.5 h-3.5" />
          {change.percentageDelta !== null ? `${change.percentageDelta.toFixed(1)}%` : change.direction === "resolved" ? "0 in Window" : "Decreased"}
        </span>
      )
    }
    if (change.direction === "unchanged") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
          <Minus className="w-3 h-3" />
          Unchanged
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400">
        Unavailable
      </span>
    )
  }

  const formatMetricValue = (val: number | null) => {
    if (val === null || val === undefined) return "—"
    if (change.metricId.includes("sales") || change.metricId.includes("expenses") || change.metricId.includes("aov") || change.metricId.includes("returns") || change.metricId.includes("valuation") || change.metricId.includes("spend")) {
      return formatCurrency(val, currencyCode)
    }
    if (change.metricId.includes("rate") || change.metricId.includes("share")) {
      return `${val.toFixed(1)}%`
    }
    return val.toLocaleString()
  }

  return (
    <div
      onClick={() => onSelect(change)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onSelect(change)
        }
      }}
      className="group relative flex flex-col md:flex-row md:items-center justify-between p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/90 shadow-sm hover:shadow-md hover:border-stone-300 dark:hover:border-stone-700 transition-all cursor-pointer gap-4 text-left focus:outline-none focus:ring-2 focus:ring-stone-400 dark:focus:ring-stone-600"
    >
      <div className="flex-1 min-w-0 pr-0 md:pr-4">
        {/* Badges & Meta Header */}
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span
            className={`text-[11px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-md border ${getDomainBadge(
              change.domain
            )}`}
          >
            {change.domain}
          </span>
          <span
            className={`text-[11px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-md border ${getSignificanceBadge(
              change.significance
            )}`}
          >
            {change.significance} significance
          </span>
          {change.entityName && (
            <span className="text-xs text-stone-500 dark:text-stone-400 font-mono truncate max-w-[200px]">
              {change.entityName}
            </span>
          )}
        </div>

        {/* Change Title */}
        <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
          {change.title}
        </h3>

        {/* Summary Description */}
        <p className="text-sm text-stone-600 dark:text-stone-400 mt-1 line-clamp-2">
          {change.summary}
        </p>

        {/* Provenance & Evidence Hint */}
        <div className="flex items-center gap-3 mt-3 text-xs text-stone-500 dark:text-stone-400">
          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
            <Database className="w-3 h-3 text-stone-400" />
            {change.sourceProvenance}
          </span>
          <span>•</span>
          <span>{change.evidence.length} evidence point{change.evidence.length > 1 ? "s" : ""}</span>
          {change.relatedChangeIds && change.relatedChangeIds.length > 0 && (
            <>
              <span>•</span>
              <span className="text-blue-600 dark:text-blue-400 font-medium">
                {change.relatedChangeIds.length} related observation{change.relatedChangeIds.length > 1 ? "s" : ""}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Comparison Metrics Panel */}
      <div className="flex items-center justify-between md:justify-end gap-5 pt-3 md:pt-0 border-t md:border-t-0 border-stone-100 dark:border-stone-800">
        <div className="flex items-baseline gap-3 text-right">
          <div>
            <div className="text-[10px] uppercase font-semibold text-stone-400 dark:text-stone-500">
              Prior Window
            </div>
            <div className="text-xs font-mono text-stone-500 dark:text-stone-400">
              {formatMetricValue(change.previousValue)}
            </div>
          </div>

          <ArrowRight className="w-3.5 h-3.5 text-stone-300 dark:text-stone-600 self-center" />

          <div>
            <div className="text-[10px] uppercase font-semibold text-stone-400 dark:text-stone-500">
              Current Window
            </div>
            <div className="text-sm font-semibold font-mono text-stone-900 dark:text-stone-100">
              {formatMetricValue(change.currentValue)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {getDirectionPill()}

          <div
            className="p-1.5 rounded-lg text-stone-400 group-hover:text-stone-700 dark:group-hover:text-stone-200 transition-colors"
            title="Inspect change details"
          >
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>
      </div>
    </div>
  )
}
