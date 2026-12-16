"use client"

import { NexoraError } from "@/components/shared/NexoraError"

export default function AutopsyError({
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <NexoraError
        title="Business Autopsy Error"
        message="Business intelligence could not be loaded reliably. Please try again."
        errorType="UNKNOWN_ERROR"
        reset={retry}
      />
    </div>
  )
}
