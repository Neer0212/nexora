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
      <div className="w-full max-w-lg rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-5 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400">
              <XCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="rejection-modal-title" className="text-base font-bold text-stone-900 dark:text-stone-100">
                Reject Action
              </h3>
              <p className="text-xs text-stone-500">
                Action Governance Decision
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMessage && <p role="alert" className="text-sm text-rose-700">{errorMessage}</p>}
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-950/40 p-3.5 text-xs">
            <span className="text-[10px] uppercase font-semibold text-stone-400 tracking-wider">
              Target Action
            </span>
            <div className="font-semibold text-stone-900 dark:text-stone-100 mt-1">
              {action.title}
            </div>
          </div>

          <div>
            <label
              htmlFor="rejection-reason"
              className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
            >
              Reason for Rejection (Optional)
            </label>
            <textarea
              id="rejection-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Supplier already notified via separate agreement; inventory coverage adequate."
              className="w-full p-2.5 text-xs rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:ring-2 focus:ring-stone-400"
            />
            <p className="text-[11px] text-stone-400 mt-1">
              Recorded in the immutable action audit trail.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white cursor-pointer transition shadow-xs disabled:opacity-50"
            >
              {isSubmitting ? "Rejecting..." : "Confirm Rejection"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
