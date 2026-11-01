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
      <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 mb-4 border border-amber-200 dark:border-amber-900/60">
        <Bot className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100 mb-2">
        Unable to load Autopilot
      </h2>
      <p className="text-sm text-stone-600 dark:text-stone-400 max-w-md mb-6">
        An error occurred while loading action governance and simulation data.
      </p>
      <button
        onClick={reset}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-semibold hover:bg-stone-800 dark:hover:bg-white transition cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Try again
      </button>
    </div>
  )
}
