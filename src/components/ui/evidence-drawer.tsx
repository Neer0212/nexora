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
      className={`rounded-xl border border-border-default bg-surface shadow-xs overflow-hidden transition-all ${className}`.trim()}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3 bg-surface hover:bg-surface-subtle/40 transition-colors text-left"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-status-success-bg text-status-success-text">
            <ShieldCheck className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold uppercase tracking-wider text-text-primary">
            {title}
          </span>
          <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-text-secondary border border-border-default">
            {badgeText ?? `${items.length} verified`}
          </span>
        </div>

        <div className="flex items-center gap-2 text-text-secondary text-xs">
          <span className="hidden sm:inline font-medium">
            {open ? "Hide evidence" : "Inspect proof"}
          </span>
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              open ? "rotate-180 text-text-primary" : "text-text-secondary"
            }`}
          />
        </div>
      </button>

      {open && (
        <div className="workspace-enter border-t border-border-default bg-canvas/50 p-4">
          <div className="overflow-x-auto rounded-lg border border-border-default bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-default bg-surface-subtle/80 text-text-secondary uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th scope="col" className="px-3.5 py-2">Metric</th>
                  <th scope="col" className="px-3.5 py-2 text-right">Verified Value</th>
                  <th scope="col" className="px-3.5 py-2">Period</th>
                  <th scope="col" className="px-3.5 py-2">Source</th>
                  <th scope="col" className="px-3.5 py-2">Verification Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default/50 text-text-primary">
                {items.map((item, idx) => (
                  <tr key={`${item.metric}-${idx}`} className="hover:bg-surface-subtle/20 transition-colors">
                    <td className="px-3.5 py-2.5 font-medium text-text-primary whitespace-nowrap">
                      {item.metric}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-medium text-text-primary whitespace-nowrap tabular-nums">
                      {item.value}
                    </td>
                    <td className="px-3.5 py-2.5 text-text-secondary whitespace-nowrap">
                      {item.period || "—"}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium text-text-primary border border-border-default/60">
                        <Database className="h-2.5 w-2.5 text-text-secondary" />
                        {item.source}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-text-secondary leading-relaxed">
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
