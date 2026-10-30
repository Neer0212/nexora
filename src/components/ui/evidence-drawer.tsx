"use client"

import React, { useState } from "react"
import { ChevronDown, ShieldCheck, Database } from "lucide-react"

export interface EvidenceItem {
  metric: string
  value: string | number
  period?: string
  source: string
  explanation?: string
}

export interface EvidenceDrawerProps {
  items: EvidenceItem[]
  title?: string
  defaultOpen?: boolean
  isOpen?: boolean
  onToggle?: () => void
  className?: string
  badgeText?: string
}

/**
 * Standard verification and provenance drawer.
 *
 * Provides executive auditability for every factual figure, calculation,
 * and baseline presented in the UI.
 */
export function EvidenceDrawer({
  items,
  title = "Verified Evidence & Provenance",
  defaultOpen = false,
  isOpen: controlledIsOpen,
  onToggle: controlledOnToggle,
  className = "",
  badgeText,
}: EvidenceDrawerProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen)

  const isControlled = controlledIsOpen !== undefined
  const open = isControlled ? controlledIsOpen : internalOpen

  const handleToggle = () => {
    if (isControlled) {
      controlledOnToggle?.()
    } else {
      setInternalOpen((prev) => !prev)
    }
  }

  if (!items || items.length === 0) return null

  return (
    <div
      className={`rounded-xl border border-bone bg-surface shadow-xs overflow-hidden transition-all ${className}`.trim()}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3 bg-surface hover:bg-parchment/40 transition-colors text-left"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-status-success-bg text-status-success-text">
            <ShieldCheck className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold uppercase tracking-wider text-shadow">
            {title}
          </span>
          <span className="rounded-full bg-parchment px-2 py-0.5 font-mono text-[11px] font-medium text-taupe border border-bone">
            {badgeText ?? `${items.length} verified`}
          </span>
        </div>

        <div className="flex items-center gap-2 text-taupe text-xs">
          <span className="hidden sm:inline font-medium">
            {open ? "Hide evidence" : "Inspect proof"}
          </span>
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              open ? "rotate-180 text-shadow" : "text-taupe"
            }`}
          />
        </div>
      </button>

      {open && (
        <div className="border-t border-bone bg-canvas/50 p-4">
          <div className="overflow-x-auto rounded-lg border border-bone bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-bone bg-parchment/80 text-taupe uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th scope="col" className="px-3.5 py-2">Metric</th>
                  <th scope="col" className="px-3.5 py-2 text-right">Verified Value</th>
                  <th scope="col" className="px-3.5 py-2">Period</th>
                  <th scope="col" className="px-3.5 py-2">Source</th>
                  <th scope="col" className="px-3.5 py-2">Verification Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-bone/50 text-gunmetal">
                {items.map((item, idx) => (
                  <tr key={`${item.metric}-${idx}`} className="hover:bg-parchment/20 transition-colors">
                    <td className="px-3.5 py-2.5 font-medium text-shadow whitespace-nowrap">
                      {item.metric}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-medium text-shadow whitespace-nowrap tabular-nums">
                      {item.value}
                    </td>
                    <td className="px-3.5 py-2.5 text-taupe whitespace-nowrap">
                      {item.period || "—"}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 rounded bg-parchment px-1.5 py-0.5 font-mono text-[10px] font-medium text-gunmetal border border-bone/60">
                        <Database className="h-2.5 w-2.5 text-taupe" />
                        {item.source}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-taupe leading-relaxed">
                      {item.explanation || "Directly computed from verified ledger entries."}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
