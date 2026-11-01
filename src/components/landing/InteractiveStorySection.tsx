"use client"

import { useState } from "react"
import {
  TrendingDown,
  FileSearch,
  Truck,
  CheckCircle2,
  Sliders,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
} from "lucide-react"

interface StoryStep {
  number: number
  moduleName: string
  title: string
  stageName: string
  icon: typeof TrendingDown
  summary: string
  dataObservation: string
  evidenceBadge: string
  metrics: { label: string; value: string }[]
}

const storySteps: StoryStep[] = [
  {
    number: 1,
    stageName: "Variance Detected",
    moduleName: "What Changed",
    title: "Net Sales dropped 11.2% over 30 days",
    icon: TrendingDown,
    summary:
      "The system detects an abrupt divergence between projected revenue and actual register receipts, triggering an automatic investigation.",
    dataObservation:
      "Net revenue fell from ₹42,83,545 in the previous cycle to ₹38,03,545. Order count remained essentially flat (+1.1%).",
    evidenceBadge: "Period Variance: -₹4,80,000",
    metrics: [
      { label: "Sales Delta", value: "-11.2%" },
      { label: "Absolute Dip", value: "-₹4,80,000" },
      { label: "Order Volume", value: "+1.1% (Flat)" },
      { label: "Confidence", value: "98.8%" },
    ],
  },
  {
    number: 2,
    stageName: "Evidence Examined",
    moduleName: "Business Autopsy",
    title: "Volume vs. price reveals top SKU stockout",
    icon: FileSearch,
    summary:
      "Autopsy decomposes the variance across all catalog items. Foot traffic was healthy, but the highest-grossing product went unavailable.",
    dataObservation:
      "SKU #005 contributed 38% of previous month's gross margin. The SKU suffered 14 out-of-stock days during prime shopping weekends.",
    evidenceBadge: "Catalog Impact: SKU #005",
    metrics: [
      { label: "SKU Contribution", value: "38% of Margin" },
      { label: "Stockout Duration", value: "14 Days" },
      { label: "Estimated Loss", value: "₹4,80,000" },
      { label: "Store Footprint", value: "Store #01" },
    ],
  },
  {
    number: 3,
    stageName: "Root Cause Traced",
    moduleName: "Supplier Intelligence",
    title: "Supplier lead time delayed by 3.8 days",
    icon: Truck,
    summary:
      "Purchasing logs show reorders were placed on schedule, but delivery latency depleted safety stock before replenishment arrived.",
    dataObservation:
      "Purchase Order PO-20260812 was scheduled for 5-day delivery but took 8.8 days. Vendor reliability score slipped from 94% to 78%.",
    evidenceBadge: "Vendor Latency: +3.8 Days",
    metrics: [
      { label: "PO Number", value: "PO-20260812" },
      { label: "Scheduled Latency", value: "5 Days" },
      { label: "Actual Latency", value: "8.8 Days" },
      { label: "Vendor Score", value: "78 / 100" },
    ],
  },
  {
    number: 4,
    stageName: "Recommendation Scored",
    moduleName: "Recommendations",
    title: "Adjust reorder buffer & split vendor allocation",
    icon: CheckCircle2,
    summary:
      "The recommendation engine calculates deterministic priority scores based on operational risk, cost, and implementation effort.",
    dataObservation:
      "Recommendation #REC-082 proposes increasing the safety buffer by 4 days and assigning 30% volume to a secondary regional supplier.",
    evidenceBadge: "Priority Score: 91 / 100",
    metrics: [
      { label: "Impact Score", value: "91 / 100" },
      { label: "Effort Rating", value: "Medium" },
      { label: "Confidence", value: "Deterministic" },
      { label: "Target Domain", value: "Supply & Inventory" },
    ],
  },
  {
    number: 5,
    stageName: "Decision Simulated",
    moduleName: "Decision Simulator",
    title: "Model 4-day safety buffer trade-offs",
    icon: Sliders,
    summary:
      "Before altering supplier contracts or purchasing capital, the business simulates the net cashflow impact in an isolated sandbox.",
    dataObservation:
      "Adding a 4-day safety stock buffer projects ₹3,20,000 monthly recovered sales at ₹45,000 inventory carrying cost.",
    evidenceBadge: "Net Recovery: +₹2,75,000 / mo",
    metrics: [
      { label: "Gross Recovered", value: "+₹3,20,000" },
      { label: "Carrying Cost", value: "-₹45,000" },
      { label: "Net Benefit", value: "+₹2,75,000" },
      { label: "Breakeven", value: "12 Days" },
    ],
  },
  {
    number: 6,
    stageName: "Action Governed",
    moduleName: "Autopilot",
    title: "Executive review, approval, and audit trail",
    icon: ShieldCheck,
    summary:
      "The proposed policy update is submitted to Autopilot governance. The authorized manager approves with simulated verification and an immutable audit log.",
    dataObservation:
      "Action ACT-2026-09 transitions from pending_approval to approved via secure database RPC. Full user attribution and rationale recorded.",
    evidenceBadge: "Governed State: Approved",
    metrics: [
      { label: "Governance Status", value: "Approved" },
      { label: "Execution Mode", value: "Simulated Run" },
      { label: "Audit Logged", value: "Immutable" },
      { label: "Production Safe", value: "100% Isolated" },
    ],
  },
]

