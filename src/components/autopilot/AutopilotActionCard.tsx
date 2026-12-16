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
        <Badge variant="neutral" className="uppercase text-[10px] tracking-wider text-stone-500">
          Low
        </Badge>
      )
  }
}

function getStatusBadge(status: AutopilotActionRecord["status"]) {
  switch (status) {
    case "pending_approval":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-900/60">
          <Clock className="w-3 h-3" />
          Pending Approval
        </span>
      )
    case "approved":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-0.5 rounded-full border border-sky-200 dark:border-sky-900/60">
          <CheckCircle2 className="w-3 h-3" />
          Approved (Ready to Simulate)
        </span>
      )
    case "simulated":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-900/60">
          <PlayCircle className="w-3 h-3" />
          Simulated (Safe Projection)
        </span>
      )
    case "rejected":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-800 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-900/60">
          <XCircle className="w-3 h-3" />
          Rejected
        </span>
      )
    case "cancelled":
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-600 dark:text-stone-400 bg-stone-100 dark:bg-stone-800 px-2.5 py-0.5 rounded-full border border-stone-200 dark:border-stone-700">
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
    <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 shadow-xs hover:border-stone-300 dark:hover:border-stone-700 transition">
      {/* Top Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Domain Badge */}
          <span className="inline-flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded-md">
            {getDomainIcon(action.domain)}
            {action.domain}
          </span>

          {/* Priority */}
          {getPriorityBadge(action.priority)}

          {/* Entity Tag */}
          {action.entityName && (
            <span className="text-xs font-mono font-medium text-stone-700 dark:text-stone-300 bg-stone-50 dark:bg-stone-950 px-2 py-0.5 rounded border border-stone-200/60 dark:border-stone-800">
              {action.entityName}
            </span>
          )}

          {/* Simulator link pill */}
          {action.scenarioId && (
            <Link
              href={`/simulator?scenario=${action.scenarioId}`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-400 hover:underline bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-full border border-indigo-200/60 dark:border-indigo-800/40"
            >
              <SlidersHorizontal className="w-3 h-3" />
              Linked Scenario
            </Link>
          )}

          {/* Recommendation link pill */}
          {action.recommendationId && (
            <Link
              href={`/recommendations`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:underline"
            >
              <ShieldCheck className="w-3 h-3 text-emerald-600" />
              From Recommendation
            </Link>
          )}
        </div>

        {/* Current Governance Status */}
        <div>{getStatusBadge(action.status)}</div>
      </div>

      {/* Title & Description */}
      <div className="mb-4">
        <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
          {action.title}
        </h3>
        <p className="text-sm text-stone-600 dark:text-stone-400 mt-1 line-clamp-2">
          {action.description}
        </p>
      </div>

      {/* Expected Impact & Governance Metrics Banner */}
      <div className="rounded-xl border border-stone-100 dark:border-stone-800/80 bg-stone-50/70 dark:bg-stone-950/40 p-3 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div>
          <span className="text-stone-400 font-semibold uppercase tracking-wider text-[10px]">
            Expected Impact
          </span>
          <div className="font-medium text-stone-800 dark:text-stone-200 mt-0.5">
            {action.expectedImpact}
          </div>
        </div>

        <div className="flex items-center gap-4 text-stone-500 font-mono text-[11px] shrink-0">
          <div>
            <span>Confidence: </span>
            <span className="font-semibold text-stone-800 dark:text-stone-200">
              {action.confidence == null ? "Uncalculated" : `${action.confidence}%`}
            </span>
          </div>
          <div>
            <span>Priority Score: </span>
            <span className="font-semibold text-stone-800 dark:text-stone-200">
              {action.priorityScore}
            </span>
          </div>
        </div>
      </div>

      {/* Rejection notice if rejected */}
      {action.status === "rejected" && action.rejectionReason && (
        <div className="p-2.5 mb-4 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-300">
          <span className="font-semibold">Rejection reason: </span>
          {action.rejectionReason}
        </div>
      )}

      {/* Simulation preview badge if simulated */}
      {action.status === "simulated" && action.simulationResult && (
        <div className="p-2.5 mb-4 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-medium">
            <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
            <span>{action.simulationResult.operationalSafeguard}</span>
          </div>
          <span className="font-mono text-[10px] uppercase text-emerald-600 dark:text-emerald-400">
            {action.simulationResult.disclaimer}
          </span>
        </div>
      )}

      {/* Card Actions Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-100 dark:border-stone-800">
        <button
          onClick={() => onSelect(action)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer"
        >
          <History className="w-3.5 h-3.5 text-stone-400" />
          <span>Inspect Details & Audit History</span>
        </button>

        <div className="flex items-center gap-2">
          {action.status === "pending_approval" && (
            <>
              <button
                onClick={() => onReject(action)}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer transition"
              >
                Reject
              </button>
              <button
                onClick={() => onApprove(action)}
                className="px-3.5 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 dark:hover:bg-white text-xs font-semibold text-white dark:text-stone-900 cursor-pointer transition shadow-xs"
              >
                Approve Action
              </button>
            </>
          )}

          {action.status === "approved" && (
            <button
              onClick={() => onSimulate(action)}
              className="px-3.5 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500 text-xs font-semibold text-white cursor-pointer transition shadow-xs flex items-center gap-1.5"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              Run Simulation
            </button>
          )}

          {action.status === "simulated" && (
            <button
              onClick={() => onSelect(action)}
              className="px-3.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold text-emerald-800 dark:text-emerald-300 cursor-pointer transition flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              View Simulation Outcome
            </button>
          )}

          {action.status === "rejected" && (
            <button
              onClick={() => onReopen(action)}
              className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-medium text-stone-700 dark:text-stone-300 cursor-pointer transition"
            >
              Reopen
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
