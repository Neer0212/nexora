"use client"

import { useEffect } from "react"
import { Bot, RefreshCw } from "lucide-react"

export default function AutopilotError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Autopilot error:", error)
  }, [error])

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-16 sm:px-6 lg:px-8 flex flex-col items-center justify-center text-center">
      <div className="p-3.5 rounded-2xl bg-status-warning-bg dark:bg-status-warning-bg/40 text-status-warning-text dark:text-status-warning-text mb-4 border border-status-warning-border dark:border-status-warning-border/60">
        <Bot className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-bold text-text-primary dark:text-text-primary mb-2">
        Unable to load Autopilot
      </h2>
      <p className="text-sm text-text-secondary dark:text-text-primary max-w-md mb-6">
        An error occurred while loading action governance and simulation data.
      </p>
      <button
        onClick={reset}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-action text-brand-action-ink text-xs font-semibold hover:bg-brand-action-hover transition cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Try again
      </button>
    </div>
  )
}
