"use client"

import { NexoraError } from "@/components/shared/NexoraError"

export default function InventoryError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <NexoraError
        title="Inventory Investigation Error"
        message={error.message || "Failed to load warehouse stock and valuation records. Please try again."}
        errorType="UNKNOWN_ERROR"
        reset={reset}
      />
    </div>
  )
}
