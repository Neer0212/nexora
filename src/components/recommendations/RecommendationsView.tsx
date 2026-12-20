"use client"

import React, { useState, useTransition, useCallback } from "react"
import type {
  RecommendationRecord,
  RecommendationOverviewMetrics,
  RecommendationFilters,
  RecommendationStatus,
  RecommendationLifecycleEvent,
} from "@/lib/recommendations-types"
import {
  getRecommendations,
  refreshRecommendations,
  updateRecommendationStatus,
  getRecommendationLifecycleHistory,
} from "@/app/recommendations/actions"
import { ACTIVE_RECOMMENDATION_STATUSES, computeRecommendationOverview } from "@/lib/recommendations-persistence"
import { SectionHeader } from "@/components/ui/section-header"
import { ProvenancePill } from "@/components/ui/badge"
import { MetricGrid } from "@/components/ui/metric-grid"
import { MetricCard } from "@/components/ui/metric-card"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { RecommendationFiltersBar } from "./RecommendationFiltersBar"
import { RecommendationCard } from "./RecommendationCard"
import { RecommendationDetailDrawer } from "./RecommendationDetailDrawer"
import {
  RotateCcw,
  Sparkles,
  AlertCircle,
  Info,
} from "lucide-react"

export interface RecommendationsViewProps {
  initialRecommendations: RecommendationRecord[]
  initialOverview?: RecommendationOverviewMetrics
  currencyCode?: string
  initialError?: string | null
}

const DEFAULT_OVERVIEW: RecommendationOverviewMetrics = {
  totalActive: 0,
  criticalCount: 0,
  highCount: 0,
  inProgressCount: 0,
  acceptedCount: 0,
  completedCount: 0,
  needsReviewCount: 0,
}

