"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, Brain, ChevronLeft, ChevronRight, FileSearch, ShieldCheck, SlidersHorizontal } from "lucide-react"

const stages = [
  {
    label: "Understand",
    workspace: "Business Brain",
    title: "What information is available to this business?",
    detail: "Begin with business context and see which operational information is available before drawing conclusions.",
    prompts: ["Business context", "Data availability", "Operational measures"],
    href: "/brain",
    icon: Brain,
  },
  {
    label: "Investigate",
    workspace: "Business Autopsy",
    title: "What changed, and what evidence is related?",
    detail: "Review period comparisons and the operational records that support an investigation.",
    prompts: ["Period comparison", "Related records", "Evidence and provenance"],
    href: "/autopsy",
    icon: FileSearch,
  },
  {
    label: "Evaluate",
    workspace: "Decision Simulator",
    title: "How do different assumptions affect the model?",
    detail: "Explore scenario inputs and inspect projected outcomes while keeping estimates distinct from actual results.",
    prompts: ["Baseline", "Assumptions", "Projected outcomes"],
    href: "/simulator",
    icon: SlidersHorizontal,
  },
  {
    label: "Act",
    workspace: "Autopilot",
    title: "What is proposed, and what review state is it in?",
    detail: "Keep proposed actions, approval state, and recorded activity visible for review.",
    prompts: ["Proposed action", "Approval state", "Activity history"],
    href: "/autopilot",
    icon: ShieldCheck,
  },
]

export default function InteractiveStorySection() {
  const [activeIndex, setActiveIndex] = useState(0)
  const active = stages[activeIndex]
  const Icon = active.icon

  function moveStep(direction: -1 | 1) {
    setActiveIndex((index) => (index + direction + stages.length) % stages.length)
  }

  return (
    <section id="product-story" className="border-t border-border-default bg-surface py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-brand-link">Inside the workflow</p>
          <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.025em] text-text-primary sm:text-4xl lg:text-5xl">
            A clearer path from question to review.
          </h2>
          <p className="mt-4 text-base leading-7 text-text-secondary">
            Explore the role each Nexora workspace plays. This is a product walkthrough, not a live business report.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[0.58fr_1.42fr] lg:gap-12">
          <div role="group" aria-label="Walk through Nexora stages" className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {stages.map((stage, index) => (
              <button
                key={stage.label}
                type="button"
                aria-pressed={index === activeIndex}
                onClick={() => setActiveIndex(index)}
                className={`flex min-h-11 shrink-0 items-center gap-3 rounded-lg border px-3.5 text-left text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring lg:w-full ${index === activeIndex ? "border-brand-action/30 bg-brand-wash text-brand-link" : "border-border-default bg-surface text-text-secondary hover:bg-surface-subtle"}`}
              >
                <span className="font-mono text-[11px]">0{index + 1}</span>
                {stage.label}
              </button>
            ))}
          </div>

          <article className="min-w-0 rounded-xl border border-border-default bg-canvas p-5 sm:p-8">
            <div className="flex items-start justify-between gap-5 border-b border-border-default pb-5">
              <div>
                <p className="text-xs font-medium text-text-muted">{active.workspace}</p>
                <h3 className="mt-2 max-w-2xl text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">{active.title}</h3>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-action text-brand-action-ink">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
            </div>

            <p className="mt-5 max-w-[65ch] text-sm leading-6 text-text-secondary">{active.detail}</p>

            <div className="mt-7 grid gap-2 sm:grid-cols-3">
              {active.prompts.map((prompt) => (
                <div key={prompt} className="min-h-16 rounded-lg border border-border-subtle bg-surface p-3 text-xs font-medium text-text-primary">{prompt}</div>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-border-default pt-5">
              <div className="flex gap-2">
                <button type="button" onClick={() => moveStep(-1)} className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border-default bg-surface text-text-secondary transition-colors hover:bg-surface-subtle" aria-label="Previous walkthrough stage">
                  <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => moveStep(1)} className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border-default bg-surface text-text-secondary transition-colors hover:bg-surface-subtle" aria-label="Next walkthrough stage">
                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
              <Link href={active.href} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand-action px-4 py-2 text-sm font-semibold text-brand-action-ink transition-colors hover:bg-brand-action-hover">
                Explore {active.workspace} <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
