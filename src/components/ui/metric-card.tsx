"use client"

import React from "react"
import { TrendingUp, TrendingDown, Minus } from "lucide-react"

export type MetricLayout = "standard" | "compact" | "detailed"

export interface MetricCardProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string
  value: string | number
  detail?: string
  description?: string
  icon?: React.ElementType | React.ReactNode
  period?: string | null
  changePercent?: number | null
  changeLabel?: string | null
  hasBaseline?: boolean
  layout?: MetricLayout
  badge?: React.ReactNode
}

export function MetricCard({
  label,
  value,
  detail,
  description,
  icon: IconOrNode,
  period,
  changePercent,
  changeLabel,
  hasBaseline = true,
  layout = "standard",
  badge,
  className = "",
  ...props
}: MetricCardProps) {
  // Render icon whether it's a component or node
  const renderIcon = () => {
    if (!IconOrNode) return null
    if (React.isValidElement(IconOrNode)) return IconOrNode
    if (typeof IconOrNode === "function" || typeof IconOrNode === "object") {
      const IconComponent = IconOrNode as React.ElementType
      return <IconComponent className="h-4 w-4 text-text-secondary" />
    }
    return null
  }

  // Comparison pill
  const renderComparison = () => {
    if (!hasBaseline || changePercent === null || changePercent === undefined) {
      if (changeLabel) {
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted bg-surface-subtle px-2 py-0.5 rounded-full border border-border-default">
            <Minus className="h-3 w-3 text-text-secondary" />
            {changeLabel}
          </span>
        )
      }
      return null
    }

    const isPositive = changePercent > 0
    const isZero = changePercent === 0

    return (
      <span
        className={[
          "inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border",
          isZero
            ? "bg-status-neutral-bg text-status-neutral-text border-status-neutral-border"
            : isPositive
            ? "bg-status-success-bg text-status-success-text border-status-success-border"
            : "bg-status-danger-bg text-status-danger-text border-status-danger-border",
        ].join(" ")}
      >
        {isZero ? (
          <Minus className="h-3 w-3" />
        ) : isPositive ? (
          <TrendingUp className="h-3 w-3" />
        ) : (
          <TrendingDown className="h-3 w-3" />
        )}
        <span>{changeLabel ?? `${isPositive ? "+" : ""}${changePercent.toFixed(1)}%`}</span>
      </span>
    )
  }

  if (layout === "compact") {
    return (
      <div
        className={[
          "rounded-xl border border-border-default bg-surface p-3.5 transition-all duration-150 hover:border-border-default/90",
          className,
        ].join(" ")}
        {...props}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-text-muted truncate">{label}</p>
          {IconOrNode && (
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-subtle text-text-secondary">
              {renderIcon()}
            </div>
          )}
        </div>
        <p className="mt-1 text-lg font-semibold tracking-tight text-text-primary font-mono tabular-nums">
          {value}
        </p>
        {(detail || description) && (
          <p className="mt-0.5 text-[11px] text-text-muted truncate">{detail ?? description}</p>
        )}
      </div>
    )
  }

  return (
    <div
      className={[
        "rounded-xl border border-border-default bg-surface p-5 transition-all duration-150 hover:border-border-default/80 shadow-xs",
        className,
      ].join(" ")}
      {...props}
    >
      {/* Header Row: Label + Icon / Badge */}
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium tracking-tight text-text-muted uppercase">
          {label}
        </p>
        <div className="flex items-center gap-1.5 shrink-0">
          {badge}
          {IconOrNode && (
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-subtle text-text-secondary border border-border-default/60">
              {renderIcon()}
            </div>
          )}
        </div>
      </div>

      {/* Main Metric Value */}
      <div className="mt-3.5 flex items-baseline gap-2.5">
        <span className="text-2xl sm:text-3xl font-semibold tracking-tight text-text-primary font-mono tabular-nums">
          {value}
        </span>
      </div>

      {/* Footer / Context Row: Comparison delta, period, detail */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border-subtle text-xs">
        <div className="flex items-center gap-2">
          {renderComparison()}
          {period && (
            <span className="text-[11px] text-text-muted font-normal">
              {period}
            </span>
          )}
        </div>

        {(detail || description) && (
          <p className="text-[11px] text-text-muted font-normal truncate max-w-full">
            {detail ?? description}
          </p>
        )}
      </div>
    </div>
  )
}

export default MetricCard
