"use client"

import Link from "next/link"
import { motion, useReducedMotion } from "motion/react"
import { ArrowRight, Brain, Database, FileSearch, SlidersHorizontal, ShieldCheck } from "lucide-react"

const stages = [
  { label: "Understand", icon: Brain },
  { label: "Investigate", icon: FileSearch },
  { label: "Evaluate", icon: SlidersHorizontal },
  { label: "Act", icon: ShieldCheck },
]

const workspaceLinks = [
  { label: "Business Brain", detail: "Business context", icon: Brain },
  { label: "Business Autopsy", detail: "Investigate evidence", icon: FileSearch },
  { label: "Decision Simulator", detail: "Evaluate assumptions", icon: SlidersHorizontal },
  { label: "Autopilot", detail: "Govern proposed actions", icon: ShieldCheck },
]

export default function Hero() {
  const reduceMotion = useReducedMotion()

  return (
    <section className="relative overflow-hidden bg-canvas pb-16 pt-28 sm:pb-24 sm:pt-36 lg:pb-28">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[0.92fr_1.08fr] lg:gap-14 lg:px-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.2, 0.75, 0.25, 1] }}
          className="max-w-2xl"
        >
          <p className="mb-5 text-sm font-semibold tracking-wide text-brand-link">Business intelligence for local businesses</p>
          <h1 className="max-w-[12ch] text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-text-primary sm:text-6xl lg:text-[4.35rem]">
            See the business behind the numbers.
          </h1>
          <p className="mt-6 max-w-[58ch] text-base leading-7 text-text-secondary sm:text-lg sm:leading-8">
            Nexora brings business information into context, helps you investigate what changed, and gives you a clearer way to evaluate what to do next.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-action px-5 py-3 text-sm font-semibold text-brand-action-ink transition-colors hover:bg-brand-action-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              Create your account <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-border-default bg-surface px-5 py-3 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              See how Nexora works
            </a>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-medium text-text-muted" aria-label="Nexora workflow">
            {stages.map(({ label }, index) => (
              <span key={label} className="inline-flex items-center gap-3">
                <span className={index === 0 ? "text-brand-link" : "text-text-secondary"}>{label}</span>
                {index < stages.length - 1 && <span aria-hidden="true" className="text-border-strong">/</span>}
              </span>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.08, ease: [0.2, 0.75, 0.25, 1] }}
          className="min-w-0"
        >
          <div className="overflow-hidden rounded-xl border border-border-default bg-surface shadow-[var(--elevation-2)]">
            <div className="flex min-h-12 items-center justify-between gap-4 border-b border-border-default bg-surface-subtle px-4 sm:px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-action text-brand-action-ink">
                  <Database aria-hidden="true" className="h-4 w-4" />
                </div>
                <span className="text-sm font-semibold tracking-tight text-text-primary">Nexora workspace</span>
              </div>
              <span className="rounded-md border border-status-neutral-border bg-status-neutral-bg px-2 py-1 text-[10px] font-medium text-status-neutral-text">
                Interface preview
              </span>
            </div>

            <div className="grid min-h-[23rem] sm:grid-cols-[11.5rem_1fr]">
              <nav aria-label="Preview workspaces" className="hidden border-r border-border-subtle bg-surface-subtle/60 p-3 sm:block">
                <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-text-muted">Understand</p>
                {workspaceLinks.map(({ label, icon: Icon }, index) => (
                  <div key={label} className={`mb-1 flex min-h-9 items-center gap-2 rounded-md px-2 text-[11px] font-medium ${index === 0 ? "bg-brand-wash text-brand-link" : "text-text-secondary"}`}>
                    <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </div>
                ))}
              </nav>

              <div className="flex min-w-0 flex-col p-4 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
                  <div>
                    <p className="text-xs font-medium text-text-muted">Business Brain</p>
                    <h2 className="mt-1 text-lg font-semibold tracking-tight text-text-primary sm:text-xl">Start with your business context</h2>
                  </div>
                  <span className="rounded-md border border-status-info-border bg-status-info-bg px-2 py-1 text-[10px] font-medium text-status-info-text">No live business data</span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {workspaceLinks.slice(1).map(({ label, detail, icon: Icon }) => (
                    <div key={label} className="flex min-h-[4.5rem] items-start gap-3 rounded-lg border border-border-subtle bg-canvas p-3">
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface text-brand-link">
                        <Icon aria-hidden="true" className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-text-primary">{label}</p>
                        <p className="mt-1 text-[11px] leading-4 text-text-muted">{detail}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-auto pt-5">
                  <div className="rounded-lg border border-dashed border-border-strong bg-surface-subtle/60 p-4">
                    <p className="text-sm font-semibold text-text-primary">A useful picture starts with your data.</p>
                    <p className="mt-1 text-xs leading-5 text-text-secondary">Connect and authorize a workspace to see its available business records here.</p>
                    <div className="mt-4 flex flex-wrap gap-2" aria-label="Example business data areas">
                      {["Orders", "Inventory", "Suppliers", "Finance"].map((label) => (
                        <span key={label} className="rounded-md border border-border-default bg-surface px-2.5 py-1 text-[10px] font-medium text-text-secondary">{label}</span>
                      ))}
                    </div>
                  </div>
                  <p className="mt-3 text-center text-[10px] text-text-muted">Illustrative interface preview · no sample business figures</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
