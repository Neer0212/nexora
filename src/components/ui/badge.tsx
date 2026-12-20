"use client"

import React from "react"

export type BadgeVariant = "success" | "warning" | "danger" | "neutral" | "accent"
export type BadgeSize = "sm" | "md"

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  size?: BadgeSize
  status?: string
  dot?: boolean
}

const variantStyles: Record<BadgeVariant, string> = {
  success:
    "bg-status-success-bg text-status-success-text border-status-success-border",
  warning:
    "bg-status-warning-bg text-status-warning-text border-status-warning-border",
  danger:
    "bg-status-danger-bg text-status-danger-text border-status-danger-border",
  neutral:
    "bg-status-neutral-bg text-status-neutral-text border-status-neutral-border",
  accent:
    "bg-surface-subtle text-text-primary border-border-default",
}

const dotColors: Record<BadgeVariant, string> = {
  success: "bg-status-success-text",
  warning: "bg-status-warning-text",
  danger: "bg-status-danger-text",
  neutral: "bg-surface-inverse",
  accent: "bg-surface-inverse",
}

/**
 * Infer the semantic badge variant from common business status strings
 * without changing underlying business classification.
 */
export function inferBadgeVariant(status: string): BadgeVariant {
  const s = status.toLowerCase().trim()

  // 1. Danger / Out of Stock / Overdue / High Risk / Verified Risk
  if (
    s.includes("stockout") ||
    s.includes("out of stock") ||
    s.includes("critical") ||
    s.includes("verified risk") ||
    s.includes("high risk") ||
    s.includes("over budget") ||
    s.includes("overdue") ||
    s.includes("delayed") ||
    s.includes("danger") ||
    s.includes("cancelled") ||
    s.includes("returned")
  ) {
    return "danger"
  }

  // 2. Warning / Low Stock / Insufficient Evidence / Attention
  if (
    s.includes("low stock") ||
    s.includes("low runway") ||
    s.includes("medium risk") ||
    s.includes("at risk") ||
    s.includes("watch") ||
    s.includes("insufficient evidence") ||
    s.includes("warning") ||
    s.includes("unverified") ||
    s.includes("demo")
  ) {
    return "warning"
  }

  // 3. Success / Healthy / Low Risk / On Track
  if (
    s.includes("low risk") ||
    s.includes("healthy") ||
    s.includes("on track") ||
    s.includes("completed") ||
    s.includes("active") ||
    s.includes("ready") ||
    (s.includes("verified") && !s.includes("risk")) ||
    s.includes("success")
  ) {
    return "success"
  }

  // 4. Neutral / Operational / Uploaded / Baseline Unavailable
  return "neutral"
}

export function Badge({
  variant,
  size = "md",
  status,
  dot = false,
  className = "",
  children,
  ...props
}: BadgeProps) {
  // Use explicit variant or infer from status string / children text
  const effectiveVariant: BadgeVariant =
    variant ??
    (status
      ? inferBadgeVariant(status)
      : typeof children === "string"
      ? inferBadgeVariant(children)
      : "neutral")

  const sizeClasses =
    size === "sm"
      ? "px-2 py-0.5 text-[10px] gap-1"
      : "px-2.5 py-0.5 text-xs gap-1.5"

  return (
    <span
      className={[
        "inline-flex items-center font-medium border rounded-full tracking-tight select-none",
        variantStyles[effectiveVariant],
        sizeClasses,
        className,
      ].join(" ")}
      {...props}
    >
      {dot && (
        <span
          className={[
            "rounded-full shrink-0",
            size === "sm" ? "h-1 w-1" : "h-1.5 w-1.5",
            dotColors[effectiveVariant],
          ].join(" ")}
          aria-hidden="true"
        />
      )}
      {children ?? status}
    </span>
  )
}

/**
 * Named alias of Badge for data provenance and source indicators.
 * Reuses the existing Badge implementation without code duplication.
 */
export const ProvenancePill = Badge
export type ProvenancePillProps = BadgeProps

export default Badge