export default function InteractiveStorySection() {
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const step = storySteps[currentStepIndex]
  const Icon = step.icon

  const handleNext = () => {
    if (currentStepIndex < storySteps.length - 1) {
      setCurrentStepIndex(currentStepIndex + 1)
    }
  }

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1)
    }
  }

  return (
    <section id="product-story" className="relative border-t border-[#E0DDCF] bg-[#F7F6F2] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-[#2D232E] sm:text-4xl lg:text-5xl">
            See it in practice:
            <span className="block text-[#534B52]">How an issue gets solved.</span>
          </h2>

          <p className="mt-4 text-base sm:text-lg leading-relaxed text-[#534B52]">
            Follow a real operational problem through Nexora: from detecting a revenue dip to tracing vendor delivery lag and governing the solution.
          </p>
        </div>

        {/* Step Progress Pills */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {storySteps.map((s, idx) => {
            const isCurrent = idx === currentStepIndex
            const isCompleted = idx < currentStepIndex
            return (
              <button
                key={s.number}
                type="button"
                onClick={() => setCurrentStepIndex(idx)}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] ${
                  isCurrent
                    ? "bg-[#2D232E] text-[#F1F0EA] shadow-xs"
                    : isCompleted
                    ? "border border-[#E0DDCF] bg-[#FFFFFF] text-[#2D232E] hover:border-[#C4BFB0]"
                    : "border border-[#E0DDCF] bg-[#FFFFFF]/60 text-[#756D74] hover:bg-[#FFFFFF]"
                }`}
              >
                <span className="font-mono">{s.number}.</span>
                <span>{s.stageName}</span>
              </button>
            )
          })}
        </div>

        {/* Active Scenario Card */}
        <div className="mt-8 mx-auto max-w-4xl rounded-2xl border border-[#E0DDCF] bg-[#FFFFFF] p-6 sm:p-10 shadow-xs">
          {/* Top Stage Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#ECE9DF] pb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2D232E] text-[#F1F0EA]">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <span className="text-xs font-mono text-[#756D74] uppercase tracking-wider">
                  Step {step.number} of 6 · Powered by {step.moduleName} · Illustrative Scenario
                </span>
                <h3 className="text-xl font-semibold text-[#2D232E] sm:text-2xl mt-0.5">
                  {step.title}
                </h3>
              </div>
            </div>

            <div className="inline-flex self-start sm:self-auto rounded-lg bg-[#F1F0EA] px-3 py-1 text-xs font-mono font-medium text-[#2D232E] border border-[#E0DDCF]">
              {step.evidenceBadge}
            </div>
          </div>

          {/* Scenario Content Body */}
          <div className="mt-6 space-y-6">
            <p className="text-sm sm:text-base leading-relaxed text-[#534B52]">
              {step.summary}
            </p>

            <div className="rounded-xl border border-[#E0DDCF] bg-[#F7F6F2] p-4 sm:p-5">
              <span className="text-xs font-mono uppercase tracking-wider text-[#756D74] block">
                Deterministic Operational Finding
              </span>
              <p className="mt-1.5 text-xs sm:text-sm text-[#2D232E] font-medium leading-relaxed">
                {step.dataObservation}
              </p>
            </div>

            {/* Metrics Breakdown */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {step.metrics.map((m, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-[#E0DDCF] bg-[#FFFFFF] p-3 text-center sm:text-left"
                >
                  <span className="text-[11px] text-[#756D74] block">{m.label}</span>
                  <span className="mt-1 block text-base font-semibold text-[#2D232E] font-mono tabular-nums">
                    {m.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="mt-8 flex items-center justify-between border-t border-[#ECE9DF] pt-5">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentStepIndex === 0}
              className={`inline-flex items-center gap-1.5 rounded-xl border border-[#E0DDCF] px-4 py-2 text-xs font-semibold transition-all ${
                currentStepIndex === 0
                  ? "opacity-40 cursor-not-allowed text-[#756D74] bg-[#F7F6F2]"
                  : "text-[#2D232E] bg-[#FFFFFF] hover:bg-[#F1F0EA] cursor-pointer"
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous step</span>
            </button>

            <div className="text-xs font-mono text-[#756D74] hidden sm:block">
              Step {currentStepIndex + 1} of {storySteps.length}
            </div>

            <button
              type="button"
              onClick={handleNext}
              disabled={currentStepIndex === storySteps.length - 1}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                currentStepIndex === storySteps.length - 1
                  ? "opacity-40 cursor-not-allowed bg-[#E0DDCF] text-[#756D74]"
                  : "bg-[#2D232E] text-[#F1F0EA] hover:bg-[#474448] cursor-pointer"
              }`}
            >
              <span>Next step</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
