"use client"

import React, { useState, useMemo } from "react"
import {
  Bot,
  ShieldCheck,
  PlayCircle,
} from "lucide-react"
import type {
  AutopilotActionRecord,
  AutopilotOverview,
  AutopilotFilters,
  AutopilotSimulationParams,
} from "@/lib/autopilot-types"
import AutopilotOverviewCards from "./AutopilotOverviewCards"
import AutopilotFiltersBar from "./AutopilotFiltersBar"
import AutopilotActionCard from "./AutopilotActionCard"
import AutopilotApprovalModal from "./AutopilotApprovalModal"
import AutopilotRejectionModal from "./AutopilotRejectionModal"
import AutopilotSimulationModal from "./AutopilotSimulationModal"
import AutopilotActionDetailDrawer from "./AutopilotActionDetailDrawer"
import EmptyState from "@/components/shared/EmptyState"
import {
  approveAction,
  rejectAction,
  runSimulatedExecution,
  reopenAction,
} from "@/app/autopilot/actions"

interface AutopilotViewProps {
  initialActions: AutopilotActionRecord[]
  overview: AutopilotOverview
  currencyCode?: string
  businessName?: string
}

export default function AutopilotView({
  initialActions,
  overview: initialOverview,
  currencyCode = "USD",
  businessName = "Business",
}: AutopilotViewProps) {
  const [actions, setActions] = useState<AutopilotActionRecord[]>(initialActions)
  const [filters, setFilters] = useState<AutopilotFilters>({
    status: "all",
    priority: "all",
    domain: "all",
    searchQuery: "",
  })

  // Modal & Drawer States
  const [selectedAction, setSelectedAction] = useState<AutopilotActionRecord | null>(null)
  const [approvingAction, setApprovingAction] = useState<AutopilotActionRecord | null>(null)
  const [rejectingAction, setRejectingAction] = useState<AutopilotActionRecord | null>(null)
  const [simulatingAction, setSimulatingAction] = useState<AutopilotActionRecord | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Compute live overview counts from current action state
  const overview: AutopilotOverview = useMemo(() => {
    return {
      totalActions: actions.length,
      pendingApprovalCount: actions.filter((a) => a.status === "pending_approval").length,
      approvedCount: actions.filter((a) => a.status === "approved").length,
      simulatedCount: actions.filter((a) => a.status === "simulated").length,
      rejectedCount: actions.filter((a) => a.status === "rejected").length,
      recentActivity: initialOverview.recentActivity,
    }
  }, [actions, initialOverview.recentActivity])

  // Filter actions
  const filteredActions = useMemo(() => {
    let result = [...actions]

    if (filters.status && filters.status !== "all") {
      result = result.filter((a) => a.status === filters.status)
    }

    if (filters.priority && filters.priority !== "all") {
      result = result.filter((a) => a.priority === filters.priority)
    }

    if (filters.domain && filters.domain !== "all") {
      result = result.filter((a) => a.domain === filters.domain)
    }

    if (filters.searchQuery && filters.searchQuery.trim().length > 0) {
      const q = filters.searchQuery.trim().toLowerCase()
      result = result.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          (a.entityName && a.entityName.toLowerCase().includes(q)) ||
          a.domain.toLowerCase().includes(q)
      )
    }

    return result
  }, [actions, filters])

  // Handlers
  const handleApproveConfirm = async (actionId: string, notes?: string) => {
    setIsSubmitting(true)
    try {
      const res = await approveAction(actionId, notes)
      if (res.success) {
        setActions((prev) =>
          prev.map((a) => (a.id === actionId ? res.data : a))
        )
        setApprovingAction(null)
      } else {
        alert(res.error || "Failed to approve action.")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRejectConfirm = async (actionId: string, reason?: string) => {
    setIsSubmitting(true)
    try {
      const res = await rejectAction(actionId, reason)
      if (res.success) {
        setActions((prev) =>
          prev.map((a) => (a.id === actionId ? res.data : a))
        )
        setRejectingAction(null)
      } else {
        alert(res.error || "Failed to reject action.")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSimulateConfirm = async (
    actionId: string,
    params?: AutopilotSimulationParams
  ) => {
    setIsSubmitting(true)
    try {
      const res = await runSimulatedExecution(actionId, params)
      if (res.success) {
        setActions((prev) =>
          prev.map((a) => (a.id === actionId ? res.data : a))
        )
        setSimulatingAction(null)
        // Automatically open detail drawer to inspect simulation results
        setSelectedAction(res.data)
      } else {
        alert(res.error || "Failed to execute simulation.")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReopen = async (action: AutopilotActionRecord) => {
    setIsSubmitting(true)
    try {
      const res = await reopenAction(action.id)
      if (res.success) {
        setActions((prev) =>
          prev.map((a) => (a.id === action.id ? res.data : a))
        )
      } else {
        alert(res.error || "Failed to reopen action.")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-stone-200 dark:border-stone-800">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              {businessName ? `${businessName} · Action Governance` : "Action Governance"}
            </span>
            <span className="text-xs text-stone-300 dark:text-stone-700">•</span>
            <span className="inline-flex items-center gap-1 text-xs text-sky-700 dark:text-sky-400 font-mono bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 rounded-full border border-sky-200/60 dark:border-sky-800/50">
              <Bot className="w-3 h-3" />
              Autopilot Command Center
            </span>
            <span className="text-xs text-stone-300 dark:text-stone-700">•</span>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 font-mono bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-800/50">
              <ShieldCheck className="w-3 h-3" />
              Safe Simulation Mode
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            Autopilot
          </h1>

          <p className="text-sm text-stone-600 dark:text-stone-400 mt-1 max-w-3xl">
            Governed decision orchestration linking recommendations, decision simulations, and operational evidence.
            Review proposed actions, grant explicit approval, and test outcomes in sandboxed simulations.
          </p>
        </div>

        {/* Safe Sandbox Banner Pill */}
        <div className="flex items-center gap-2 self-start md:self-center shrink-0">
          <div className="px-3.5 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/30 flex items-center gap-2 text-xs text-emerald-900 dark:text-emerald-300">
            <PlayCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                Non-Mutating Execution
              </div>
              <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Live databases & balances are strictly protected
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Overview KPI Cards */}
      <AutopilotOverviewCards overview={overview} />

      {/* Filters Bar */}
      <AutopilotFiltersBar
        filters={filters}
        onChange={setFilters}
        totalCount={actions.length}
        filteredCount={filteredActions.length}
      />

      {/* Action Queue */}
      {filteredActions.length > 0 ? (
        <div className="space-y-4">
          {filteredActions.map((action) => (
            <AutopilotActionCard
              key={action.id}
              action={action}
              currencyCode={currencyCode}
              onSelect={setSelectedAction}
              onApprove={setApprovingAction}
              onReject={setRejectingAction}
              onSimulate={setSimulatingAction}
              onReopen={handleReopen}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title={actions.length === 0 ? "No proposed actions" : "No matching actions"}
          description={
            actions.length === 0
              ? "All active recommendations and operational findings have been processed or none require immediate governance review."
              : "Try adjusting your status, domain, or search filters to see matching actions."
          }
          icon={<Bot className="h-6 w-6 text-stone-500" />}
          ctaLabel={actions.length === 0 ? "Inspect Recommendations" : undefined}
          ctaHref={actions.length === 0 ? "/recommendations" : undefined}
        />
      )}

      {/* Action Detail Drawer */}
      <AutopilotActionDetailDrawer
        action={selectedAction}
        onClose={() => setSelectedAction(null)}
        currencyCode={currencyCode}
      />

      {/* Approval Modal */}
      <AutopilotApprovalModal
        action={approvingAction}
        isOpen={!!approvingAction}
        onClose={() => setApprovingAction(null)}
        onConfirm={handleApproveConfirm}
        isSubmitting={isSubmitting}
      />

      {/* Rejection Modal */}
      <AutopilotRejectionModal
        action={rejectingAction}
        isOpen={!!rejectingAction}
        onClose={() => setRejectingAction(null)}
        onConfirm={handleRejectConfirm}
        isSubmitting={isSubmitting}
      />

      {/* Simulation Modal */}
      <AutopilotSimulationModal
        key={simulatingAction?.id || "sim-modal"}
        action={simulatingAction}
        isOpen={!!simulatingAction}
        onClose={() => setSimulatingAction(null)}
        onConfirm={handleSimulateConfirm}
        isSubmitting={isSubmitting}
      />
    </div>
  )
}
