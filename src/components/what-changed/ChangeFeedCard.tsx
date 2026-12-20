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
        return "bg-status-success-bg text-status-success-text border-status-success-border dark:bg-status-success-bg/40 dark:text-status-success-text dark:border-status-success-border/50"
      case "inventory":
        return "bg-status-warning-bg text-status-warning-text border-status-warning-border dark:bg-status-warning-bg/40 dark:text-status-warning-text dark:border-status-warning-border/50"
      case "supplier":
        return "bg-brand-wash text-brand-link border-status-info-border dark:bg-brand-action-hover/40 dark:text-status-info-text dark:border-brand-terracotta/50"
      case "expense":
        return "bg-status-info-bg text-status-info-text border-status-info-border dark:bg-status-info-bg/40 dark:text-status-info-text dark:border-status-info-border/50"
      case "customer":
        return "bg-status-info-bg text-status-info-text border-status-info-border dark:bg-status-info-bg/40 dark:text-status-info-text dark:border-status-info-border/50"
      default:
        return "bg-canvas text-text-primary border-border-default dark:bg-surface dark:text-text-primary dark:border-border-strong"
    }
  }

  const getSignificanceBadge = (sig: string) => {
    switch (sig) {
      case "high":
        return "bg-status-danger-bg text-status-danger-text border-status-danger-border dark:bg-status-danger-bg/40 dark:text-status-danger-text dark:border-status-danger-border/50"
      case "medium":
        return "bg-status-warning-bg text-status-warning-text border-status-warning-border dark:bg-status-warning-bg/40 dark:text-status-warning-text dark:border-status-warning-border/50"
      default:
        return "bg-canvas text-text-secondary border-border-default dark:bg-surface dark:text-text-primary dark:border-border-strong"
    }
  }

  const getDirectionPill = () => {
    if (change.direction === "increased" || change.direction === "new") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-status-success-bg/70 text-status-success-text dark:bg-status-success-bg/50 dark:text-status-success-text">
          <TrendingUp className="w-3.5 h-3.5" />
          {change.percentageDelta !== null ? `+${change.percentageDelta.toFixed(1)}%` : "New Activity"}
        </span>
      )
    }
    if (change.direction === "decreased" || change.direction === "resolved") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-status-warning-bg/70 text-status-warning-text dark:bg-status-warning-bg/50 dark:text-status-warning-text">
          <TrendingDown className="w-3.5 h-3.5" />
          {change.percentageDelta !== null ? `${change.percentageDelta.toFixed(1)}%` : change.direction === "resolved" ? "0 in Window" : "Decreased"}
        </span>
      )
    }
    if (change.direction === "unchanged") {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-surface-subtle text-text-secondary dark:bg-surface dark:text-text-primary">
          <Minus className="w-3 h-3" />
          Unchanged
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-surface-subtle text-text-muted dark:bg-surface dark:text-text-primary">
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
      className="group relative flex flex-col md:flex-row md:items-center justify-between p-4 sm:p-5 rounded-2xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface/90 shadow-sm hover:shadow-md hover:border-border-strong dark:hover:border-border-strong transition-all cursor-pointer gap-4 text-left focus:outline-none focus:ring-2 focus:rinring-focus-ring dark:focus:rinring-focus-ring"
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
            <span className="text-xs text-text-muted dark:text-text-primary font-mono truncate max-w-[200px]">
              {change.entityName}
            </span>
          )}
        </div>

        {/* Change Title */}
        <h3 className="text-base font-semibold text-text-primary dark:text-text-primary group-hover:text-brand-link dark:group-hover:text-status-info-text transition-colors">
          {change.title}
        </h3>

        {/* Summary Description */}
        <p className="text-sm text-text-secondary dark:text-text-primary mt-1 line-clamp-2">
          {change.summary}
        </p>

        {/* Provenance & Evidence Hint */}
        <div className="flex items-center gap-3 mt-3 text-xs text-text-muted dark:text-text-primary">
          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
            <Database className="w-3 h-3 text-text-muted" />
            {change.sourceProvenance}
          </span>
          <span>•</span>
          <span>{change.evidence.length} evidence point{change.evidence.length > 1 ? "s" : ""}</span>
          {change.relatedChangeIds && change.relatedChangeIds.length > 0 && (
            <>
              <span>•</span>
              <span className="text-brand-link dark:text-status-info-text font-medium">
                {change.relatedChangeIds.length} related observation{change.relatedChangeIds.length > 1 ? "s" : ""}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Comparison Metrics Panel */}
      <div className="flex items-center justify-between md:justify-end gap-5 pt-3 md:pt-0 border-t md:border-t-0 border-border-subtle dark:border-border-strong">
        <div className="flex items-baseline gap-3 text-right">
          <div>
            <div className="text-[10px] uppercase font-semibold text-text-muted dark:text-text-primary">
              Prior Window
            </div>
            <div className="text-xs font-mono text-text-muted dark:text-text-primary">
              {formatMetricValue(change.previousValue)}
            </div>
          </div>

          <ArrowRight className="w-3.5 h-3.5 text-text-muted dark:text-text-secondary self-center" />

          <div>
            <div className="text-[10px] uppercase font-semibold text-text-muted dark:text-text-primary">
              Current Window
            </div>
            <div className="text-sm font-semibold font-mono text-text-primary dark:text-text-primary">
              {formatMetricValue(change.currentValue)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {getDirectionPill()}

          <div
            className="p-1.5 rounded-lg text-text-muted group-hover:text-text-secondary dark:group-hover:text-text-primary transition-colors"
            title="Inspect change details"
          >
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>
      </div>
    </div>
  )
}
