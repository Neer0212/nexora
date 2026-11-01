export default function AutopilotLoading() {
  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-8 animate-pulse">
      {/* Breadcrumb Skeleton */}
      <div className="h-4 w-48 bg-stone-200 dark:bg-stone-800 rounded" />

      {/* Header Skeleton */}
      <div className="space-y-2 pb-2 border-b border-stone-200 dark:border-stone-800">
        <div className="h-4 w-36 bg-stone-200 dark:bg-stone-800 rounded" />
        <div className="h-8 w-64 bg-stone-200 dark:bg-stone-800 rounded" />
        <div className="h-4 w-96 bg-stone-200 dark:bg-stone-800 rounded" />
      </div>

      {/* KPI Cards Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-900"
          />
        ))}
      </div>

      {/* Filter Bar Skeleton */}
      <div className="h-14 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-900" />

      {/* Feed Cards Skeleton */}
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-40 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-900"
          />
        ))}
      </div>
    </div>
  )
}
