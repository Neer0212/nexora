"use client"

import React from "react"
import type {
  RecommendationCategory,
  RecommendationPriority,
  RecommendationStatus,
  RecommendationFilters,
} from "@/lib/recommendations-types"
import { Search } from "lucide-react"

export interface RecommendationFiltersBarProps {
  filters: RecommendationFilters
  onChange: (updated: RecommendationFilters) => void
  totalCount: number
}

const STATUS_OPTIONS: Array<{ label: string; value: RecommendationStatus | "all" | "active" }> = [
  { label: "Active", value: "active" },
  { label: "All", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "New (Legacy)", value: "new" },
  { label: "Reviewed (Legacy)", value: "reviewed" },
  { label: "In Progress", value: "in_progress" },
  { label: "Accepted", value: "accepted" },
  { label: "Completed", value: "completed" },
  { label: "Dismissed", value: "dismissed" },
  { label: "Expired", value: "expired" },
]

const CATEGORY_OPTIONS: Array<{ label: string; value: RecommendationCategory | "all" }> = [
  { label: "All Categories", value: "all" },
  { label: "Revenue", value: "revenue" },
  { label: "Inventory", value: "inventory" },
  { label: "Suppliers", value: "supplier" },
  { label: "Expenses", value: "expense" },
  { label: "Customers", value: "customer" },
  { label: "Operations", value: "operations" },
  { label: "Pricing", value: "pricing" },
  { label: "Marketing", value: "marketing" },
  { label: "Staffing", value: "staffing" },
]

const PRIORITY_OPTIONS: Array<{ label: string; value: RecommendationPriority | "all" }> = [
  { label: "All Priorities", value: "all" },
  { label: "Critical", value: "critical" },
  { label: "High", value: "high" },
  { label: "Medium", value: "medium" },
  { label: "Low", value: "low" },
]

export function RecommendationFiltersBar({
  filters,
  onChange,
  totalCount,
}: RecommendationFiltersBarProps) {
  const activeStatus = filters.status || "active"
  const activeCategory = filters.category || "all"
  const activePriority = filters.priority || "all"

  return (
    <div className="space-y-3 pb-2">
      {/* ── Status Tabs ────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default pb-2">
        <div className="flex flex-wrap items-center gap-1">
          {STATUS_OPTIONS.map((opt) => {
            const isActive = activeStatus === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...filters, status: opt.value })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  isActive
                    ? "bg-surface-inverse text-text-inverse shadow-xs"
                    : "text-text-secondary hover:text-text-primary hover:bg-surface-subtle/60"
                }`}
                aria-pressed={isActive}
              >
                {opt.label}
              </button>
            )
          })}
        </div>

        <span className="text-xs text-text-secondary font-medium">
          {totalCount} recommendation{totalCount === 1 ? "" : "s"} shown
        </span>
      </div>

      {/* ── Secondary Controls: Categories, Priorities, Search ─────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Category Selector */}
          <select
            id="rec-category-filter"
            value={activeCategory}
            onChange={(e) =>
              onChange({
                ...filters,
                category: e.target.value as RecommendationCategory | "all",
              })
            }
            className="rounded-lg border border-border-default bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary outline-none focus:ring-1 focus:ring-focus-ring cursor-pointer"
            aria-label="Filter by category"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* Priority Selector */}
          <select
            id="rec-priority-filter"
            value={activePriority}
            onChange={(e) =>
              onChange({
                ...filters,
                priority: e.target.value as RecommendationPriority | "all",
              })
            }
            className="rounded-lg border border-border-default bg-surface px-2.5 py-1.5 text-xs font-medium text-text-primary outline-none focus:ring-1 focus:ring-focus-ring cursor-pointer"
            aria-label="Filter by priority"
          >
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Text Search */}
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-text-secondary pointer-events-none" />
          <input
            type="text"
            placeholder="Search recommendations..."
            value={filters.search || ""}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            className="w-full rounded-lg border border-border-default bg-surface pl-8 pr-3 py-1.5 text-xs text-text-primary placeholder:text-text-secondary/60 outline-none focus:ring-1 focus:ring-focus-ring"
            aria-label="Search recommendations"
          />
        </div>
      </div>
    </div>
  )
}
