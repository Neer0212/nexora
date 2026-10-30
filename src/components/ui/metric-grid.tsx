import React from "react"

export type MetricGridColumns = 1 | 2 | 3 | 4

export interface MetricGridProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  columns?: MetricGridColumns
  className?: string
}

const columnClasses: Record<MetricGridColumns, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
}

/**
 * Standard layout container for KPI collections and MetricCards.
 *
 * Implements the responsive grid rule:
 * - 1 column on mobile (<640px)
 * - 2 columns on tablets (640px - 1023px)
 * - 4 columns on desktop (>=1024px) [or user-specified column ceiling]
 */
export function MetricGrid({
  children,
  columns = 4,
  className = "",
  ...props
}: MetricGridProps) {
  const colClass = columnClasses[columns] ?? columnClasses[4]

  return (
    <div
      className={`grid gap-4 ${colClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  )
}
