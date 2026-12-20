"use client"

import React from "react"
import { AlertTriangle, ShieldAlert, WifiOff, XCircle, RotateCcw } from "lucide-react"

export type ErrorType =
  | "AUTH_REQUIRED"
  | "DATA_ACCESS_DENIED"
  | "NETWORK_ERROR"
  | "UNKNOWN_ERROR"

export interface NexoraErrorProps {
  title?: string
  message?: string
  errorType?: ErrorType
  reset?: () => void
}

/**
 * Standard error state presentation across Nexora route error boundaries.
 * Restyled with Warm Neutral design tokens and semantic status palettes.
 */
export function NexoraError({
  title = "An Error Occurred",
  message = "Something went wrong while processing your request.",
  errorType = "UNKNOWN_ERROR",
  reset,
}: NexoraErrorProps) {
  const getIcon = () => {
    switch (errorType) {
      case "AUTH_REQUIRED":
        return (
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-status-warning-border bg-status-warning-bg text-status-warning-text shadow-xs">
            <ShieldAlert className="h-6 w-6" />
          </div>
        )
      case "DATA_ACCESS_DENIED":
        return (
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-status-danger-border bg-status-danger-bg text-status-danger-text shadow-xs">
            <AlertTriangle className="h-6 w-6" />
          </div>
        )
      case "NETWORK_ERROR":
        return (
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-status-neutral-border bg-status-neutral-bg text-status-neutral-text shadow-xs">
            <WifiOff className="h-6 w-6" />
          </div>
        )
      default:
        return (
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-status-danger-border bg-status-danger-bg text-status-danger-text shadow-xs">
            <XCircle className="h-6 w-6" />
          </div>
        )
    }
  }

  return (
    <div className="flex flex-col items-center justify-center p-8 sm:p-10 bg-surface rounded-2xl shadow-xs border border-border-default text-center max-w-md mx-auto my-8">
      {getIcon()}
      <h3 className="text-lg sm:text-xl font-semibold text-text-primary tracking-tight mb-2">
        {title}
      </h3>
      <p className="text-sm text-text-primary leading-relaxed mb-6 max-w-sm">
        {message}
      </p>

      {reset && (
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-surface-inverse text-text-inverse text-xs font-semibold rounded-lg shadow-xs hover:bg-brand-action-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Try Again
        </button>
      )}
    </div>
  )
}

export default NexoraError
