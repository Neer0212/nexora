"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import {
  X,
  History,
  SlidersHorizontal,
  ShieldCheck,
  FileSearch,
  TrendingUp,
  PlayCircle,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react"
import type { AutopilotActionRecord, AutopilotActionEvent } from "@/lib/autopilot-types"
import { getActionAuditHistory } from "@/app/autopilot/actions"

interface AutopilotActionDetailDrawerProps {
  action: AutopilotActionRecord | null
  onClose: () => void
  currencyCode?: string
}

function getEventIcon(eventType: AutopilotActionEvent["eventType"]) {
  switch (eventType) {
    case "approval_granted":
      return <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
    case "simulation_completed":
      return <PlayCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
    case "action_rejected":
      return <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
    case "action_cancelled":
      return <X className="w-3.5 h-3.5 text-stone-500" />
    default:
      return <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
  }
}

export default function AutopilotActionDetailDrawer({
  action,
  onClose,
}: AutopilotActionDetailDrawerProps) {
  const [auditEvents, setAuditEvents] = useState<AutopilotActionEvent[]>([])
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [historyError, setHistoryError] = useState<string | null>(null)

  const actionId = action?.id

  useEffect(() => {
    if (!actionId) return
    let isMounted = true

    getActionAuditHistory(actionId)
      .then((res) => {
        if (isMounted) {
          if (res.success) setAuditEvents(res.data)
          else setHistoryError(res.error)
        }
      })
      .catch((err) => {
        if (isMounted) setHistoryError(err instanceof Error ? err.message : "Failed to load audit history.")
      })
      .finally(() => {
        if (isMounted) setLoadingHistory(false)
      })

    return () => {
      isMounted = false
    }
  }, [actionId])

  if (!action) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-drawer-title"
    >
      <div className="w-full max-w-2xl h-full bg-white dark:bg-stone-900 border-l border-stone-200 dark:border-stone-800 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="flex items-center justify-between p-5 border-b border-stone-100 dark:border-stone-800 shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-stone-500">
                Action Governance Detail
              </span>
              <span className="text-stone-300 dark:text-stone-700">•</span>
              <span className="text-xs font-mono text-stone-400">{action.id}</span>
            </div>
            <h2 id="action-drawer-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">
              {action.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Status & Priority Overview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50">
              <span className="text-stone-400 uppercase text-[10px] font-semibold">Status</span>
              <div className="font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
                {action.status.replace("_", " ").toUpperCase()}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50">
              <span className="text-stone-400 uppercase text-[10px] font-semibold">Domain</span>
              <div className="font-semibold text-stone-900 dark:text-stone-100 mt-0.5 capitalize">
                {action.domain}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50">
              <span className="text-stone-400 uppercase text-[10px] font-semibold">Priority</span>
              <div className="font-semibold text-stone-900 dark:text-stone-100 mt-0.5 capitalize">
                {action.priority} ({action.priorityScore})
              </div>
            </div>
            <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50">
              <span className="text-stone-400 uppercase text-[10px] font-semibold">Confidence</span>
              <div className="font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
                {action.confidence == null ? "Uncalculated" : `${action.confidence}%`}
              </div>
            </div>
          </div>

          {/* Description & Impact */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Intended Governance Action
            </h3>
            <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/40 dark:bg-stone-950/20 text-sm text-stone-800 dark:text-stone-200 leading-relaxed">
              {action.description}
            </div>
            <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
              <span className="font-semibold">Expected Impact:</span>
              <span>{action.expectedImpact}</span>
            </div>
          </div>

          {/* Simulation Outcome (If simulated) */}
          {action.simulationResult && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <PlayCircle className="w-3.5 h-3.5" />
                  Simulated Execution Outcome
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300">
                  {action.simulationResult.disclaimer}
                </span>
              </div>

              <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/20 space-y-3">
                <div className="text-xs font-medium text-emerald-900 dark:text-emerald-200">
                  {action.simulationResult.operationalSafeguard}
                </div>

                {/* Variance Metrics Table */}
                <div className="border border-emerald-200/80 dark:border-emerald-900/40 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-emerald-100/50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300">
                      <tr>
                        <th className="p-2.5 font-semibold">Metric</th>
                        <th className="p-2.5 font-semibold">Baseline</th>
                        <th className="p-2.5 font-semibold">Simulated</th>
                        <th className="p-2.5 font-semibold">Projected Delta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-200/50 dark:divide-emerald-950/40 text-stone-800 dark:text-stone-200">
                      {action.simulationResult.projectedMetrics.map((m, idx) => (
                        <tr key={idx} className="hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20">
                          <td className="p-2.5 font-sans font-medium">{m.metricName}</td>
                          <td className="p-2.5 text-stone-500">{m.baselineValue}</td>
                          <td className="p-2.5 font-semibold text-emerald-700 dark:text-emerald-400">
                            {m.simulatedValue}
                          </td>
                          <td className="p-2.5 font-bold text-sky-700 dark:text-sky-400">{m.delta}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="text-[11px] text-stone-500 font-sans">
                  Simulated at: {new Date(action.simulationResult.simulatedAt).toLocaleString()}
                </div>
              </div>
            </div>
          )}

          {/* Evidence Table */}
          {action.evidence && action.evidence.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Supporting Operational Evidence
              </h3>
              <div className="border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 dark:bg-stone-950 text-stone-500">
                    <tr>
                      <th className="p-3 font-semibold">Source</th>
                      <th className="p-3 font-semibold">Metric / Factor</th>
                      <th className="p-3 font-semibold">Observed Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-stone-800 dark:text-stone-200">
                    {action.evidence.map((ev, idx) => (
                      <tr key={idx}>
                        <td className="p-3 font-mono text-[11px] text-stone-500 capitalize">{ev.source}</td>
                        <td className="p-3">{ev.label}</td>
                        <td className="p-3 font-mono font-semibold">{String(ev.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Traceability & Cross-Module Links */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Cross-Module Traceability
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <Link
                href="/recommendations"
                className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-2 text-stone-700 dark:text-stone-300 transition"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Recommendations Module</span>
              </Link>

              <Link
                href={action.scenarioId ? `/simulator?scenario=${action.scenarioId}` : "/simulator"}
                className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-2 text-stone-700 dark:text-stone-300 transition"
              >
                <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
                <span>Decision Simulator</span>
              </Link>

              <Link
                href="/autopsy"
                className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-2 text-stone-700 dark:text-stone-300 transition"
              >
                <FileSearch className="w-4 h-4 text-amber-600" />
                <span>Business Autopsy</span>
              </Link>

              <Link
                href="/what-changed"
                className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 flex items-center gap-2 text-stone-700 dark:text-stone-300 transition"
              >
                <TrendingUp className="w-4 h-4 text-sky-600" />
                <span>What Changed Analysis</span>
              </Link>
            </div>
          </div>

          {action.legacyEvidence != null && <div className="space-y-2">
            <h3 className="text-xs font-bold text-stone-500">Historical Evidence</h3>
            <p className="text-xs text-stone-500">Original object preserved; these fields have not been converted into verified evidence items.</p>
            <pre className="whitespace-pre-wrap break-all text-xs">{JSON.stringify(action.legacyEvidence, null, 2)}</pre>
          </div>}

          {/* Append-Only Audit History Timeline */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                Immutable Action Audit Trail
              </h3>
              <span className="text-[10px] font-mono text-stone-400">Append-Only</span>
            </div>

            {historyError ? <p role="alert" className="text-xs text-rose-700">{historyError}</p> : loadingHistory ? (
              <div className="text-xs text-stone-400 py-3">Loading history...</div>
            ) : auditEvents.length > 0 ? (
              <div className="space-y-3 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-px before:bg-stone-200 dark:before:bg-stone-800">
                {auditEvents.map((evt) => (
                  <div key={evt.id} className="relative flex items-start gap-3 pl-1">
                    <div className="p-1 rounded-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 z-10">
                      {getEventIcon(evt.eventType)}
                    </div>
                    <div className="flex-1 rounded-xl border border-stone-100 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/40 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-stone-900 dark:text-stone-100 capitalize">
                          {evt.eventType.replace("_", " ")}
                        </span>
                        <span className="text-[10px] font-mono text-stone-400">
                          {new Date(evt.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {evt.notes && (
                        <p className="text-stone-600 dark:text-stone-400 mt-1">{evt.notes}</p>
                      )}
                      <div className="mt-1.5 text-[10px] font-mono text-stone-400">
                        Actor: {evt.actorId || "Not recorded"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 text-xs text-stone-500 text-center">
                No audit events were returned for this action.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
