"use client"

import React from "react"
import { Search, SlidersHorizontal } from "lucide-react"
import type { AutopilotFilters } from "@/lib/autopilot-types"

interface AutopilotFiltersBarProps {
  filters: AutopilotFilters
  onChange: (filters: AutopilotFilters) => void
  totalCount: number
  filteredCount: number
}

export default function AutopilotFiltersBar({
  filters,
  onChange,
  totalCount,
  filteredCount,
}: AutopilotFiltersBarProps) {
  const currentStatus = filters.status || "all"
  const currentPriority = filters.priority || "all"
  const currentDomain = filters.domain || "all"
  const searchQuery = filters.searchQuery || ""

  return (
    <div className="space-y-4 rounded-2xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface p-4 shadow-xs">
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            placeholder="Search actions by title, entity, or domain..."
            value={searchQuery}
            onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-border-default dark:border-border-strong bg-canvas/50 dark:bg-surface/50 text-text-primary dark:text-text-primary placeholder:text-text-muted focus:outline-hidden focus:ring-2 focus:rinring-focus-ring dark:focus:rinring-focus-ring transition"
          />
        </div>

        {/* Counts summary */}
        <div className="text-xs text-text-muted font-mono self-end md:self-center">
          Showing <span className="font-semibold text-text-primary dark:text-text-primary">{filteredCount}</span> of {totalCount} actions
        </div>
      </div>

      {/* Filter Selectors */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border-subtle dark:border-border-strong/60 text-xs">
        <div className="flex items-center gap-1.5 text-text-muted font-medium mr-2">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Filters:</span>
        </div>

        {/* Status Filter */}
        <select
          value={currentStatus}
          onChange={(e) => onChange({ ...filters, status: e.target.value })}
          aria-label="Filter by status"
          className="px-3 py-1.5 rounded-lg border border-border-default dark:border-border-strong bg-canvas dark:bg-surface text-text-primary dark:text-text-primary font-medium focus:outline-hidden"
        >
          <option value="all">All Statuses</option>
          <option value="pending_approval">Pending Approval</option>
          <option value="approved">Approved</option>
          <option value="simulated">Simulated</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>

        {/* Priority Filter */}
        <select
          value={currentPriority}
          onChange={(e) => onChange({ ...filters, priority: e.target.value })}
          aria-label="Filter by priority"
          className="px-3 py-1.5 rounded-lg border border-border-default dark:border-border-strong bg-canvas dark:bg-surface text-text-primary dark:text-text-primary font-medium focus:outline-hidden"
        >
          <option value="all">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        {/* Domain Filter */}
        <select
          value={currentDomain}
          onChange={(e) => onChange({ ...filters, domain: e.target.value })}
          aria-label="Filter by domain"
          className="px-3 py-1.5 rounded-lg border border-border-default dark:border-border-strong bg-canvas dark:bg-surface text-text-primary dark:text-text-primary font-medium focus:outline-hidden"
        >
          <option value="all">All Domains</option>
          <option value="inventory">Inventory</option>
          <option value="supplier">Suppliers</option>
          <option value="expense">Expenses</option>
          <option value="revenue">Revenue</option>
          <option value="customer">Customers</option>
        </select>

        {/* Clear Filters */}
        {(currentStatus !== "all" || currentPriority !== "all" || currentDomain !== "all" || searchQuery.length > 0) && (
          <button
            onClick={() => onChange({ status: "all", priority: "all", domain: "all", searchQuery: "" })}
            className="ml-auto text-xs text-status-danger-text dark:text-status-danger-text hover:underline cursor-pointer"
          >
            Reset Filters
          </button>
        )}
      </div>
    </div>
  )
}
