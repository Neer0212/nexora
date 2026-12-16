"use client"

import { NexoraError } from "@/components/shared/NexoraError"

export default function BrainError({ reset }: { reset: () => void }) {
  return (
    <div className="px-4 py-12">
      <NexoraError
        title="Business intelligence is unavailable"
        message="Nexora couldn’t load your business data reliably. Try again before relying on these figures or insights."
        reset={reset}
      />
    </div>
  )
}
