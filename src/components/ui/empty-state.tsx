import React from "react"
import Link from "next/link"
import { Database, Plus } from "lucide-react"

export interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description: string
  ctaLabel?: string
  ctaHref?: string
  onAction?: () => void
  action?: React.ReactNode
  className?: string
}

/**
 * Standard Warm Neutral empty state component.
 *
 * Used across analytical, operational, and inventory pages when no records
 * or filter matches exist.
 */
export function EmptyState({
  icon,
  title,
  description,
  ctaLabel,
  ctaHref,
  onAction,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-bone bg-surface/40 p-8 sm:p-12 text-center shadow-xs ${className}`.trim()}
    >
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-bone bg-parchment text-shadow shadow-xs">
        {icon ?? <Database className="h-6 w-6 text-taupe" />}
      </div>

      <h3 className="text-base font-semibold text-shadow">{title}</h3>

      <p className="mt-2 text-sm leading-relaxed text-gunmetal max-w-md mx-auto">
        {description}
      </p>

      {action ? (
        <div className="mt-6">{action}</div>
      ) : ctaLabel && ctaHref ? (
        <Link
          href={ctaHref}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-shadow px-4 py-2 text-xs font-medium text-parchment shadow-xs transition hover:bg-gunmetal"
        >
          <Plus className="h-3.5 w-3.5" />
          {ctaLabel}
        </Link>
      ) : ctaLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-shadow px-4 py-2 text-xs font-medium text-parchment shadow-xs transition hover:bg-gunmetal"
        >
          <Plus className="h-3.5 w-3.5" />
          {ctaLabel}
        </button>
      ) : null}
    </div>
  )
}
