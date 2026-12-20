import React from "react"

export interface SectionHeaderProps {
  eyebrow?: string
  title: string
  description?: string
  badge?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}

/**
 * Standard page and section header for Nexora.
 *
 * Implements the Warm Neutral editorial typography hierarchy:
 * - Eyebrow: text-[11px] font-semibold uppercase tracking-wider text-text-secondary
 * - Title: text-2xl sm:text-3xl font-semibold tracking-tight text-text-primary
 * - Description: text-sm text-text-primary leading-relaxed
 * - Badge & Actions: aligned responsive slots for provenance and tools
 */
export function SectionHeader({
  eyebrow,
  title,
  description,
  badge,
  actions,
  className = "",
}: SectionHeaderProps) {
  return (
    <div
      className={`flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between pb-6 border-b border-border-default mb-6 ${className}`.trim()}
    >
      <div className="min-w-0 flex-1">
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-1">
            {eyebrow}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-text-primary">
            {title}
          </h1>
          {badge && <div className="shrink-0">{badge}</div>}
        </div>
        {description && (
          <p className="mt-1.5 text-sm text-text-primary leading-relaxed max-w-3xl">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:self-center">
          {actions}
        </div>
      )}
    </div>
  )
}
