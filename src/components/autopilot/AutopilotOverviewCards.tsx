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
      <div className="p-4 sm:p-5 rounded-2xl border border-status-warning-border/70 dark:border-status-warning-border/50 bg-status-warning-bg/40 dark:bg-status-warning-bg/20 shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold text-status-warning-text dark:text-status-warning-text mb-1">
          <span>Pending Approval</span>
          <Clock className="w-4 h-4 text-status-warning-text dark:text-status-warning-text" />
        </div>
        <div className="text-2xl sm:text-3xl font-bold font-mono text-status-warning-text dark:text-status-warning-text">
          {overview.pendingApprovalCount}
        </div>
        <div className="text-[11px] text-status-warning-text/90 dark:text-status-warning-text mt-1">
          Awaiting authorized decision
        </div>
      </div>

      {/* Approved (Ready to Simulate) */}
      <div className="p-4 sm:p-5 rounded-2xl border border-status-info-border/70 dark:border-status-info-border/50 bg-status-info-bg/40 dark:bg-status-info-bg/20 shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold text-status-info-text dark:text-status-info-text mb-1">
          <span>Approved</span>
          <CheckCircle2 className="w-4 h-4 text-status-info-text dark:text-status-info-text" />
        </div>
        <div className="text-2xl sm:text-3xl font-bold font-mono text-status-info-text dark:text-status-info-text">
          {overview.approvedCount}
        </div>
        <div className="text-[11px] text-status-info-text/90 dark:text-status-info-text mt-1">
          Ready for safe simulation
        </div>
      </div>

      {/* Simulated (Executed safely) */}
      <div className="p-4 sm:p-5 rounded-2xl border border-status-success-border/70 dark:border-status-success-border/50 bg-status-success-bg/40 dark:bg-status-success-bg/20 shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold text-status-success-text dark:text-status-success-text mb-1">
          <span>Simulated</span>
          <PlayCircle className="w-4 h-4 text-status-success-text dark:text-status-success-text" />
        </div>
        <div className="text-2xl sm:text-3xl font-bold font-mono text-status-success-text dark:text-status-success-text">
          {overview.simulatedCount}
        </div>
        <div className="text-[11px] text-status-success-text/90 dark:text-status-success-text mt-1">
          Executed in sandbox
        </div>
      </div>

      {/* Rejected / Cancelled */}
      <div className="p-4 sm:p-5 rounded-2xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold text-text-secondary dark:text-text-primary mb-1">
          <span>Rejected / Closed</span>
          <XCircle className="w-4 h-4 text-text-muted" />
        </div>
        <div className="text-2xl sm:text-3xl font-bold font-mono text-text-primary dark:text-text-primary">
          {overview.rejectedCount}
        </div>
        <div className="text-[11px] text-text-muted mt-1">
          Dismissed with audit reason
        </div>
      </div>
    </div>
  )
}
