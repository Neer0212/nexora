"use client"

import { NexoraError } from "@/components/shared/NexoraError"

export default function GoalsError({ retry, reset }: { retry?: () => void; reset?: () => void }) {
  return (
    <div className="px-4 py-12">
      <NexoraError
        title="Goals and targets are unavailable"
        message="Nexora couldn’t load your performance or saved targets. No default values have been substituted."
        reset={retry ?? reset ?? (() => window.location.reload())}
      />
    </div>
  )
}
