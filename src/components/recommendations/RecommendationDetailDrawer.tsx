"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import type {
  RecommendationRecord,
  RecommendationStatus,
  RecommendationLifecycleEvent,
} from "@/lib/recommendations-types"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableScrollWrapper,
} from "@/components/ui/data-table"
import {
  ShieldCheck,
  Building2,
  Boxes,
  Database,
  FileText,
  X,
  History,
  RotateCcw,
  Bot,
} from "lucide-react"

export interface RecommendationDetailDrawerProps {
  recommendation: RecommendationRecord | null
  onClose: () => void
  onUpdateStatus: (
    id: string,
    status: RecommendationStatus,
    notes?: string
  ) => Promise<boolean>
  onFetchHistory: (id: string) => Promise<RecommendationLifecycleEvent[]>
  isUpdating: boolean
  currencyCode?: string
}

export function RecommendationDetailDrawer({
  recommendation,
  onClose,
  onUpdateStatus,
  onFetchHistory,
  isUpdating,
}: RecommendationDetailDrawerProps) {
  const [historyEvents, setHistoryEvents] = useState<RecommendationLifecycleEvent[]>([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(true)
  const [historyError, setHistoryError] = useState<string | null>(null)

  // Modals for notes
  const [isDismissModalOpen, setIsDismissModalOpen] = useState(false)
  const [dismissReason, setDismissReason] = useState("")

  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false)
  const [completeNotes, setCompleteNotes] = useState("")

  const recId = recommendation?.id

  useEffect(() => {
    if (!recId) return

    let isMounted = true

    // Fetch history asynchronously without synchronous effect setState
    onFetchHistory(recId)
      .then((events) => {
        if (isMounted) {
          setHistoryEvents(events)
        }
      })
      .catch((err) => {
        if (isMounted) setHistoryError(err instanceof Error ? err.message : "Failed to load audit history.")
      })
      .finally(() => {
        if (isMounted) setIsLoadingHistory(false)
      })

    return () => {
      isMounted = false
    }
  }, [recId, onFetchHistory])

  if (!recommendation) {
    return (
      <div className="rounded-xl border border-border-default bg-surface p-8 text-center text-text-secondary shadow-xs flex flex-col items-center justify-center min-h-[400px]">
        <FileText className="h-10 w-10 text-text-secondary/40 mb-3" />
        <h3 className="text-sm font-semibold text-text-primary">No Recommendation Selected</h3>
        <p className="text-xs text-text-secondary max-w-xs mt-1">
          Select an operational recommendation from the list to inspect underlying evidence, reasoning, and actions.
        </p>
      </div>
    )
  }

  const handleDismissSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isUpdating) return
    const success = await onUpdateStatus(
      recommendation.id,
      "dismissed",
      dismissReason.trim() || undefined
    )
    if (success) {
      setIsDismissModalOpen(false)
      setDismissReason("")
    }
  }

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isUpdating) return
    const success = await onUpdateStatus(
      recommendation.id,
      "completed",
      completeNotes.trim() || undefined
    )
    if (success) {
      setIsCompleteModalOpen(false)
      setCompleteNotes("")
    }
  }

  return (
    <div className="rounded-xl border border-border-default bg-surface shadow-xs flex flex-col overflow-hidden">
      {/* ── Drawer Header ─────────────────────────────────────────────────── */}
      <div className="p-5 border-b border-border-default bg-canvas/30">
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-surface-subtle px-2 py-0.5 text-xs font-semibold capitalize text-text-primary border border-border-default">
              {recommendation.category}
            </span>
            <Badge
              variant={
                recommendation.priority === "critical"
                  ? "danger"
                  : recommendation.priority === "high"
                  ? "warning"
                  : "neutral"
              }
              className="uppercase text-[10px] tracking-wider"
            >
              {recommendation.priority} Priority
            </Badge>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-text-secondary hover:text-text-primary hover:bg-surface-subtle/60 transition-colors"
            aria-label="Close detail drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2 className="text-lg font-semibold text-text-primary tracking-tight">
          {recommendation.title}
        </h2>

        <div className="flex flex-wrap items-center gap-3 text-xs text-text-secondary mt-2 font-mono">
          <span className="inline-flex items-center gap-1 text-status-success-text font-medium">
            <ShieldCheck className={`h-3.5 w-3.5 ${recommendation.confidence !== null && recommendation.confidence !== undefined ? "text-status-success-text" : "text-text-secondary/60"}`} />
            <span>Confidence: {recommendation.confidence !== null && recommendation.confidence !== undefined ? `${recommendation.confidence}%` : "Uncalculated"}</span>
          </span>
          <span>•</span>
          <span>Priority Score: {recommendation.priorityScore}/100</span>
          <span>•</span>
          <span>Effort: {recommendation.estimatedEffort}</span>
        </div>
      </div>

      {/* ── Content Body ──────────────────────────────────────────────────── */}
      <div className="p-5 space-y-6 overflow-y-auto max-h-[calc(100vh-280px)]">
        {/* 1. Recommended Action Plan */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-2">
            Recommended Action
          </h3>
          <div className="rounded-lg border border-border-default bg-surface-subtle/50 p-4 text-xs font-medium text-text-primary leading-relaxed">
            {recommendation.recommendedAction}
          </div>
        </div>

        {/* 2. Reasoning */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-2">
            Why Nexora Recommends This
          </h3>
          <p className="text-xs text-text-primary leading-relaxed">
            {recommendation.reasoning}
          </p>
        </div>

        {/* 3. Potential Impact & Limitations */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-2">
            Expected Business Impact
          </h3>
          <div className="rounded-lg border border-status-success-border bg-status-success-bg/60 p-3.5 text-xs text-status-success-text leading-relaxed">
            <strong className="font-semibold block mb-0.5">Projected Outcome:</strong>
            {recommendation.potentialImpact}
          </div>
        </div>

        {/* 4. Supporting Operational Evidence */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Supporting Operational Evidence
            </h3>
            <span className="text-[11px] font-mono text-text-secondary">
              {recommendation.evidence.length} verified indicator{recommendation.evidence.length === 1 ? "" : "s"}
            </span>
          </div>

          <TableScrollWrapper>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-left text-[10px]">Evidence Metric</TableHead>
                  <TableHead className="text-right text-[10px]">Value</TableHead>
                  <TableHead className="text-left text-[10px]">Source</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recommendation.evidence.map((ev, index) => (
                  <TableRow key={ev.id || `${ev.label}-${index}`}>
                    <TableCell className="text-xs font-medium text-text-primary">
                      <div>
                        <p>{ev.label}</p>
                        <p className="text-[10px] text-text-secondary font-normal mt-0.5">{ev.detail}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs font-mono font-medium text-text-primary text-right whitespace-nowrap">
                      {ev.value}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] text-text-primary border border-border-default">
                        <Database className="h-2.5 w-2.5 text-text-secondary" />
                        {ev.source}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
                {recommendation.evidence.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-4 text-xs text-text-secondary">
                      No structured telemetry indicators attached.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableScrollWrapper>
        </div>

        {/* 4B. Legacy / Unstructured Evidence (Phase A Historical Context) */}
        {recommendation.legacyEvidence && Object.keys(recommendation.legacyEvidence).length > 0 && (
          <div className="rounded-lg border border-border-default/80 bg-surface-subtle/40 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-text-secondary" />
                Legacy / Unstructured Evidence
              </h4>
              <span className="text-[10px] font-mono rounded bg-surface-subtle px-1.5 py-0.5 text-text-secondary border border-border-default">
                Phase A Context
              </span>
            </div>
            <p className="text-[11px] text-text-secondary leading-relaxed">
              Historical contextual evidence preserved from previous system records. Not scored as structured deterministic telemetry.
            </p>
            <div className="rounded border border-border-default bg-surface/70 p-2.5 font-mono text-[11px] text-text-primary max-h-48 overflow-y-auto">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                {Object.entries(recommendation.legacyEvidence).map(([key, value]) => (
                  <div key={key} className="border-b border-border-default/40 pb-1">
                    <dt className="text-[10px] uppercase font-semibold text-text-secondary">{key}</dt>
                    <dd className="text-xs text-text-primary mt-0.5 break-all">
                      {typeof value === "object" && value !== null ? JSON.stringify(value) : String(value)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        )}

        {/* 5. Affected Entities */}
        {recommendation.affectedEntities.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-2">
              Affected Business Entities
            </h3>
            <div className="flex flex-wrap gap-2">
              {recommendation.affectedEntities.map((ent) => (
                <div
                  key={ent.id}
                  className="rounded-lg border border-border-default bg-surface px-3 py-2 text-xs flex items-center gap-2"
                >
                  {ent.type === "product" ? (
                    <Boxes className="h-3.5 w-3.5 text-text-secondary" />
                  ) : (
                    <Building2 className="h-3.5 w-3.5 text-text-secondary" />
                  )}
                  <div>
                    <span className="font-semibold text-text-primary block">{ent.name}</span>
                    {ent.detail && <span className="text-[10px] text-text-secondary">{ent.detail}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. User Decision Notes (if dismissed or completed) */}
        {recommendation.status === "dismissed" && recommendation.dismissedReason && (
          <div className="rounded-lg border border-border-default bg-canvas p-3 text-xs text-text-secondary">
            <span className="font-semibold block mb-0.5">Dismissal Reason:</span>
            {recommendation.dismissedReason}
          </div>
        )}

        {recommendation.status === "completed" && recommendation.completedNotes && (
          <div className="rounded-lg border border-status-success-border bg-status-success-bg p-3 text-xs text-status-success-text">
            <span className="font-semibold block mb-0.5">Completion Notes:</span>
            {recommendation.completedNotes}
          </div>
        )}

        {/* 7. Lifecycle Audit History */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-2 flex items-center gap-1.5">
            <History className="h-3.5 w-3.5" />
            <span>Lifecycle Audit Trail</span>
          </h3>
          {historyError ? <p role="alert" className="text-xs text-status-danger-text">{historyError}</p> : isLoadingHistory ? (
            <p className="text-xs text-text-secondary italic">Loading history...</p>
          ) : historyEvents.length === 0 ? (
            <p className="text-xs text-text-secondary">No historical state transitions recorded yet.</p>
          ) : (
            <div className="space-y-2 border-l border-border-default pl-3 ml-1.5 text-xs">
              {historyEvents.map((evt) => (
                <div key={evt.id} className="relative">
                  <span className="absolute -left-[17px] top-1 h-2 w-2 rounded-full bg-surface-subtle/60" />
                  <p className="font-medium text-text-primary">
                    Status changed from <span className="capitalize">{evt.fromStatus}</span> to{" "}
                    <strong className="capitalize">{evt.toStatus}</strong>
                  </p>
                  {evt.notes && <p className="text-text-secondary mt-0.5 italic">&ldquo;{evt.notes}&rdquo;</p>}
                  <p className="text-[10px] text-text-secondary/70 mt-0.5 font-mono">
                    {new Date(evt.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Footer Actions Bar ────────────────────────────────────────────── */}
      <div className="p-4 border-t border-border-default bg-canvas/30 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/autopilot"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-status-info-border dark:border-status-info-border bg-status-info-bg dark:bg-status-info-bg/40 hover:bg-status-info-bg dark:hover:bg-status-info-bg/50 text-xs font-semibold text-status-info-text dark:text-status-info-text transition"
        >
          <Bot className="w-3.5 h-3.5" />
          <span>Govern in Autopilot</span>
        </Link>

        <div className="flex items-center gap-1.5">
          {["pending", "new", "reviewed"].includes(recommendation.status) && (
            <>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onUpdateStatus(recommendation.id, "accepted")}
                disabled={isUpdating}
                className="text-xs"
              >
                Accept
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onUpdateStatus(recommendation.id, "in_progress")}
                disabled={isUpdating}
                className="text-xs"
              >
                Start Progress
              </Button>
            </>
          )}

          {recommendation.status === "accepted" && (
            <>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onUpdateStatus(recommendation.id, "in_progress")}
                disabled={isUpdating}
                className="text-xs"
              >
                Start Progress
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCompleteModalOpen(true)}
                disabled={isUpdating}
                className="text-xs"
              >
                Mark Complete
              </Button>
            </>
          )}

          {recommendation.status === "in_progress" && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setIsCompleteModalOpen(true)}
              disabled={isUpdating}
              className="text-xs"
            >
              Mark Complete
            </Button>
          )}

          {recommendation.status === "completed" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onUpdateStatus(recommendation.id, "in_progress", "Reopened")}
              disabled={isUpdating}
              className="text-xs"
            >
              Reopen
            </Button>
          )}

          {["dismissed", "expired"].includes(recommendation.status) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onUpdateStatus(recommendation.id, "pending", "Restored")}
              disabled={isUpdating}
              className="text-xs flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restore to Pending</span>
            </Button>
          )}
        </div>

        {recommendation.status !== "dismissed" && recommendation.status !== "completed" && recommendation.status !== "expired" && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsDismissModalOpen(true)}
            disabled={isUpdating}
            className="text-xs text-text-secondary hover:text-status-danger-text"
          >
            Dismiss
          </Button>
        )}
      </div>

      {/* ── Dismiss Confirmation Modal ────────────────────────────────────── */}
      {isDismissModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dismiss-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-border-default bg-surface p-6 shadow-xl">
            <h3 id="dismiss-modal-title" className="text-base font-semibold text-text-primary">
              Dismiss Recommendation
            </h3>
            <p className="text-xs text-text-secondary mt-1">
              Dismissing suppresses this recommendation from active views. You can specify a reason or restore it at any time.
            </p>
            <form onSubmit={handleDismissSubmit} className="mt-4 space-y-3">
              <div>
                <label htmlFor="dismiss-reason-input" className="block text-xs font-medium text-text-primary mb-1">
                  Reason for dismissal (optional)
                </label>
                <input
                  id="dismiss-reason-input"
                  type="text"
                  placeholder="e.g. Already handled, not feasible right now"
                  value={dismissReason}
                  onChange={(e) => setDismissReason(e.target.value)}
                  className="w-full rounded-lg border border-border-default bg-surface px-3 py-1.5 text-xs text-text-primary outline-none focus:ring-1 focus:ring-focus-ring"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsDismissModalOpen(false)}
                  disabled={isUpdating}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" size="sm" disabled={isUpdating}>
                  Confirm Dismissal
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Complete Confirmation Modal ───────────────────────────────────── */}
      {isCompleteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="complete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-border-default bg-surface p-6 shadow-xl">
            <h3 id="complete-modal-title" className="text-base font-semibold text-text-primary">
              Mark Recommendation as Complete
            </h3>
            <p className="text-xs text-text-secondary mt-1">
              Record completion notes to document actions taken for your business history.
            </p>
            <form onSubmit={handleCompleteSubmit} className="mt-4 space-y-3">
              <div>
                <label htmlFor="complete-notes-input" className="block text-xs font-medium text-text-primary mb-1">
                  Completion notes
                </label>
                <textarea
                  id="complete-notes-input"
                  rows={3}
                  placeholder="e.g. Placed reorder with supplier for 100 units; expected delivery next Tuesday."
                  value={completeNotes}
                  onChange={(e) => setCompleteNotes(e.target.value)}
                  className="w-full rounded-lg border border-border-default bg-surface px-3 py-1.5 text-xs text-text-primary outline-none focus:ring-1 focus:ring-focus-ring"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsCompleteModalOpen(false)}
                  disabled={isUpdating}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isUpdating}>
                  Complete Recommendation
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
