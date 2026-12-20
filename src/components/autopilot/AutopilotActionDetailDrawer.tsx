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
      return <CheckCircle2 className="w-3.5 h-3.5 text-status-info-text dark:text-status-info-text" />
    case "simulation_completed":
      return <PlayCircle className="w-3.5 h-3.5 text-status-success-text dark:text-status-success-text" />
    case "action_rejected":
      return <XCircle className="w-3.5 h-3.5 text-status-danger-text dark:text-status-danger-text" />
    case "action_cancelled":
      return <X className="w-3.5 h-3.5 text-text-muted" />
    default:
      return <Clock className="w-3.5 h-3.5 text-status-warning-text dark:text-status-warning-text" />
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
      <div className="w-full max-w-2xl h-full bg-surface dark:bg-surface border-l border-border-default dark:border-border-strong shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="flex items-center justify-between p-5 border-b border-border-subtle dark:border-border-strong shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-text-muted">
                Action Governance Detail
              </span>
              <span className="text-text-muted dark:text-text-secondary">•</span>
              <span className="text-xs font-mono text-text-muted">{action.id}</span>
            </div>
            <h2 id="action-drawer-title" className="text-lg font-bold text-text-primary dark:text-text-primary">
              {action.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-text-muted hover:text-text-secondary dark:hover:text-text-primary hover:bg-surface-subtle dark:hover:bg-surface transition cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Status & Priority Overview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-border-default dark:border-border-strong bg-canvas/50 dark:bg-surface/50">
              <span className="text-text-muted uppercase text-[10px] font-semibold">Status</span>
              <div className="font-semibold text-text-primary dark:text-text-primary mt-0.5">
                {action.status.replace("_", " ").toUpperCase()}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-border-default dark:border-border-strong bg-canvas/50 dark:bg-surface/50">
              <span className="text-text-muted uppercase text-[10px] font-semibold">Domain</span>
              <div className="font-semibold text-text-primary dark:text-text-primary mt-0.5 capitalize">
                {action.domain}
              </div>
            </div>
            <div className="p-3 rounded-xl border border-border-default dark:border-border-strong bg-canvas/50 dark:bg-surface/50">
              <span className="text-text-muted uppercase text-[10px] font-semibold">Priority</span>
              <div className="font-semibold text-text-primary dark:text-text-primary mt-0.5 capitalize">
                {action.priority} ({action.priorityScore})
              </div>
            </div>
            <div className="p-3 rounded-xl border border-border-default dark:border-border-strong bg-canvas/50 dark:bg-surface/50">
              <span className="text-text-muted uppercase text-[10px] font-semibold">Confidence</span>
              <div className="font-semibold text-text-primary dark:text-text-primary mt-0.5">
                {action.confidence == null ? "Uncalculated" : `${action.confidence}%`}
              </div>
            </div>
          </div>

          {/* Description & Impact */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
              Intended Governance Action
            </h3>
            <div className="p-4 rounded-xl border border-border-default dark:border-border-strong bg-canvas/40 dark:bg-surface/20 text-sm text-text-primary dark:text-text-primary leading-relaxed">
              {action.description}
            </div>
            <div className="flex items-center gap-2 text-xs text-text-secondary dark:text-text-primary">
              <span className="font-semibold">Expected Impact:</span>
              <span>{action.expectedImpact}</span>
            </div>
          </div>

          {/* Simulation Outcome (If simulated) */}
          {action.simulationResult && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-status-success-text dark:text-status-success-text flex items-center gap-1.5">
                  <PlayCircle className="w-3.5 h-3.5" />
                  Simulated Execution Outcome
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-status-success-bg dark:bg-status-success-bg/50 border border-status-success-border dark:border-status-success-border text-status-success-text dark:text-status-success-text">
                  {action.simulationResult.disclaimer}
                </span>
              </div>

              <div className="p-4 rounded-xl border border-status-success-border dark:border-status-success-border/60 bg-status-success-bg/30 dark:bg-status-success-bg/20 space-y-3">
                <div className="text-xs font-medium text-status-success-text dark:text-status-success-text">
                  {action.simulationResult.operationalSafeguard}
                </div>

                {/* Variance Metrics Table */}
                <div className="border border-status-success-border/80 dark:border-status-success-border/40 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-status-success-bg/50 dark:bg-status-success-bg/40 text-status-success-text dark:text-status-success-text">
                      <tr>
                        <th className="p-2.5 font-semibold">Metric</th>
                        <th className="p-2.5 font-semibold">Baseline</th>
                        <th className="p-2.5 font-semibold">Simulated</th>
                        <th className="p-2.5 font-semibold">Projected Delta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-200/50 dark:divide-emerald-950/40 text-text-primary dark:text-text-primary">
                      {action.simulationResult.projectedMetrics.map((m, idx) => (
                        <tr key={idx} className="hover:bg-status-success-bg/40 dark:hover:bg-status-success-bg/20">
                          <td className="p-2.5 font-sans font-medium">{m.metricName}</td>
                          <td className="p-2.5 text-text-muted">{m.baselineValue}</td>
                          <td className="p-2.5 font-semibold text-status-success-text dark:text-status-success-text">
                            {m.simulatedValue}
                          </td>
                          <td className="p-2.5 font-bold text-status-info-text dark:text-status-info-text">{m.delta}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="text-[11px] text-text-muted font-sans">
                  Simulated at: {new Date(action.simulationResult.simulatedAt).toLocaleString()}
                </div>
              </div>
            </div>
          )}

          {/* Evidence Table */}
          {action.evidence && action.evidence.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Supporting Operational Evidence
              </h3>
              <div className="border border-border-default dark:border-border-strong rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-canvas dark:bg-surface text-text-muted">
                    <tr>
                      <th className="p-3 font-semibold">Source</th>
                      <th className="p-3 font-semibold">Metric / Factor</th>
                      <th className="p-3 font-semibold">Observed Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-text-primary dark:text-text-primary">
                    {action.evidence.map((ev, idx) => (
                      <tr key={idx}>
                        <td className="p-3 font-mono text-[11px] text-text-muted capitalize">{ev.source}</td>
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
            <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
              Cross-Module Traceability
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <Link
                href="/recommendations"
                className="p-3 rounded-xl border border-border-default dark:border-border-strong hover:bg-canvas dark:hover:bg-surface flex items-center gap-2 text-text-secondary dark:text-text-primary transition"
              >
                <ShieldCheck className="w-4 h-4 text-status-success-text" />
                <span>Recommendations Module</span>
              </Link>

              <Link
                href={action.scenarioId ? `/simulator?scenario=${action.scenarioId}` : "/simulator"}
                className="p-3 rounded-xl border border-border-default dark:border-border-strong hover:bg-canvas dark:hover:bg-surface flex items-center gap-2 text-text-secondary dark:text-text-primary transition"
              >
                <SlidersHorizontal className="w-4 h-4 text-status-info-text" />
                <span>Decision Simulator</span>
              </Link>

              <Link
                href="/autopsy"
                className="p-3 rounded-xl border border-border-default dark:border-border-strong hover:bg-canvas dark:hover:bg-surface flex items-center gap-2 text-text-secondary dark:text-text-primary transition"
              >
                <FileSearch className="w-4 h-4 text-status-warning-text" />
                <span>Business Autopsy</span>
              </Link>

              <Link
                href="/what-changed"
                className="p-3 rounded-xl border border-border-default dark:border-border-strong hover:bg-canvas dark:hover:bg-surface flex items-center gap-2 text-text-secondary dark:text-text-primary transition"
              >
                <TrendingUp className="w-4 h-4 text-status-info-text" />
                <span>What Changed Analysis</span>
              </Link>
            </div>
          </div>

          {action.legacyEvidence != null && <div className="space-y-2">
            <h3 className="text-xs font-bold text-text-muted">Historical Evidence</h3>
            <p className="text-xs text-text-muted">Original object preserved; these fields have not been converted into verified evidence items.</p>
            <pre className="whitespace-pre-wrap break-all text-xs">{JSON.stringify(action.legacyEvidence, null, 2)}</pre>
          </div>}

          {/* Append-Only Audit History Timeline */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                Immutable Action Audit Trail
              </h3>
              <span className="text-[10px] font-mono text-text-muted">Append-Only</span>
            </div>

            {historyError ? <p role="alert" className="text-xs text-status-danger-text">{historyError}</p> : loadingHistory ? (
              <div className="text-xs text-text-muted py-3">Loading history...</div>
            ) : auditEvents.length > 0 ? (
              <div className="space-y-3 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-px before:bg-surface-subtle dark:before:bg-surface">
                {auditEvents.map((evt) => (
                  <div key={evt.id} className="relative flex items-start gap-3 pl-1">
                    <div className="p-1 rounded-full bg-surface dark:bg-surface border border-border-default dark:border-border-strong z-10">
                      {getEventIcon(evt.eventType)}
                    </div>
                    <div className="flex-1 rounded-xl border border-border-subtle dark:border-border-strong bg-canvas/50 dark:bg-surface/40 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-text-primary dark:text-text-primary capitalize">
                          {evt.eventType.replace("_", " ")}
                        </span>
                        <span className="text-[10px] font-mono text-text-muted">
                          {new Date(evt.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {evt.notes && (
                        <p className="text-text-secondary dark:text-text-primary mt-1">{evt.notes}</p>
                      )}
                      <div className="mt-1.5 text-[10px] font-mono text-text-muted">
                        Actor: {evt.actorId || "Not recorded"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-border-default dark:border-border-strong text-xs text-text-muted text-center">
                No audit events were returned for this action.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
