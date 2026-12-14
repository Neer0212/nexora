"use client"

import { NexoraError } from "@/components/shared/NexoraError"

export default function ReportsError({ retry, reset }: { retry?: () => void; reset?: () => void }) {
  return (
    <div className="px-4 py-12">
      <NexoraError
        title="Reports are unavailable"
        message="Nexora couldn’t load the workspace data needed for this report. Try again before relying on any figures."
        reset={retry ?? reset ?? (() => window.location.reload())}
      />
    </div>
  )
}
