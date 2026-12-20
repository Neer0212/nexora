"use client"

import React, { useState } from "react"
import { XCircle, X } from "lucide-react"
import type { AutopilotActionRecord } from "@/lib/autopilot-types"

interface AutopilotRejectionModalProps {
  action: AutopilotActionRecord | null
  isOpen: boolean
  onClose: () => void
  onConfirm: (actionId: string, reason?: string) => Promise<void>
  isSubmitting: boolean
  errorMessage?: string | null
}

export default function AutopilotRejectionModal({
  action,
  isOpen,
  onClose,
  onConfirm,
  isSubmitting,
  errorMessage,
}: AutopilotRejectionModalProps) {
  const [reason, setReason] = useState("")

  if (!isOpen || !action) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await onConfirm(action.id, reason.trim() || undefined)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rejection-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-5 border-b border-border-subtle dark:border-border-strong">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-status-danger-bg dark:bg-status-danger-bg/50 text-status-danger-text dark:text-status-danger-text">
              <XCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="rejection-modal-title" className="text-base font-bold text-text-primary dark:text-text-primary">
                Reject Action
              </h3>
              <p className="text-xs text-text-muted">
                Action Governance Decision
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
              Target Action
            </span>
            <div className="font-semibold text-text-primary dark:text-text-primary mt-1">
              {action.title}
            </div>
          </div>

          <div>
            <label
              htmlFor="rejection-reason"
              className="block text-xs font-semibold text-text-secondary dark:text-text-primary mb-1"
            >
              Reason for Rejection (Optional)
            </label>
            <textarea
              id="rejection-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Supplier already notified via separate agreement; inventory coverage adequate."
              className="w-full p-2.5 text-xs rounded-xl border border-border-default dark:border-border-strong bg-canvas/50 dark:bg-surface/50 text-text-primary dark:text-text-primary focus:outline-hidden focus:ring-2 focus:rinring-focus-ring"
            />
            <p className="text-[11px] text-text-muted mt-1">
              Recorded in the immutable action audit trail.
            </p>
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
              className="cursor-pointer rounded-lg border border-status-danger-border bg-status-danger-bg px-4 py-2 text-xs font-semibold text-status-danger-text transition hover:border-status-danger-text disabled:opacity-50"
            >
              {isSubmitting ? "Rejecting..." : "Confirm Rejection"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
