import { ArrowDownRight, Boxes, CircleDollarSign, ShoppingBasket, Truck } from "lucide-react"

const businessAreas = [
  { title: "Orders", text: "What was sold and recorded", icon: ShoppingBasket },
  { title: "Inventory", text: "What is available to sell", icon: Boxes },
  { title: "Suppliers", text: "What was ordered and received", icon: Truck },
  { title: "Finance", text: "What was spent and collected", icon: CircleDollarSign },
]

const stages = [
  { title: "Understand", text: "Review business context in the Business Brain." },
  { title: "Investigate", text: "Examine changes and supporting evidence in Business Autopsy." },
  { title: "Evaluate", text: "Adjust assumptions and compare scenarios in the Simulator." },
  { title: "Act", text: "Review proposed actions through governed workflows." },
]

export default function ProblemSection() {
  return (
    <section id="problem" className="border-t border-border-default bg-surface py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-brand-link">A connected way to work</p>
            <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.025em] text-text-primary sm:text-4xl">
              Your business has more than one story.
            </h2>
            <p className="mt-5 text-base leading-7 text-text-secondary">
              Orders, stock, suppliers, and finances describe different parts of the same operation. Nexora brings those workspaces together with tools to investigate evidence and evaluate decisions.
            </p>

            <div className="mt-8 divide-y divide-border-subtle border-y border-border-subtle">
              {businessAreas.map(({ title, text, icon: Icon }) => (
                <div key={title} className="flex items-center gap-4 py-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-wash text-brand-link">
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </div>
                  <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-text-primary">{title}</span>
                    <span className="text-right text-xs text-text-muted">{text}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border-default bg-canvas p-5 sm:p-7">
            <div className="flex items-center justify-between gap-4 border-b border-border-default pb-4">
              <div>
                <h3 className="text-sm font-semibold text-text-primary">From context to governed action</h3>
                <p className="mt-1 text-xs text-text-muted">One workflow, with review at each decision point.</p>
              </div>
              <ArrowDownRight aria-hidden="true" className="h-5 w-5 text-brand-link" />
            </div>

            <ol className="mt-2">
              {stages.map((stage, index) => (
                <li key={stage.title} className="relative flex gap-4 py-4">
                  {index < stages.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[13px] top-11 w-px bg-border-strong" />}
                  <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${index === 0 ? "border-brand-action bg-brand-action text-brand-action-ink" : "border-border-strong bg-surface text-text-secondary"}`}>
                    {index + 1}
                  </span>
                  <div className="pt-0.5">
                    <h4 className="text-sm font-semibold text-text-primary">{stage.title}</h4>
                    <p className="mt-1 text-xs leading-5 text-text-secondary">{stage.text}</p>
                  </div>
                </li>
              ))}
            </ol>

            <p className="mt-3 border-t border-border-subtle pt-4 text-[11px] leading-5 text-text-muted">
              Available analysis depends on the business data and access configured for your workspace. Nexora keeps simulated decisions distinct from executed actions.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