export default function RecommendationsView({
  initialRecommendations = [],
  initialOverview = DEFAULT_OVERVIEW,
  currencyCode = "USD",
  initialError,
}: RecommendationsViewProps) {
  const [recommendations, setRecommendations] = useState<RecommendationRecord[]>(initialRecommendations)
  const [overview, setOverview] = useState<RecommendationOverviewMetrics>(initialOverview ?? DEFAULT_OVERVIEW)
  const [selectedId, setSelectedId] = useState<string | null>(
    initialRecommendations.length > 0 ? initialRecommendations[0].id : null
  )
  const [isDrawerOpen, setIsDrawerOpen] = useState(true)

  const [filters, setFilters] = useState<RecommendationFilters>({
    status: "active",
    category: "all",
    priority: "all",
    search: "",
  })

  const [errorMessage, setErrorMessage] = useState<string | null>(initialError ?? null)
  const [loadFailed, setLoadFailed] = useState(Boolean(initialError))
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  // Filter recommendations locally for responsive UI
  const filteredRecommendations = recommendations.filter((rec) => {
    // Status filter
    if (filters.status && filters.status !== "all") {
      if (filters.status === "active") {
        if (!ACTIVE_RECOMMENDATION_STATUSES.some((status) => rec.status === status)) {
          return false
        }
      } else if (rec.status !== filters.status) {
        return false
      }
    }

    // Category filter
    if (filters.category && filters.category !== "all") {
      if (rec.category !== filters.category) return false
    }

    // Priority filter
    if (filters.priority && filters.priority !== "all") {
      if (rec.priority !== filters.priority) return false
    }

    // Search query
    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase()
      const match =
        rec.title.toLowerCase().includes(q) ||
        rec.shortDescription.toLowerCase().includes(q) ||
        rec.recommendedAction.toLowerCase().includes(q)
      if (!match) return false
    }

    return true
  })

  const selectedRecommendation = isDrawerOpen
    ? filteredRecommendations.find((r) => r.id === selectedId) ??
      (filteredRecommendations.length > 0 ? filteredRecommendations[0] : null)
    : null

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleRefresh = () => {
    setErrorMessage(null)
    setSuccessMessage(null)

    startTransition(async () => {
      try {
      const res = await refreshRecommendations()
      if (res.success) {
        setLoadFailed(false)
        setRecommendations(res.data.recommendations)
        setOverview(res.data.overview)
        setSuccessMessage("Recommendations re-evaluated against latest operational data.")
      } else {
        setErrorMessage(res.error)
      }
      } catch (err) { setErrorMessage(err instanceof Error ? err.message : "Failed to refresh recommendations.") }
    })
  }

  const handleUpdateStatus = async (
    id: string,
    status: RecommendationStatus,
    notes?: string
  ): Promise<boolean> => {
    setErrorMessage(null)
    setSuccessMessage(null)

    return new Promise((resolve) => {
      startTransition(async () => {
        try {
        const res = await updateRecommendationStatus({
          recommendationId: id,
          newStatus: status,
          notes,
          dismissedReason: status === "dismissed" ? notes : undefined,
          completedNotes: status === "completed" ? notes : undefined,
        })

        if (res.success) {
          setRecommendations((prev) =>
            prev.map((r) => (r.id === res.data.id ? res.data : r))
          )
          setOverview(computeRecommendationOverview(recommendations.map((rec) => rec.id === res.data.id ? res.data : rec)))

          setSuccessMessage(`Recommendation status changed to ${res.data.status.replaceAll("_", " ")}.`)
          resolve(true)
        } else {
          setErrorMessage(res.error)
          resolve(false)
        }
        } catch (err) {
          setErrorMessage(err instanceof Error ? err.message : "Failed to update recommendation.")
          resolve(false)
        }
      })
    })
  }

  const handleFetchHistory = useCallback(async (id: string): Promise<RecommendationLifecycleEvent[]> => {
    const res = await getRecommendationLifecycleHistory(id)
    if (!res.success) throw new Error(res.error)
    return res.data
  }, [])

  const handleRetry = () => {
    startTransition(async () => {
      try {
        const result = await getRecommendations()
        if (!result.success) { setErrorMessage(result.error); return }
        setRecommendations(result.data.recommendations)
        setOverview(result.data.overview)
        setLoadFailed(false)
        setErrorMessage(null)
      } catch (err) { setErrorMessage(err instanceof Error ? err.message : "Failed to load recommendations.") }
    })
  }

  return (
    <div className="space-y-6">
      {/* ── Page Header ──────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between pb-6 border-b border-border-default">
        <SectionHeader
          eyebrow="Decide & Assist"
          title="Operational Recommendations"
          description="Evidence-driven operational suggestions derived deterministically from confirmed sales, inventory, supplier, and expense ledgers."
          badge={
            <ProvenancePill variant="accent">
              Deterministic Engine v1.0.0
            </ProvenancePill>
          }
        />

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 mt-2 sm:mt-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isPending}
            className="flex items-center gap-1.5"
            aria-label="Refresh recommendation engine"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`} />
            <span>{isPending ? "Evaluating..." : "Refresh Engine"}</span>
          </Button>
        </div>
      </div>

      {/* ── Global Alerts ────────────────────────────────────────────────── */}
      {errorMessage && (
        <div
          role="alert"
          aria-live="assertive"
          aria-atomic="true"
          className="flex items-center gap-2.5 rounded-xl border border-status-danger-border bg-status-danger-bg p-4 text-xs font-medium text-status-danger-text shadow-xs"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-status-danger-text" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="flex items-center gap-2.5 rounded-xl border border-status-success-border bg-status-success-bg p-4 text-xs font-medium text-status-success-text shadow-xs"
        >
          <Info className="h-4 w-4 shrink-0 text-status-success-text" />
          <span>{successMessage}</span>
        </div>
      )}

      {loadFailed && <Button onClick={handleRetry} disabled={isPending}>{isPending ? "Loading..." : "Retry loading"}</Button>}

      {!loadFailed && <>
      {/* ── Overview Metric Cards ────────────────────────────────────────── */}
      <MetricGrid columns={4}>
        <MetricCard
          label="Active Recommendations"
          value={overview.totalActive}
          description="Pending review or in progress"
          layout="standard"
        />
        <MetricCard
          label="Critical & High Priority"
          value={overview.criticalCount + overview.highCount}
          detail={`${overview.criticalCount} Critical • ${overview.highCount} High`}
          description="Immediate attention recommended"
          layout="standard"
        />
        <MetricCard
          label="In Progress / Accepted"
          value={overview.inProgressCount + overview.acceptedCount}
          detail={`${overview.inProgressCount} in progress`}
          description="Active execution workflows"
          layout="standard"
        />
        <MetricCard
          label="Completed Actions"
          value={overview.completedCount}
          description="Historical decisions resolved"
          layout="standard"
        />
      </MetricGrid>

      {/* ── Filter Controls Bar ──────────────────────────────────────────── */}
      <RecommendationFiltersBar
        filters={filters}
        onChange={setFilters}
        totalCount={filteredRecommendations.length}
      />

      {/* ── Recommendations Workspace: List & Detail Drawer ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Recommendations List */}
        <div className="lg:col-span-7 space-y-3">
          {filteredRecommendations.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-7 w-7 text-text-secondary" />}
              title="No Recommendations Found"
              description={
                recommendations.length === 0
                  ? "Nexora's deterministic recommendation engine did not detect any rule breaches in your current business data."
                  : "No operational recommendations match your active filter and search criteria."
              }
              ctaLabel={recommendations.length === 0 ? "Re-evaluate Data" : "Clear Filters"}
              onAction={() => {
                if (recommendations.length === 0) {
                  handleRefresh()
                } else {
                  setFilters({ status: "all", category: "all", priority: "all", search: "" })
                }
              }}
            />
          ) : (
            filteredRecommendations.map((rec) => (
              <RecommendationCard
                key={rec.id}
                recommendation={rec}
                isSelected={selectedRecommendation?.id === rec.id}
                onSelect={(id) => {
                  setSelectedId(id)
                  setIsDrawerOpen(true)
                }}
                currencyCode={currencyCode}
              />
            ))
          )}
        </div>

        {/* Right Column: Sticky Detail Inspection Drawer */}
        <div className="lg:col-span-5 sticky top-6">
          <RecommendationDetailDrawer
            key={selectedRecommendation ? `${selectedRecommendation.id}:${selectedRecommendation.status}` : "empty"}
            recommendation={selectedRecommendation}
            onClose={() => setIsDrawerOpen(false)}
            onUpdateStatus={handleUpdateStatus}
            onFetchHistory={handleFetchHistory}
            isUpdating={isPending}
            currencyCode={currencyCode}
          />
        </div>
      </div>
      </>}
    </div>
  )
}
