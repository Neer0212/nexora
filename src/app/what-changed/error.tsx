"use client"

import { NexoraError } from "@/components/shared/NexoraError"

export default function WhatChangedError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-12 sm:px-6 lg:px-8">
      <NexoraError
        title="Failed to load What Changed intelligence"
        message={error.message || "We encountered an issue computing operational change intelligence for your workspace."}
        reset={reset}
      />
    </div>
  )
}
