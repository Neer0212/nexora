"use client"

import { useState } from "react"
import { ArrowRight, Brain, FileSearch, ShieldCheck, SlidersHorizontal } from "lucide-react"

const stages = [
  {
    label: "Understand",
    workspace: "Business Brain",
    icon: Brain,
    description: "Review the business context and the information available to the workspace.",
    inputs: ["Orders", "Inventory", "Suppliers", "Finance"],
    outcome: "A clearer view of business activity, with data availability kept visible.",
  },
  {
    label: "Investigate",
    workspace: "Business Autopsy",
    icon: FileSearch,
    description: "Examine changes over time and follow the supporting operational evidence.",
    inputs: ["Period comparisons", "Sales and orders", "Stock activity", "Supplier records"],
    outcome: "Findings that can be reviewed alongside the records used to support them.",
  },
  {
    label: "Evaluate",
    workspace: "Decision Simulator",
    icon: SlidersHorizontal,
    description: "Adjust assumptions and compare modeled outcomes before choosing a path.",
    inputs: ["Baseline", "Assumptions", "Scenario constraints", "Projected effects"],
    outcome: "A deterministic projection that remains a scenario, not a promise of results.",
  },
  {
    label: "Act",
    workspace: "Autopilot",
    icon: ShieldCheck,
    description: "Review proposed actions, approval states, and their associated activity.",
    inputs: ["Proposal", "Approval state", "Actor", "Activity history"],
    outcome: "A governed review surface that keeps proposed and completed actions distinct.",
  },
]

export default function WorkflowSection() {
  const [activeIndex, setActiveIndex] = useState(0)
  const active = stages[activeIndex]
  const Icon = active.icon

  return (
    <section id="how-it-works" className="border-t border-border-default bg-canvas py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-brand-link">How Nexora works</p>
          <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.025em] text-text-primary sm:text-4xl lg:text-5xl">
            Understand first. Decide with context.
          </h2>
          <p className="mt-4 max-w-[65ch] text-base leading-7 text-text-secondary">
            Move from business context to investigation, scenario evaluation, and governed review. Each workspace has a clear role in the decision process.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12">
          <div role="tablist" aria-label="Nexora workflow stages" className="space-y-2">
            {stages.map((stage, index) => {
              const StageIcon = stage.icon
              const selected = index === activeIndex
              return (
                <button
                  key={stage.label}
                  id={`workflow-tab-${index}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="workflow-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveIndex(index)}
                  onKeyDown={(event) => {
                    const buttons = Array.from(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("[role='tab']") ?? [])
                    let nextIndex: number | undefined
                    if (event.key === "ArrowRight") nextIndex = (index + 1) % stages.length
                    if (event.key === "ArrowLeft") nextIndex = (index - 1 + stages.length) % stages.length
                    if (event.key === "Home") nextIndex = 0
                    if (event.key === "End") nextIndex = stages.length - 1
                    if (nextIndex !== undefined) {
                      event.preventDefault()
                      setActiveIndex(nextIndex)
                      buttons[nextIndex]?.focus()
                    }
                  }}
                  className={`flex min-h-16 w-full items-center gap-4 rounded-lg border px-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${selected ? "border-brand-action/30 bg-brand-wash" : "border-transparent bg-surface hover:border-border-default hover:bg-surface"}`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${selected ? "bg-brand-action text-brand-action-ink" : "bg-surface-subtle text-text-secondary"}`}>
                    <StageIcon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm font-semibold ${selected ? "text-brand-link" : "text-text-primary"}`}>{stage.label}</span>
                    <span className="mt-0.5 block truncate text-xs text-text-muted">{stage.workspace}</span>
                  </span>
                  <ArrowRight aria-hidden="true" className={`h-4 w-4 ${selected ? "text-brand-link" : "text-text-muted"}`} />
                </button>
              )
            })}
          </div>

          <article
            id="workflow-panel"
            role="tabpanel"
            aria-labelledby={`workflow-tab-${activeIndex}`}
            className="min-w-0 rounded-xl border border-border-default bg-surface p-5 sm:p-8"
          >
            <div className="flex items-start justify-between gap-5 border-b border-border-subtle pb-5">
              <div>
                <p className="text-xs font-medium text-text-muted">{active.workspace}</p>
                <h3 className="mt-1 text-2xl font-semibold tracking-tight text-text-primary">{active.label}</h3>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-wash text-brand-link">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </div>
            </div>

            <p className="mt-5 max-w-[62ch] text-sm leading-6 text-text-secondary">{active.description}</p>

            <div className="mt-7">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">Information in view</h4>
              <ul className="mt-3 flex flex-wrap gap-2">
                {active.inputs.map((input) => (
                  <li key={input} className="rounded-md border border-border-default bg-canvas px-3 py-2 text-xs font-medium text-text-secondary">{input}</li>
                ))}
              </ul>
            </div>

            <div className="mt-7 border-t border-border-subtle pt-5">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">What this stage is for</h4>
              <p className="mt-2 max-w-[62ch] text-sm leading-6 text-text-primary">{active.outcome}</p>
            </div>

            <p className="mt-7 text-[11px] leading-5 text-text-muted">
              Available results depend on your workspace data, permissions, and configured features.
            </p>
          </article>
        </div>
      </div>
    </section>
  )
}
