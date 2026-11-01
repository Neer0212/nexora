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
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.searchQuery || ""}
            onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
            placeholder="Search changes by title, metric, or entity..."
            aria-label="Search operational changes"
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400 dark:focus:ring-stone-600 transition-all"
          />
          {filters.searchQuery && (
            <button
              onClick={() => onChange({ ...filters, searchQuery: "" })}
              aria-label="Clear search input"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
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
            className="w-full sm:w-auto px-3.5 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-2 focus:ring-stone-400 dark:focus:ring-stone-600 cursor-pointer"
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
            className="w-full sm:w-auto px-3.5 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-2 focus:ring-stone-400 dark:focus:ring-stone-600 cursor-pointer"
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
            className="px-3 py-2 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors inline-flex items-center justify-center gap-1.5 self-center"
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
                  ? "bg-stone-900 text-white border-stone-900 dark:bg-stone-100 dark:text-stone-900 dark:border-stone-100 shadow-sm"
                  : "bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-400 border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800/50"
              }`}
            >
              {opt.label}
            </button>
          )
        })}

        <div className="ml-auto text-xs font-mono text-stone-400 whitespace-nowrap pl-2">
          Showing {filteredCount} of {totalCount} findings
        </div>
      </div>
    </div>
  )
}
