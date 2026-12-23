"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, BarChart3, Brain, Database, FileSearch, GitCompare, ShieldCheck, SlidersHorizontal, Sparkles } from "lucide-react"

type ModuleInfo = {
  id: string
  name: string
  route: string
  category: string
  icon: typeof Brain
  summary: string
  focus: string[]
}

const modules: ModuleInfo[] = [
  {
    id: "brain", name: "Business Brain", route: "/brain", category: "Understand", icon: Brain,
    summary: "Review business context and the operational information available to your workspace.",
    focus: ["Business profile", "Available measures", "Data quality and context"],
  },
  {
    id: "autopsy", name: "Business Autopsy", route: "/autopsy", category: "Investigate", icon: FileSearch,
    summary: "Examine business changes and review the evidence associated with an investigation.",
    focus: ["Period comparisons", "Operational drivers", "Supporting evidence"],
  },
  {
    id: "dashboard", name: "Analytics", route: "/dashboard", category: "Understand", icon: BarChart3,
    summary: "Review available business metrics and trends across the dashboard and finance workspaces.",
    focus: ["Performance overview", "Financial context", "Operational activity"],
  },
  {
    id: "simulator", name: "Decision Simulator", route: "/simulator", category: "Evaluate", icon: SlidersHorizontal,
    summary: "Adjust supported assumptions and compare modeled outcomes before making a decision.",
    focus: ["Scenario baseline", "Editable assumptions", "Projected outcomes"],
  },
  {
    id: "recommendations", name: "Recommendations", route: "/recommendations", category: "Evaluate", icon: Sparkles,
    summary: "Review available recommendations, their supporting context, and their current state.",
    focus: ["Recommendation details", "Evidence references", "Review status"],
  },
  {
    id: "what-changed", name: "What Changed", route: "/what-changed", category: "Investigate", icon: GitCompare,
    summary: "Inspect changes between periods and open the related detail for further review.",
    focus: ["Period movement", "Change categories", "Related records"],
  },
  {
    id: "autopilot", name: "Autopilot", route: "/autopilot", category: "Act", icon: ShieldCheck,
    summary: "Review proposed actions, approval information, and associated activity.",
    focus: ["Proposed actions", "Approval states", "Activity history"],
  },
  {
    id: "data-hub", name: "Data Hub", route: "/data-hub", category: "Connect", icon: Database,
    summary: "Bring operational records into the workspace and inspect the datasets used to build business context.",
    focus: ["Import files", "Review datasets", "Inspect available records"],
  },
]

export default function ModulesSection() {
  const [selectedId, setSelectedId] = useState(modules[0].id)
  const active = modules.find((item) => item.id === selectedId) ?? modules[0]
  const Icon = active.icon

  return (
    <section id="modules" className="motion-ecosystem border-t border-border-default bg-surface py-20 sm:py-28">
      <div className="motion-width">
        <div className="max-w-2xl">
          <h2 className="text-4xl font-semibold leading-[1.02] tracking-[-0.055em] text-text-primary sm:text-5xl lg:text-6xl">
            One workspace for the work around a decision.
          </h2>
          <p className="mt-4 text-base leading-7 text-text-secondary">
            Explore the product areas. The information shown in each workspace depends on account access and the business data available there.
          </p>
        </div>

        <div role="group" aria-label="Choose a Nexora workspace" className="mt-9 flex flex-wrap gap-2 pb-2">
          {modules.map((item) => {
            const selected = item.id === selectedId
            const ModuleIcon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedId(item.id)}
                className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${selected ? "border-brand-action/30 bg-brand-wash text-brand-link" : "border-border-default bg-canvas text-text-secondary hover:bg-surface-subtle"}`}
              >
                <ModuleIcon aria-hidden="true" className="h-3.5 w-3.5" />
                {item.name}
              </button>
            )
          })}
        </div>

        <article className="mt-5 grid overflow-hidden rounded-xl border border-border-default bg-canvas lg:grid-cols-[1fr_0.82fr]">
          <div className="p-5 sm:p-8">
            <span className="inline-flex rounded-md border border-border-default bg-surface px-2.5 py-1 text-[11px] font-medium text-text-muted">{active.category}</span>
            <h3 className="mt-4 text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">{active.name}</h3>
            <p className="mt-3 max-w-[60ch] text-sm leading-6 text-text-secondary">{active.summary}</p>

            <div className="mt-7 border-t border-border-default pt-5">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">What you can review</h4>
              <ul className="mt-3 divide-y divide-border-subtle">
                {active.focus.map((focus) => (
                  <li key={focus} className="py-3 text-sm text-text-primary">{focus}</li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Link href={active.route} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-action px-4 py-2.5 text-sm font-semibold text-brand-action-ink transition-colors hover:bg-brand-action-hover">
                Open workspace <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <span className="text-xs text-text-muted">Sign-in required for workspace access</span>
            </div>
          </div>

          <div className="flex min-h-64 flex-col border-t border-border-default bg-surface p-5 sm:p-8 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between gap-3 border-b border-border-subtle pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-wash text-brand-link"><Icon aria-hidden="true" className="h-4 w-4" /></span>
                <div>
                  <p className="text-xs font-semibold text-text-primary">{active.name}</p>
                  <p className="mt-0.5 text-[10px] text-text-muted">Product area preview</p>
                </div>
              </div>
              <span className="rounded-md border border-status-neutral-border bg-status-neutral-bg px-2 py-1 text-[10px] text-status-neutral-text">Illustrative</span>
            </div>
            <div key={active.id} className="ecosystem-map" aria-label={active.name + " workflow"}>
              <div className="ecosystem-node ecosystem-node-main"><Icon size={20} aria-hidden /><strong>{active.name}</strong></div>
              <div className="ecosystem-line" aria-hidden />
              <ul>{active.focus.map((item) => <li className="ecosystem-node" key={item}>{item}</li>)}</ul>
            </div>
            <p className="mt-3 text-xs text-text-muted">Workspace map with no sample business figures.</p>
          </div>
        </article>
      </div>
    </section>
  )
}
