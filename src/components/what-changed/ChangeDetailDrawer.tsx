"use client"

import React, { useEffect, useRef } from "react"
import Link from "next/link"
import {
  X,
  Calendar,
  ExternalLink,
  ShieldCheck,
  Info,
  Bot,
} from "lucide-react"
import type { ChangeRecord, RelatedChangeAssociation } from "@/lib/what-changed-types"
import { formatCurrency } from "@/lib/data-utils"

interface ChangeDetailDrawerProps {
  change: ChangeRecord | null
  onClose: () => void
  currencyCode?: string
  relatedObservations?: RelatedChangeAssociation[]
}

export default function ChangeDetailDrawer({
  change,
  onClose,
  currencyCode = "USD",
  relatedObservations = [],
}: ChangeDetailDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null)

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    if (change) {
      window.addEventListener("keydown", handleKeyDown)
      document.body.style.overflow = "hidden"
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = ""
    }
  }, [change, onClose])

  if (!change) return null

  const formatVal = (val: number | null) => {
    if (val === null || val === undefined) return "Unavailable"
    if (
      change.metricId.includes("sales") ||
      change.metricId.includes("expenses") ||
      change.metricId.includes("aov") ||
      change.metricId.includes("returns") ||
      change.metricId.includes("valuation") ||
      change.metricId.includes("spend")
    ) {
      return formatCurrency(val, currencyCode)
    }
    if (change.metricId.includes("rate") || change.metricId.includes("share")) {
      return `${val.toFixed(1)}%`
    }
    return val.toLocaleString()
  }

  // Find associated cross-domain observations involving this change
  const myObservations = relatedObservations.filter(
    (obs) => obs.sourceChangeId === change.id || obs.targetChangeId === change.id
  )

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-surface-inverse/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div
          ref={drawerRef}
          className="w-screen max-w-xl bg-surface dark:bg-surface border-l border-border-default dark:border-border-strong shadow-2xl flex flex-col h-full animate-in slide-in-from-right duration-300"
        >
          {/* Header */}
          <div className="p-6 border-b border-border-default dark:border-border-strong flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border bg-surface-subtle text-text-secondary dark:bg-surface dark:text-text-primary dark:border-border-strong">
                  {change.domain}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border bg-status-danger-bg text-status-danger-text border-status-danger-border dark:bg-status-danger-bg/40 dark:text-status-danger-text dark:border-status-danger-border/50">
                  {change.significance} significance
                </span>
                {change.entityName && (
                  <span className="text-xs text-text-muted font-mono">
                    {change.entityName}
                  </span>
                )}
              </div>
              <h2
                id="drawer-title"
                className="text-lg font-bold text-text-primary dark:text-text-primary"
              >
                {change.title}
              </h2>
            </div>

            <button
              onClick={onClose}
              aria-label="Close detail panel"
              className="p-2 rounded-xl text-text-muted hover:text-text-secondary dark:hover:text-text-primary hover:bg-surface-subtle dark:hover:bg-surface transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Factual Summary */}
            <div className="p-4 rounded-xl bg-canvas dark:bg-surface/50 border border-border-default dark:border-border-strong">
              <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-1">
                Factual Finding
              </div>
              <p className="text-sm text-text-primary dark:text-text-primary leading-relaxed">
                {change.summary}
              </p>
            </div>

            {/* Comparison Windows Card */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted dark:text-text-primary mb-3 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-text-muted" />
                Comparison Window Baseline
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-border-default dark:border-border-strong bg-canvas/50 dark:bg-surface">
                  <div className="text-text-muted font-medium">Prior 30-Day Window</div>
                  <div className="font-mono font-semibold text-text-primary dark:text-text-primary mt-1">
                    {change.previousWindow.start} to {change.previousWindow.end}
                  </div>
                  <div className="text-[11px] text-text-muted mt-0.5">30 complete calendar days</div>
                </div>

                <div className="p-3.5 rounded-xl border border-border-default dark:border-border-strong bg-canvas/50 dark:bg-surface">
                  <div className="text-text-muted font-medium">Current 30-Day Window</div>
                  <div className="font-mono font-semibold text-text-primary dark:text-text-primary mt-1">
                    {change.currentWindow.start} to {change.currentWindow.end}
                  </div>
                  <div className="text-[11px] text-text-muted mt-0.5">Adjacent trailing window</div>
                </div>
              </div>
            </div>

            {/* Quantitative Variance Grid */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted dark:text-text-primary mb-3">
                Quantitative Comparison
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl border border-border-default dark:border-border-strong">
                  <div className="text-[10px] text-text-muted uppercase font-semibold">Prior Value</div>
                  <div className="text-sm font-mono font-semibold text-text-secondary dark:text-text-primary mt-0.5">
                    {formatVal(change.previousValue)}
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-border-default dark:border-border-strong bg-canvas/50 dark:bg-surface/30">
                  <div className="text-[10px] text-text-muted uppercase font-semibold">Current Value</div>
                  <div className="text-sm font-mono font-bold text-text-primary dark:text-text-primary mt-0.5">
                    {formatVal(change.currentValue)}
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-border-default dark:border-border-strong">
                  <div className="text-[10px] text-text-muted uppercase font-semibold">Absolute Delta</div>
                  <div className="text-sm font-mono font-semibold text-text-primary dark:text-text-primary mt-0.5">
                    {change.absoluteDelta !== null
                      ? `${change.absoluteDelta >= 0 ? "+" : ""}${formatVal(change.absoluteDelta)}`
                      : "—"}
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-border-default dark:border-border-strong">
                  <div className="text-[10px] text-text-muted uppercase font-semibold">Variance %</div>
                  <div className="text-sm font-mono font-bold text-text-primary dark:text-text-primary mt-0.5">
                    {change.percentageDelta !== null
                      ? `${change.percentageDelta >= 0 ? "+" : ""}${change.percentageDelta.toFixed(1)}%`
                      : change.direction === "new"
                      ? "New"
                      : change.direction === "resolved"
                      ? "Zero"
                      : "—"}
                  </div>
                </div>
              </div>
            </div>

            {/* Evidence & Provenance Trail */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted dark:text-text-primary mb-3 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-status-success-text dark:text-status-success-text" />
                Verified Evidence & Traceability
              </h3>
              <div className="space-y-2.5">
                {change.evidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface/50 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-text-primary dark:text-text-primary">
                        {ev.label}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-surface-subtle dark:bg-surface text-text-secondary dark:text-text-primary">
                        {ev.classification.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-text-secondary dark:text-text-primary leading-relaxed">
                      {ev.detail}
                    </p>
                    {ev.sourceTable && (
                      <div className="text-[11px] text-text-muted font-mono pt-1">
                        Source table: <span className="text-text-secondary dark:text-text-primary">{ev.sourceTable}</span>
                        {ev.recordCount ? ` (${ev.recordCount} rows analyzed)` : ""}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Related Cross-Domain Observations (Strictly Non-Causal) */}
            {myObservations.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted dark:text-text-primary mb-3 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-status-info-text" />
                  Related Cross-Domain Observations
                </h3>
                <div className="space-y-3">
                  {myObservations.map((obs, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl border border-status-info-border/70 dark:border-brand-terracotta/40 bg-brand-wash/40 dark:bg-brand-action-hover/20 text-xs space-y-1.5"
                    >
                      <div className="font-semibold text-brand-link dark:text-status-info-text">
                        Observed Together: {obs.domainPair}
                      </div>
                      <p className="text-text-secondary dark:text-text-primary leading-relaxed">
                        {obs.observationStatement}
                      </p>
                      <div className="text-[11px] text-text-muted dark:text-text-primary italic">
                        {obs.safetyDisclaimer}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer Action */}
          <div className="p-4 border-t border-border-default dark:border-border-strong bg-canvas/50 dark:bg-surface/50 flex items-center justify-between gap-2">
            <Link
              href="/autopilot"
              className="px-3.5 py-2 rounded-xl border border-status-info-border dark:border-status-info-border bg-status-info-bg dark:bg-status-info-bg/40 hover:bg-status-info-bg dark:hover:bg-status-info-bg/50 text-xs font-semibold text-status-info-text dark:text-status-info-text inline-flex items-center gap-1.5 transition-colors"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Govern in Autopilot</span>
            </Link>

            {change.destinationRoute && (
              <Link
                href={change.destinationRoute}
                className="px-4 py-2.5 rounded-xl bg-surface-inverse hover:bg-brand-action-hover text-text-inverse dark:bg-surface dark:text-text-primary dark:hover:bg-surface text-xs font-semibold inline-flex items-center gap-2 transition-colors shadow-sm"
              >
                {change.destinationLabel || "Investigate Operational Records"}
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
