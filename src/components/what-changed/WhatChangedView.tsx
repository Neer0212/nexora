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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-stone-200 dark:border-stone-800">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              {businessName ? `${businessName} · Operational Intelligence` : "Operational Intelligence"}
            </span>
            <span className="text-xs text-stone-300 dark:text-stone-700">•</span>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 font-mono bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-800/50">
              <ShieldCheck className="w-3 h-3" />
              Verified Calculations
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            What Changed
          </h1>

          <p className="text-sm text-stone-600 dark:text-stone-400 mt-1 max-w-2xl">
            Evidence-first variance analysis tracking business performance across revenue, inventory,
            suppliers, expenditures, and customer accounts.
          </p>
        </div>

        {/* Comparison Period Indicator */}
        <div className="flex items-center gap-2 self-start md:self-center">
          <div className="px-3.5 py-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xs flex items-center gap-2 text-xs">
            <Calendar className="w-4 h-4 text-stone-400" />
            <div>
              <div className="text-[10px] text-stone-400 font-semibold uppercase tracking-wider">
                Current Comparison Period
              </div>
              <div className="font-mono font-medium text-stone-800 dark:text-stone-200">
                {overview.currentWindow.start} to {overview.currentWindow.end}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Summary KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Findings */}
        <div className="p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-stone-500 mb-1">
            <span>Verified Findings</span>
            <Activity className="w-4 h-4 text-stone-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-stone-900 dark:text-stone-100">
            {overview.totalChanges}
          </div>
          <div className="text-[11px] text-stone-400 mt-1">
            Deterministic operational changes
          </div>
        </div>

        {/* High Significance */}
        <div className="p-4 sm:p-5 rounded-2xl border border-rose-100 dark:border-rose-950/60 bg-rose-50/30 dark:bg-rose-950/20 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-rose-800 dark:text-rose-300 mb-1">
            <span>High Significance</span>
            <AlertCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-rose-900 dark:text-rose-100">
            {overview.highSignificanceCount}
          </div>
          <div className="text-[11px] text-rose-600/80 dark:text-rose-400 mt-1">
            Material shifts requiring review
          </div>
        </div>

        {/* Increases */}
        <div className="p-4 sm:p-5 rounded-2xl border border-emerald-100 dark:border-emerald-950/60 bg-emerald-50/30 dark:bg-emerald-950/20 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800 dark:text-emerald-300 mb-1">
            <span>Increases / New</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-emerald-900 dark:text-emerald-100">
            {overview.increasesCount}
          </div>
          <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400 mt-1">
            Positive period expansions
          </div>
        </div>

        {/* Decreases */}
        <div className="p-4 sm:p-5 rounded-2xl border border-amber-100 dark:border-amber-950/60 bg-amber-50/30 dark:bg-amber-950/20 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-amber-800 dark:text-amber-300 mb-1">
            <span>Decreases</span>
            <TrendingDown className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-amber-900 dark:text-amber-100">
            {overview.decreasesCount}
          </div>
          <div className="text-[11px] text-amber-600/80 dark:text-amber-400 mt-1">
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
          icon={<Activity className="h-6 w-6 text-stone-500" />}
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
