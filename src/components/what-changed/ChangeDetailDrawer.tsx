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
        className="absolute inset-0 bg-stone-950/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div
          ref={drawerRef}
          className="w-screen max-w-xl bg-white dark:bg-stone-900 border-l border-stone-200 dark:border-stone-800 shadow-2xl flex flex-col h-full animate-in slide-in-from-right duration-300"
        >
          {/* Header */}
          <div className="p-6 border-b border-stone-200 dark:border-stone-800 flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700">
                  {change.domain}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50">
                  {change.significance} significance
                </span>
                {change.entityName && (
                  <span className="text-xs text-stone-500 font-mono">
                    {change.entityName}
                  </span>
                )}
              </div>
              <h2
                id="drawer-title"
                className="text-lg font-bold text-stone-900 dark:text-stone-100"
              >
                {change.title}
              </h2>
            </div>

            <button
              onClick={onClose}
              aria-label="Close detail panel"
              className="p-2 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Factual Summary */}
            <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-800">
              <div className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-1">
                Factual Finding
              </div>
              <p className="text-sm text-stone-800 dark:text-stone-200 leading-relaxed">
                {change.summary}
              </p>
            </div>

            {/* Comparison Windows Card */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-3 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-stone-400" />
                Comparison Window Baseline
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900">
                  <div className="text-stone-400 font-medium">Prior 30-Day Window</div>
                  <div className="font-mono font-semibold text-stone-900 dark:text-stone-100 mt-1">
                    {change.previousWindow.start} to {change.previousWindow.end}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">30 complete calendar days</div>
                </div>

                <div className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900">
                  <div className="text-stone-400 font-medium">Current 30-Day Window</div>
                  <div className="font-mono font-semibold text-stone-900 dark:text-stone-100 mt-1">
                    {change.currentWindow.start} to {change.currentWindow.end}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">Adjacent trailing window</div>
                </div>
              </div>
            </div>

            {/* Quantitative Variance Grid */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-3">
                Quantitative Comparison
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800">
                  <div className="text-[10px] text-stone-400 uppercase font-semibold">Prior Value</div>
                  <div className="text-sm font-mono font-semibold text-stone-700 dark:text-stone-300 mt-0.5">
                    {formatVal(change.previousValue)}
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/30">
                  <div className="text-[10px] text-stone-400 uppercase font-semibold">Current Value</div>
                  <div className="text-sm font-mono font-bold text-stone-900 dark:text-stone-100 mt-0.5">
                    {formatVal(change.currentValue)}
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800">
                  <div className="text-[10px] text-stone-400 uppercase font-semibold">Absolute Delta</div>
                  <div className="text-sm font-mono font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
                    {change.absoluteDelta !== null
                      ? `${change.absoluteDelta >= 0 ? "+" : ""}${formatVal(change.absoluteDelta)}`
                      : "—"}
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800">
                  <div className="text-[10px] text-stone-400 uppercase font-semibold">Variance %</div>
                  <div className="text-sm font-mono font-bold text-stone-900 dark:text-stone-100 mt-0.5">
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
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-3 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Verified Evidence & Traceability
              </h3>
              <div className="space-y-2.5">
                {change.evidence.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900/50 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-stone-900 dark:text-stone-100">
                        {ev.label}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400">
                        {ev.classification.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-stone-600 dark:text-stone-400 leading-relaxed">
                      {ev.detail}
                    </p>
                    {ev.sourceTable && (
                      <div className="text-[11px] text-stone-400 font-mono pt-1">
                        Source table: <span className="text-stone-600 dark:text-stone-300">{ev.sourceTable}</span>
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
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-3 flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-blue-500" />
                  Related Cross-Domain Observations
                </h3>
                <div className="space-y-3">
                  {myObservations.map((obs, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl border border-blue-200/70 dark:border-blue-900/40 bg-blue-50/40 dark:bg-blue-950/20 text-xs space-y-1.5"
                    >
                      <div className="font-semibold text-blue-900 dark:text-blue-300">
                        Observed Together: {obs.domainPair}
                      </div>
                      <p className="text-stone-700 dark:text-stone-300 leading-relaxed">
                        {obs.observationStatement}
                      </p>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 italic">
                        {obs.safetyDisclaimer}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer Action */}
          <div className="p-4 border-t border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900/50 flex items-center justify-between gap-2">
            <Link
              href="/autopilot"
              className="px-3.5 py-2 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 text-xs font-semibold text-sky-800 dark:text-sky-300 inline-flex items-center gap-1.5 transition-colors"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Govern in Autopilot</span>
            </Link>

            {change.destinationRoute && (
              <Link
                href={change.destinationRoute}
                className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white text-xs font-semibold inline-flex items-center gap-2 transition-colors shadow-sm"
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
