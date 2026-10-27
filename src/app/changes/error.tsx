"use client"

import { NexoraError } from "@/components/shared/NexoraError"

export default function ChangesError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <NexoraError
        title="Variance Tracking Error"
        message={error.message || "Failed to calculate period-over-period variance. Please try again."}
        errorType="UNKNOWN_ERROR"
        reset={reset}
      />
    </div>
  )
}
