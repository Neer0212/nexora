"use client"

import { useEffect } from "react"
import { AlertCircle } from "lucide-react"

export default function SuppliersError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="p-6 max-w-7xl mx-auto flex flex-col items-center justify-center min-h-[50vh]">
      <div className="bg-surface p-8 rounded-xl border border-border-default shadow-sm text-center max-w-md w-full">
        <div className="w-16 h-16 bg-status-danger-bg/10 rounded-full flex items-center justify-center mx-auto mb-6 text-status-danger-text">
          <span title="Error"><AlertCircle className="w-8 h-8" /></span>
        </div>
        <h2 className="text-2xl font-semibold text-text-primary mb-2">Something went wrong!</h2>
        <p className="text-text-muted mb-8">We couldn&apos;t load your suppliers. Please try again.</p>
        <button
          onClick={() => reset()}
          className="w-full py-3 bg-surface-inverse text-text-inverse rounded-xl font-medium hover:bg-brand-action-hover transition-colors"
        >
          Try again
        </button>
      </div>
    </div>
  )
}
