"use client"

import React from "react"
import Link from "next/link"
import {
  Boxes,
  Building2,
  DollarSign,
  TrendingDown,
  Users,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Clock,
  PlayCircle,
  XCircle,
  SlidersHorizontal,
  History,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import type { AutopilotActionRecord } from "@/lib/autopilot-types"

interface AutopilotActionCardProps {
  action: AutopilotActionRecord
  currencyCode?: string
  onSelect: (action: AutopilotActionRecord) => void
  onApprove: (action: AutopilotActionRecord) => void
  onReject: (action: AutopilotActionRecord) => void
  onSimulate: (action: AutopilotActionRecord) => void
  onReopen: (action: AutopilotActionRecord) => void
}

function getDomainIcon(domain: AutopilotActionRecord["domain"]) {
  switch (domain) {
    case "inventory":
      return <Boxes className="w-3.5 h-3.5" />
    case "supplier":
      return <Building2 className="w-3.5 h-3.5" />
    case "revenue":
      return <DollarSign className="w-3.5 h-3.5" />
    case "expense":
      return <TrendingDown className="w-3.5 h-3.5" />
    case "customer":
      return <Users className="w-3.5 h-3.5" />
    default:
      return <Sparkles className="w-3.5 h-3.5" />
  }
}

function getPriorityBadge(priority: AutopilotActionRecord["priority"]) {
  switch (priority) {
    case "critical":
      return (
        <Badge variant="danger" className="uppercase text-[10px] tracking-wider font-semibold">
          Critical
        </Badge>
      )
    case "high":
      return (
        <Badge variant="warning" className="uppercase text-[10px] tracking-wider font-semibold">
          High
        </Badge>
      )
    case "medium":
      return (
        <Badge variant="neutral" className="uppercase text-[10px] tracking-wider font-semibold">
          Medium
        </Badge>
      )
    default:
      return (
        <Badge variant="neutral" className="uppercase text-[10px] tracking-wider text-text-muted">
          Low
        </Badge>
      )
  }
}

function getStatusBadge(status: AutopilotActionRecord["status"]) {
  switch (status) {
    case "pending_approval":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-status-warning-text dark:text-status-warning-text bg-status-warning-bg dark:bg-status-warning-bg/40 px-2.5 py-0.5 rounded-full border border-status-warning-border dark:border-status-warning-border/60">
          <Clock className="w-3 h-3" />
          Pending Approval
        </span>
      )
    case "approved":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-status-info-text dark:text-status-info-text bg-status-info-bg dark:bg-status-info-bg/40 px-2.5 py-0.5 rounded-full border border-status-info-border dark:border-status-info-border/60">
          <CheckCircle2 className="w-3 h-3" />
          Approved (Ready to Simulate)
        </span>
      )
    case "simulated":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-status-success-text dark:text-status-success-text bg-status-success-bg dark:bg-status-success-bg/40 px-2.5 py-0.5 rounded-full border border-status-success-border dark:border-status-success-border/60">
          <PlayCircle className="w-3 h-3" />
          Simulated (Safe Projection)
        </span>
      )
    case "rejected":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-status-danger-text dark:text-status-danger-text bg-status-danger-bg dark:bg-status-danger-bg/40 px-2.5 py-0.5 rounded-full border border-status-danger-border dark:border-status-danger-border/60">
          <XCircle className="w-3 h-3" />
          Rejected
        </span>
      )
    case "cancelled":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-secondary dark:text-text-primary bg-surface-subtle dark:bg-surface px-2.5 py-0.5 rounded-full border border-border-default dark:border-border-strong">
          Cancelled
        </span>
      )
  }
}

