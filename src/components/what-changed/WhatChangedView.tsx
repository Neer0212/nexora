"use client"

import React, { useState, useMemo } from "react"
import {
  Activity,
  Calendar,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  ShieldCheck,
} from "lucide-react"
import type {
  ChangeRecord,
  WhatChangedOverview,
  WhatChangedFilterState,
  RelatedChangeAssociation,
} from "@/lib/what-changed-types"
import ChangeFeedCard from "./ChangeFeedCard"
import WhatChangedFilters from "./WhatChangedFilters"
import ChangeDetailDrawer from "./ChangeDetailDrawer"
import EmptyState from "@/components/shared/EmptyState"

interface WhatChangedViewProps {
  initialChanges: ChangeRecord[]
  overview: WhatChangedOverview
  relatedObservations: RelatedChangeAssociation[]
  currencyCode?: string
  businessName?: string
}

export default function WhatChangedView({
  initialChanges,
  overview,
  relatedObservations,
  currencyCode = "USD",
  businessName = "Business",
}: WhatChangedViewProps) {
  const [selectedChange, setSelectedChange] = useState<ChangeRecord | null>(null)
  const [filters, setFilters] = useState<WhatChangedFilterState>({
    domain: "all",
    direction: "all",
    significance: "all",
    searchQuery: "",
  })

  // Filter changes
  const filteredChanges = useMemo(() => {
    let result = [...initialChanges]

    if (filters.domain && filters.domain !== "all") {
      result = result.filter((c) => c.domain === filters.domain)
    }

    if (filters.direction && filters.direction !== "all") {
      result = result.filter((c) => c.direction === filters.direction)
    }

    if (filters.significance && filters.significance !== "all") {
      result = result.filter((c) => c.significance === filters.significance)
    }

    if (filters.searchQuery && filters.searchQuery.trim().length > 0) {
      const q = filters.searchQuery.trim().toLowerCase()
      result = result.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.summary.toLowerCase().includes(q) ||
          (c.entityName && c.entityName.toLowerCase().includes(q)) ||
          c.domain.toLowerCase().includes(q)
      )
    }

    return result
  }, [initialChanges, filters])

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border-default dark:border-border-strong">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted dark:text-text-primary">
              {businessName ? `${businessName} · Operational Intelligence` : "Operational Intelligence"}
            </span>
            <span className="text-xs text-text-muted dark:text-text-secondary">•</span>
            <span className="inline-flex items-center gap-1 text-xs text-status-success-text dark:text-status-success-text font-mono bg-status-success-bg dark:bg-status-success-bg/40 px-2 py-0.5 rounded-full border border-status-success-border/60 dark:border-status-success-border/50">
              <ShieldCheck className="w-3 h-3" />
              Verified Calculations
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary dark:text-text-primary">
            What Changed
          </h1>

          <p className="text-sm text-text-secondary dark:text-text-primary mt-1 max-w-2xl">
            Evidence-first variance analysis tracking business performance across revenue, inventory,
            suppliers, expenditures, and customer accounts.
          </p>
        </div>

        {/* Comparison Period Indicator */}
        <div className="flex items-center gap-2 self-start md:self-center">
          <div className="px-3.5 py-2 rounded-xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface shadow-xs flex items-center gap-2 text-xs">
            <Calendar className="w-4 h-4 text-text-muted" />
            <div>
              <div className="text-[10px] text-text-muted font-semibold uppercase tracking-wider">
                Current Comparison Period
              </div>
              <div className="font-mono font-medium text-text-primary dark:text-text-primary">
                {overview.currentWindow.start} to {overview.currentWindow.end}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Summary KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Findings */}
        <div className="p-4 sm:p-5 rounded-2xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-text-muted mb-1">
            <span>Verified Findings</span>
            <Activity className="w-4 h-4 text-text-muted" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-text-primary dark:text-text-primary">
            {overview.totalChanges}
          </div>
          <div className="text-[11px] text-text-muted mt-1">
            Deterministic operational changes
          </div>
        </div>

        {/* High Significance */}
        <div className="p-4 sm:p-5 rounded-2xl border border-status-danger-border dark:border-status-danger-border/60 bg-status-danger-bg/30 dark:bg-status-danger-bg/20 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-status-danger-text dark:text-status-danger-text mb-1">
            <span>High Significance</span>
            <AlertCircle className="w-4 h-4 text-status-danger-text" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-status-danger-text dark:text-status-danger-text">
            {overview.highSignificanceCount}
          </div>
          <div className="text-[11px] text-status-danger-text/80 dark:text-status-danger-text mt-1">
            Material shifts requiring review
          </div>
        </div>

        {/* Increases */}
        <div className="p-4 sm:p-5 rounded-2xl border border-status-success-border dark:border-status-success-border/60 bg-status-success-bg/30 dark:bg-status-success-bg/20 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-status-success-text dark:text-status-success-text mb-1">
            <span>Increases / New</span>
            <TrendingUp className="w-4 h-4 text-status-success-text" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-status-success-text dark:text-status-success-text">
            {overview.increasesCount}
          </div>
          <div className="text-[11px] text-status-success-text/80 dark:text-status-success-text mt-1">
            Positive period expansions
          </div>
        </div>

        {/* Decreases */}
        <div className="p-4 sm:p-5 rounded-2xl border border-status-warning-border dark:border-status-warning-border/60 bg-status-warning-bg/30 dark:bg-status-warning-bg/20 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-status-warning-text dark:text-status-warning-text mb-1">
            <span>Decreases</span>
            <TrendingDown className="w-4 h-4 text-status-warning-text" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-status-warning-text dark:text-status-warning-text">
            {overview.decreasesCount}
          </div>
          <div className="text-[11px] text-status-warning-text/80 dark:text-status-warning-text mt-1">
            Contractions & zero balances
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <WhatChangedFilters
        filters={filters}
        onChange={setFilters}
        totalCount={initialChanges.length}
        filteredCount={filteredChanges.length}
      />

      {/* Change Feed */}
      {filteredChanges.length > 0 ? (
        <div className="space-y-3">
          {filteredChanges.map((change) => (
            <ChangeFeedCard
              key={change.id}
              change={change}
              currencyCode={currencyCode}
              onSelect={setSelectedChange}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title={initialChanges.length === 0 ? "No changes detected" : "No matching changes"}
          description={
            initialChanges.length === 0
              ? "Connect operational order, inventory, and expense data to detect verified period variances."
              : "Try adjusting your filters or search terms to see operational findings."
          }
          icon={<Activity className="h-6 w-6 text-text-muted" />}
          ctaLabel={initialChanges.length === 0 ? "Connect Data" : undefined}
          ctaHref={initialChanges.length === 0 ? "/data-hub" : undefined}
        />
      )}

      {/* Detail Drawer */}
      <ChangeDetailDrawer
        change={selectedChange}
        onClose={() => setSelectedChange(null)}
        currencyCode={currencyCode}
        relatedObservations={relatedObservations}
      />
    </div>
  )
}
