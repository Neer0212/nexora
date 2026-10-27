"use client"

import { NexoraError } from "@/components/shared/NexoraError"

export default function AutopsyError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <NexoraError
        title="Business Autopsy Error"
        message={error.message || "Failed to analyze business health records. Please try again."}
        errorType="UNKNOWN_ERROR"
        reset={reset}
      />
    </div>
  )
}
