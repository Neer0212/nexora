import { TableSkeleton } from "@/components/shared/LoadingSkeleton"

export default function WhatChangedLoading() {
  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-8">
      <div className="h-6 w-48 bg-surface-subtle dark:bg-surface rounded-md animate-pulse" />
      <div className="space-y-2">
        <div className="h-8 w-64 bg-surface-subtle dark:bg-surface rounded-lg animate-pulse" />
        <div className="h-4 w-96 bg-surface-subtle dark:bg-surface rounded-md animate-pulse" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 bg-surface-subtle dark:bg-surface rounded-2xl animate-pulse" />
        ))}
      </div>
      <div className="h-10 w-full bg-surface-subtle dark:bg-surface rounded-xl animate-pulse" />
      <TableSkeleton />
    </div>
  )
}
