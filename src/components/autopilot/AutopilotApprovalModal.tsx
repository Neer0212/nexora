"use client"

import React, { useState } from "react"
import { CheckCircle2, X, ShieldAlert } from "lucide-react"
import type { AutopilotActionRecord } from "@/lib/autopilot-types"

interface AutopilotApprovalModalProps {
  action: AutopilotActionRecord | null
  isOpen: boolean
  onClose: () => void
  onConfirm: (actionId: string, notes?: string) => Promise<void>
  isSubmitting: boolean
  errorMessage?: string | null
}

export default function AutopilotApprovalModal({
  action,
  isOpen,
  onClose,
  onConfirm,
  isSubmitting,
  errorMessage,
}: AutopilotApprovalModalProps) {
  const [notes, setNotes] = useState("")

  if (!isOpen || !action) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await onConfirm(action.id, notes.trim() || undefined)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approval-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-5 border-b border-border-subtle dark:border-border-strong">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-status-info-bg dark:bg-status-info-bg/50 text-status-info-text dark:text-status-info-text">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 id="approval-modal-title" className="text-base font-bold text-text-primary dark:text-text-primary">
                Approve Action
              </h3>
              <p className="text-xs text-text-muted">
                Action Governance Authorization
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-text-muted hover:text-text-secondary dark:hover:text-text-primary hover:bg-surface-subtle dark:hover:bg-surface transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMessage && <p role="alert" className="text-sm text-status-danger-text">{errorMessage}</p>}
          <div className="rounded-xl border border-border-default dark:border-border-strong bg-canvas/60 dark:bg-surface/40 p-3.5 text-xs">
            <span className="text-[10px] uppercase font-semibold text-text-muted tracking-wider">
              Selected Proposed Action
            </span>
            <div className="font-semibold text-text-primary dark:text-text-primary mt-1">
              {action.title}
            </div>
            <div className="text-text-muted mt-0.5">{action.expectedImpact}</div>
          </div>

          <div className="rounded-xl border border-status-info-border dark:border-status-info-border/60 bg-status-info-bg/50 dark:bg-status-info-bg/20 p-3 text-xs text-status-info-text dark:text-status-info-text flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-status-info-text dark:text-status-info-text shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Simulated Execution Guard: </span>
              Authorizing this action permits safe simulated execution in the sandbox. It does not perform live purchases, change prices, or modify supplier records.
            </div>
          </div>

          <div>
            <label
              htmlFor="approval-notes"
              className="block text-xs font-semibold text-text-secondary dark:text-text-primary mb-1"
            >
              Approval Notes (Optional)
            </label>
            <textarea
              id="approval-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Approved for simulated replenishment batch Q4."
              className="w-full p-2.5 text-xs rounded-xl border border-border-default dark:border-border-strong bg-canvas/50 dark:bg-surface/50 text-text-primary dark:text-text-primary focus:outline-hidden focus:ring-2 focus:rinring-focus-ring"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium rounded-xl border border-border-default dark:border-border-strong hover:bg-canvas dark:hover:bg-surface text-text-secondary dark:text-text-primary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-brand-action hover:bg-brand-action-hover text-brand-action-ink cursor-pointer transition shadow-xs disabled:opacity-50"
            >
              {isSubmitting ? "Approving..." : "Confirm Approval"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