export default function AutopilotActionCard({
  action,
  onSelect,
  onApprove,
  onReject,
  onSimulate,
  onReopen,
}: AutopilotActionCardProps) {
  return (
    <div className="rounded-2xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface p-5 shadow-xs hover:border-border-strong dark:hover:border-border-strong transition">
      {/* Top Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Domain Badge */}
          <span className="inline-flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-text-secondary dark:text-text-primary bg-surface-subtle dark:bg-surface px-2 py-0.5 rounded-md">
            {getDomainIcon(action.domain)}
            {action.domain}
          </span>

          {/* Priority */}
          {getPriorityBadge(action.priority)}

          {/* Entity Tag */}
          {action.entityName && (
            <span className="text-xs font-mono font-medium text-text-secondary dark:text-text-primary bg-canvas dark:bg-surface px-2 py-0.5 rounded border border-border-default/60 dark:border-border-strong">
              {action.entityName}
            </span>
          )}

          {/* Simulator link pill */}
          {action.scenarioId && (
            <Link
              href={`/simulator?scenario=${action.scenarioId}`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-status-info-text dark:text-status-info-text hover:underline bg-status-info-bg dark:bg-status-info-bg/40 px-2 py-0.5 rounded-full border border-status-info-border/60 dark:border-status-info-border/40"
            >
              <SlidersHorizontal className="w-3 h-3" />
              Linked Scenario
            </Link>
          )}

          {/* Recommendation link pill */}
          {action.recommendationId && (
            <Link
              href={`/recommendations`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted hover:text-text-primary dark:hover:text-text-primary hover:underline"
            >
              <ShieldCheck className="w-3 h-3 text-status-success-text" />
              From Recommendation
            </Link>
          )}
        </div>

        {/* Current Governance Status */}
        <div>{getStatusBadge(action.status)}</div>
      </div>

      {/* Title & Description */}
      <div className="mb-4">
        <h3 className="text-base font-semibold text-text-primary dark:text-text-primary">
          {action.title}
        </h3>
        <p className="text-sm text-text-secondary dark:text-text-primary mt-1 line-clamp-2">
          {action.description}
        </p>
      </div>

      {/* Expected Impact & Governance Metrics Banner */}
      <div className="rounded-xl border border-border-subtle dark:border-border-strong/80 bg-canvas/70 dark:bg-surface/40 p-3 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-text-muted font-semibold uppercase tracking-wider text-[10px]">
            Expected Impact
          </span>
          <div className="font-medium text-text-primary dark:text-text-primary mt-0.5">
            {action.expectedImpact}
          </div>
        </div>

        <div className="flex items-center gap-4 text-text-muted font-mono text-[11px] shrink-0">
          <div>
            <span>Confidence: </span>
            <span className="font-semibold text-text-primary dark:text-text-primary">
              {action.confidence == null ? "Uncalculated" : `${action.confidence}%`}
            </span>
          </div>
          <div>
            <span>Priority Score: </span>
            <span className="font-semibold text-text-primary dark:text-text-primary">
              {action.priorityScore}
            </span>
          </div>
        </div>
      </div>

      {/* Rejection notice if rejected */}
      {action.status === "rejected" && action.rejectionReason && (
        <div className="p-2.5 mb-4 rounded-lg bg-status-danger-bg dark:bg-status-danger-bg/30 border border-status-danger-border dark:border-status-danger-border text-xs text-status-danger-text dark:text-status-danger-text">
          <span className="font-semibold">Rejection reason: </span>
          {action.rejectionReason}
        </div>
      )}

      {/* Simulation preview badge if simulated */}
      {action.status === "simulated" && action.simulationResult && (
        <div className="p-2.5 mb-4 rounded-lg bg-status-success-bg/60 dark:bg-status-success-bg/30 border border-status-success-border/80 dark:border-status-success-border text-xs text-status-success-text dark:text-status-success-text flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-medium">
            <PlayCircle className="w-3.5 h-3.5 text-status-success-text" />
            <span>{action.simulationResult.operationalSafeguard}</span>
          </div>
          <span className="font-mono text-[10px] uppercase text-status-success-text dark:text-status-success-text">
            {action.simulationResult.disclaimer}
          </span>
        </div>
      )}

      {/* Card Actions Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border-subtle dark:border-border-strong">
        <button
          onClick={() => onSelect(action)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary dark:text-text-primary hover:text-text-primary dark:hover:text-text-primary cursor-pointer"
        >
          <History className="w-3.5 h-3.5 text-text-muted" />
          <span>Inspect Details & Audit History</span>
        </button>

        <div className="flex items-center gap-2">
          {action.status === "pending_approval" && (
            <>
              <button
                onClick={() => onReject(action)}
                className="px-3 py-1.5 rounded-lg border border-border-default dark:border-border-strong hover:bg-canvas dark:hover:bg-surface text-xs font-medium text-text-secondary dark:text-text-primary cursor-pointer transition"
              >
                Reject
              </button>
              <button
                onClick={() => onApprove(action)}
                className="px-3.5 py-1.5 rounded-lg bg-brand-action hover:bg-brand-action-hover text-xs font-semibold text-brand-action-ink cursor-pointer transition shadow-xs"
              >
                Approve Action
              </button>
            </>
          )}

          {action.status === "approved" && (
            <button
              onClick={() => onSimulate(action)}
              className="min-h-10 rounded-lg bg-brand-action px-3.5 py-1.5 text-xs font-semibold text-brand-action-ink hover:bg-brand-action-hover cursor-pointer transition flex items-center gap-1.5"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              Run Simulation
            </button>
          )}

          {action.status === "simulated" && (
            <button
              onClick={() => onSelect(action)}
              className="px-3.5 py-1.5 rounded-lg border border-status-success-border dark:border-status-success-border hover:bg-status-success-bg dark:hover:bg-status-success-bg/40 text-xs font-semibold text-status-success-text dark:text-status-success-text cursor-pointer transition flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-status-success-text" />
              View Simulation Outcome
            </button>
          )}

          {action.status === "rejected" && (
            <button
              onClick={() => onReopen(action)}
              className="px-3 py-1.5 rounded-lg border border-border-default dark:border-border-strong hover:bg-canvas dark:hover:bg-surface text-xs font-medium text-text-secondary dark:text-text-primary cursor-pointer transition"
            >
              Reopen
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
