"use client"

import React from "react"
import type { RecommendationRecord } from "@/lib/recommendations-types"
import { Badge } from "@/components/ui/badge"
import {
  ArrowRight,
  Boxes,
  Building2,
  DollarSign,
  TrendingDown,
  Users,
  CheckCircle2,
  Clock,
  Sparkles,
  ShieldCheck,
} from "lucide-react"

export interface RecommendationCardProps {
  recommendation: RecommendationRecord
  isSelected: boolean
  onSelect: (id: string) => void
  currencyCode: string
}

function getCategoryIcon(category: RecommendationRecord["category"]) {
  switch (category) {
    case "revenue":
      return <DollarSign className="h-3.5 w-3.5" />
    case "inventory":
      return <Boxes className="h-3.5 w-3.5" />
    case "supplier":
      return <Building2 className="h-3.5 w-3.5" />
    case "expense":
      return <TrendingDown className="h-3.5 w-3.5" />
    case "customer":
      return <Users className="h-3.5 w-3.5" />
    default:
      return <Sparkles className="h-3.5 w-3.5" />
  }
}

function getPriorityBadge(priority: RecommendationRecord["priority"]) {
  switch (priority) {
    case "critical":
      return (
        <Badge variant="danger" className="uppercase text-[10px] tracking-wider font-semibold">
          Critical
        </Badge>
      )
    case "high":
      return (
        <Badge variant="warning" className="uppercase text-[10px] tracking-wider font-semibold">
          High
        </Badge>
      )
    case "medium":
      return (
        <Badge variant="neutral" className="uppercase text-[10px] tracking-wider font-semibold">
          Medium
        </Badge>
      )
    case "low":
      return (
        <Badge variant="neutral" className="uppercase text-[10px] tracking-wider text-text-secondary font-medium">
          Low
        </Badge>
      )
  }
}

function getStatusBadge(status: RecommendationRecord["status"]) {
  switch (status) {
    case "new":
    case "reviewed":
      return <span className="rounded border border-border-default bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold capitalize text-text-secondary">{status} (legacy)</span>
    case "pending":
      return null
    case "accepted":
      return (
        <span className="inline-flex items-center gap-1 rounded bg-brand-wash px-2 py-0.5 text-[10px] font-semibold text-brand-link border border-status-info-border">
          <Clock className="h-2.5 w-2.5" />
          Accepted
        </span>
      )
    case "in_progress":
      return (
        <span className="inline-flex items-center gap-1 rounded bg-status-warning-bg px-2 py-0.5 text-[10px] font-semibold text-status-warning-text border border-status-warning-border">
          <Clock className="h-2.5 w-2.5 animate-pulse" />
          In Progress
        </span>
      )
    case "completed":
      return (
        <span className="inline-flex items-center gap-1 rounded bg-status-success-bg px-2 py-0.5 text-[10px] font-semibold text-status-success-text border border-status-success-border">
          <CheckCircle2 className="h-2.5 w-2.5" />
          Completed
        </span>
      )
    case "dismissed":
      return (
        <span className="inline-flex items-center gap-1 rounded bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold text-text-secondary border border-border-default">
          Dismissed
        </span>
      )
    case "expired":
      return (
        <span className="inline-flex items-center gap-1 rounded bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold text-text-muted border border-border-default">
          Expired
        </span>
      )
  }
}

export function RecommendationCard({
  recommendation,
  isSelected,
  onSelect,
}: RecommendationCardProps) {
  const {
    id,
    title,
    shortDescription,
    category,
    priority,
    priorityScore,
    confidence,
    potentialImpact,
    estimatedEffort,
    status,
    affectedEntities,
  } = recommendation

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onSelect(id)
        }
      }}
      className={`group relative rounded-xl border p-4 sm:p-5 transition-all duration-150 cursor-pointer text-left ${
        isSelected
          ? "border-border-strong bg-surface shadow-md ring-1 ring-focus-ring"
          : "border-border-default bg-surface hover:border-border-default/80 hover:bg-surface-subtle/20 shadow-xs"
      }`}
      aria-label={`View recommendation: ${title}`}
    >
      {/* ── Top Metadata Bar ────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-md border border-border-default bg-surface-subtle/60 px-2 py-0.5 text-[11px] font-semibold capitalize text-text-primary">
            {getCategoryIcon(category)}
            <span>{category}</span>
          </span>
          {getPriorityBadge(priority)}
          {getStatusBadge(status)}
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono text-text-secondary">
          <span className="inline-flex items-center gap-1" title="Evidence confidence">
            <ShieldCheck className={`h-3 w-3 ${confidence !== null && confidence !== undefined ? "text-status-success-text" : "text-text-secondary/60"}`} />
            <span>{confidence !== null && confidence !== undefined ? `${confidence}% Conf.` : "Uncalculated"}</span>
          </span>
          <span className="text-text-inverse">•</span>
          <span>Score {priorityScore}</span>
        </div>
      </div>

      {/* ── Title & Description ─────────────────────────────────────────── */}
      <h3 className="text-sm sm:text-base font-semibold text-text-primary tracking-tight group-hover:text-text-primary transition-colors">
        {title}
      </h3>
      <p className="mt-1 text-xs text-text-secondary leading-relaxed line-clamp-2">
        {shortDescription}
      </p>

      {/* ── Impact & Action Excerpt ─────────────────────────────────────── */}
      <div className="mt-3.5 pt-3 border-t border-border-default/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-medium text-status-success-text">
          <span className="font-semibold text-[11px] text-text-secondary uppercase tracking-wider">
            Impact:
          </span>
          <span className="truncate max-w-xs">{potentialImpact}</span>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto text-[11px] text-text-secondary">
          <span className="capitalize">Effort: {estimatedEffort}</span>
          {affectedEntities.length > 0 && (
            <>
              <span className="text-text-inverse">•</span>
              <span className="truncate max-w-[120px]">
                {affectedEntities[0].name}
              </span>
            </>
          )}
          <ArrowRight className="h-3.5 w-3.5 text-text-secondary group-hover:translate-x-0.5 transition-transform" />
        </div>
      </div>
    </div>
  )
}
