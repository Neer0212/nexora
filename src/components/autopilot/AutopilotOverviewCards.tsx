"use client"

import React from "react"
import {
  Clock,
  CheckCircle2,
  PlayCircle,
  XCircle,
} from "lucide-react"
import type { AutopilotOverview } from "@/lib/autopilot-types"

interface AutopilotOverviewCardsProps {
  overview: AutopilotOverview
}

export default function AutopilotOverviewCards({ overview }: AutopilotOverviewCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Pending Approval */}
      <div className="p-4 sm:p-5 rounded-2xl border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold text-amber-900 dark:text-amber-200 mb-1">
          <span>Pending Approval</span>
          <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
        </div>
        <div className="text-2xl sm:text-3xl font-bold font-mono text-amber-950 dark:text-amber-100">
          {overview.pendingApprovalCount}
        </div>
        <div className="text-[11px] text-amber-700/90 dark:text-amber-400 mt-1">
          Awaiting authorized decision
        </div>
      </div>

      {/* Approved (Ready to Simulate) */}
      <div className="p-4 sm:p-5 rounded-2xl border border-sky-200/70 dark:border-sky-900/50 bg-sky-50/40 dark:bg-sky-950/20 shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold text-sky-900 dark:text-sky-200 mb-1">
          <span>Approved</span>
          <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
        </div>
        <div className="text-2xl sm:text-3xl font-bold font-mono text-sky-950 dark:text-sky-100">
          {overview.approvedCount}
        </div>
        <div className="text-[11px] text-sky-700/90 dark:text-sky-400 mt-1">
          Ready for safe simulation
        </div>
      </div>

      {/* Simulated (Executed safely) */}
      <div className="p-4 sm:p-5 rounded-2xl border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold text-emerald-900 dark:text-emerald-200 mb-1">
          <span>Simulated</span>
          <PlayCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div className="text-2xl sm:text-3xl font-bold font-mono text-emerald-950 dark:text-emerald-100">
          {overview.simulatedCount}
        </div>
        <div className="text-[11px] text-emerald-700/90 dark:text-emerald-400 mt-1">
          Executed in sandbox
        </div>
      </div>

      {/* Rejected / Cancelled */}
      <div className="p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
          <span>Rejected / Closed</span>
          <XCircle className="w-4 h-4 text-stone-400" />
        </div>
        <div className="text-2xl sm:text-3xl font-bold font-mono text-stone-900 dark:text-stone-100">
          {overview.rejectedCount}
        </div>
        <div className="text-[11px] text-stone-400 mt-1">
          Dismissed with audit reason
        </div>
      </div>
    </div>
  )
}
