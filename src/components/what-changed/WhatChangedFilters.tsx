"use client"

import React from "react"
import { Search, X } from "lucide-react"
import type {
  ChangeDomain,
  ChangeDirection,
  ChangeSignificance,
  WhatChangedFilterState,
} from "@/lib/what-changed-types"

interface WhatChangedFiltersProps {
  filters: WhatChangedFilterState
  onChange: (filters: WhatChangedFilterState) => void
  totalCount: number
  filteredCount: number
}

const DOMAIN_OPTIONS: { label: string; value: ChangeDomain | "all" }[] = [
  { label: "All Domains", value: "all" },
  { label: "Revenue", value: "revenue" },
  { label: "Inventory", value: "inventory" },
  { label: "Suppliers", value: "supplier" },
  { label: "Expenses", value: "expense" },
  { label: "Customers", value: "customer" },
]

const DIRECTION_OPTIONS: { label: string; value: ChangeDirection | "all" }[] = [
  { label: "All Directions", value: "all" },
  { label: "Increases", value: "increased" },
  { label: "Decreases", value: "decreased" },
  { label: "New Activity", value: "new" },
  { label: "Zero in Window", value: "resolved" },
  { label: "Unchanged", value: "unchanged" },
]

const SIGNIFICANCE_OPTIONS: { label: string; value: ChangeSignificance | "all" }[] = [
  { label: "All Significance", value: "all" },
  { label: "High", value: "high" },
  { label: "Medium", value: "medium" },
  { label: "Low", value: "low" },
]

export default function WhatChangedFilters({
  filters,
  onChange,
  totalCount,
  filteredCount,
}: WhatChangedFiltersProps) {
  const hasActiveFilters =
    (filters.domain && filters.domain !== "all") ||
    (filters.direction && filters.direction !== "all") ||
    (filters.significance && filters.significance !== "all") ||
    (filters.searchQuery && filters.searchQuery.trim().length > 0)

  const handleClear = () => {
    onChange({
      domain: "all",
      direction: "all",
      significance: "all",
      searchQuery: "",
    })
  }

  return (
    <div className="space-y-4">
      {/* Search and Dropdowns Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.searchQuery || ""}
            onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
            placeholder="Search changes by title, metric, or entity..."
            aria-label="Search operational changes"
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface text-text-primary dark:text-text-primary placeholder-stone-400 focus:outline-none focus:ring-2 focus:rinring-focus-ring dark:focus:rinring-focus-ring transition-all"
          />
          {filters.searchQuery && (
            <button
              onClick={() => onChange({ ...filters, searchQuery: "" })}
              aria-label="Clear search input"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary dark:hover:text-text-primary"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Direction Select */}
        <div className="w-full sm:w-auto">
          <select
            value={filters.direction || "all"}
            onChange={(e) =>
              onChange({ ...filters, direction: e.target.value as ChangeDirection | "all" })
            }
            aria-label="Filter by change direction"
            className="w-full sm:w-auto px-3.5 py-2 text-sm rounded-xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface text-text-secondary dark:text-text-primary focus:outline-none focus:ring-2 focus:rinring-focus-ring dark:focus:rinring-focus-ring cursor-pointer"
          >
            {DIRECTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Significance Select */}
        <div className="w-full sm:w-auto">
          <select
            value={filters.significance || "all"}
            onChange={(e) =>
              onChange({ ...filters, significance: e.target.value as ChangeSignificance | "all" })
            }
            aria-label="Filter by significance level"
            className="w-full sm:w-auto px-3.5 py-2 text-sm rounded-xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface text-text-secondary dark:text-text-primary focus:outline-none focus:ring-2 focus:rinring-focus-ring dark:focus:rinring-focus-ring cursor-pointer"
          >
            {SIGNIFICANCE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Reset Filter Button */}
        {hasActiveFilters && (
          <button
            onClick={handleClear}
            className="px-3 py-2 text-xs font-medium text-text-secondary dark:text-text-primary hover:text-text-primary dark:hover:text-text-primary rounded-xl border border-border-default dark:border-border-strong hover:bg-surface-subtle dark:hover:bg-surface transition-colors inline-flex items-center justify-center gap-1.5 self-center"
          >
            <X className="w-3.5 h-3.5" />
            Clear
          </button>
        )}
      </div>

      {/* Domain Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {DOMAIN_OPTIONS.map((opt) => {
          const isActive = (filters.domain || "all") === opt.value
          return (
            <button
              key={opt.value}
              onClick={() => onChange({ ...filters, domain: opt.value })}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full border transition-all whitespace-nowrap ${
                isActive
                  ? "bg-surface-inverse text-text-inverse border-border-strong dark:bg-surface dark:text-text-primary dark:border-border-subtle shadow-sm"
                  : "bg-surface dark:bg-surface text-text-secondary dark:text-text-primary border-border-default dark:border-border-strong hover:border-border-strong dark:hover:border-border-strong hover:bg-canvas dark:hover:bg-surface/50"
              }`}
            >
              {opt.label}
            </button>
          )
        })}

        <div className="ml-auto text-xs font-mono text-text-muted whitespace-nowrap pl-2">
          Showing {filteredCount} of {totalCount} findings
        </div>
      </div>
    </div>
  )
}
