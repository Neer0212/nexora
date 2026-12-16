"use client"

import { useState } from "react"
import {
  Database,
  Search,
  Sliders,
  ShieldCheck,
  Check,
  ChevronRight,
} from "lucide-react"

const steps = [
  {
    id: "connect",
    stepNumber: "01",
    name: "Connect",
    tagline: "Bring relevant business information together",
    description:
      "Ingest sales orders, POS receipts, warehouse stock levels, supplier records, and operational expenses into a normalized data foundation.",
    icon: Database,
    inputs: ["POS Receipts", "Inventory Counts", "Purchase Orders", "Expense Statements"],
    deliverable: "Unified schema with continuous telemetry",
    previewData: {
      title: "Data Stream Integration Status",
      badge: "Operational",
      metrics: [
        { label: "Sales & POS Stream", value: "Active", sub: "1,842 orders mapped" },
        { label: "Inventory Ledger", value: "Verified", sub: "348 SKUs tracked" },
        { label: "Supplier Tracking", value: "Linked", sub: "12 active vendors" },
        { label: "Financial Records", value: "Reconciled", sub: "Zero discrepancies" },
      ],
    },
  },
  {
    id: "understand",
    stepNumber: "02",
    name: "Understand",
    tagline: "Investigate performance and examine supporting evidence",
    description:
      "Pinpoint metric changes across adjacent time periods. Deconstruct variances into volume, price, stock availability, and supplier delivery factors.",
    icon: Search,
    inputs: ["Period Comparisons", "Factor Decomposition", "Stockout Logging", "Vendor Latency"],
    deliverable: "Root-cause autopsy and verifiable evidence chain",
    previewData: {
      title: "Diagnostic Investigation Summary",
      badge: "Root-Cause Isolated",
      metrics: [
        { label: "Variance Magnitude", value: "-11.2%", sub: "₹4,80,000 net dip" },
        { label: "Volume Impact", value: "+1.1%", sub: "Customer traffic stable" },
        { label: "Stockout Penalty", value: "-14 Days", sub: "SKU #005 unavailable" },
        { label: "Vendor Latency", value: "+3.8 Days", sub: "PO-20260812 drift" },
      ],
    },
  },
  {
    id: "decide",
    stepNumber: "03",
    name: "Decide",
    tagline: "Evaluate potential outcomes and prioritize recommendations",
    description:
      "Test operating assumptions with the Decision Simulator. Score recommendations using deterministic mathematical models based on effort and impact.",
    icon: Sliders,
    inputs: ["Scenario Modeling", "Impact Scoring", "Sensitivity Sliders", "Effort Matrix"],
    deliverable: "Ranked actions with projected revenue & margin impact",
    previewData: {
      title: "Simulation & Impact Projection",
      badge: "Confidence 91%",
      metrics: [
        { label: "Proposed Action", value: "Buffer +4d", sub: "Dual-source split" },
        { label: "Projected Recovery", value: "+₹3,20,000", sub: "Monthly gross sales" },
        { label: "Holding Cost", value: "-₹45,000", sub: "Working capital impact" },
        { label: "Net Benefit", value: "+₹2,75,000", sub: "Direct bottom line" },
      ],
    },
  },
  {
    id: "act",
    stepNumber: "04",
    name: "Act",
    tagline: "Review and govern proposed actions with simulated execution",
    description:
      "Route recommended operational decisions through Autopilot. Human operators review, approve, or reject actions backed by full audit history.",
    icon: ShieldCheck,
    inputs: ["Approval Gates", "Simulation Isolation", "Audit Trail", "Role Verification"],
    deliverable: "Authoritative decision record with immutable audit logs",
    previewData: {
      title: "Action Governance Ledger",
      badge: "Approved & Logged",
      metrics: [
        { label: "Action ID", value: "ACT-2026-09", sub: "Stock policy update" },
        { label: "Decision Authority", value: "Ops Lead", sub: "Role: Business Admin" },
        { label: "Execution Mode", value: "Simulated", sub: "Zero production side-effects" },
        { label: "Audit State", value: "Recorded", sub: "Timestamped & sealed" },
      ],
    },
  },
]

export default function WorkflowSection() {
  const [activeStepIndex, setActiveStepIndex] = useState(0)
  const activeStep = steps[activeStepIndex]

  return (
    <section id="how-it-works" className="relative border-t border-[#E0DDCF] bg-[#F7F6F2] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-[#E0DDCF] bg-[#FFFFFF] px-3.5 py-1 text-[11px] font-mono tracking-[0.2em] text-[#534B52]">
            <span>THE OPERATIONAL WORKFLOW</span>
          </div>

          <h2 className="text-3xl font-semibold tracking-tight text-[#2D232E] sm:text-4xl lg:text-5xl">
            From raw numbers to governed decisions.
          </h2>

          <p className="mt-4 text-base sm:text-lg leading-relaxed text-[#534B52]">
            A structured decision-making pipeline designed for executive clarity. Every conclusion is backed by identifiable data points.
          </p>
        </div>

        {/* 4 Connected Progression Steps Bar */}
        <div className="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {steps.map((s, idx) => {
            const Icon = s.icon
            const isActive = idx === activeStepIndex
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveStepIndex(idx)}
                className={`flex flex-col text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] ${
                  isActive
                    ? "border-[#2D232E] bg-[#FFFFFF] shadow-sm"
                    : "border-[#E0DDCF] bg-[#FFFFFF]/60 hover:bg-[#FFFFFF] hover:border-[#C4BFB0]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono text-xs font-semibold ${
                      isActive ? "text-[#2D232E]" : "text-[#756D74]"
                    }`}
                  >
                    STEP {s.stepNumber}
                  </span>
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                      isActive ? "bg-[#2D232E] text-[#F1F0EA]" : "bg-[#F1F0EA] text-[#534B52]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                </div>

                <div className="mt-4 font-semibold text-base text-[#2D232E]">
                  {s.name}
                </div>

                <p className="mt-1 text-xs text-[#534B52] line-clamp-2">
                  {s.tagline}
                </p>

                <div className="mt-3 flex items-center gap-1 text-[11px] font-medium text-[#2D232E]">
                  <span>{isActive ? "Viewing details" : "Inspect phase"}</span>
                  <ChevronRight className="h-3 w-3" />
                </div>
              </button>
            )
          })}
        </div>

        {/* Active Step Deep-Dive Showcase */}
        <div className="mt-8 rounded-2xl border border-[#E0DDCF] bg-[#FFFFFF] p-6 sm:p-8 shadow-xs">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            {/* Step Explanation (7 cols) */}
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-md bg-[#F1F0EA] px-3 py-1 text-xs font-mono text-[#534B52] border border-[#E0DDCF]">
                <span>PHASE {activeStep.stepNumber}</span>
                <span className="text-[#C4BFB0]">·</span>
                <span className="font-semibold text-[#2D232E]">{activeStep.name}</span>
              </div>

              <h3 className="text-2xl font-semibold tracking-tight text-[#2D232E] sm:text-3xl">
                {activeStep.tagline}
              </h3>

              <p className="text-sm sm:text-base leading-relaxed text-[#534B52]">
                {activeStep.description}
              </p>

              <div>
                <span className="text-xs font-mono uppercase tracking-wider text-[#756D74]">
                  Key Data Ingestion &amp; Signals
                </span>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {activeStep.inputs.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0DDCF] bg-[#F7F6F2] px-3 py-1.5 text-xs font-medium text-[#2D232E]"
                    >
                      <Check className="h-3.5 w-3.5 text-[#204A27]" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[#ECE9DF] flex items-center justify-between text-xs text-[#534B52]">
                <span>
                  <span className="font-semibold text-[#2D232E]">Deliverable:</span>{" "}
                  {activeStep.deliverable}
                </span>
              </div>
            </div>

            {/* Visual Operational Snapshot (5 cols) */}
            <div className="lg:col-span-5 rounded-xl border border-[#E0DDCF] bg-[#F7F6F2] p-5">
              <div className="flex items-center justify-between border-b border-[#E0DDCF] pb-3">
                <span className="text-xs font-semibold text-[#2D232E]">
                  {activeStep.previewData.title}
                </span>
                <span className="rounded-md bg-[#EDF4ED] px-2 py-0.5 text-[10px] font-medium text-[#204A27] border border-[#C8DEC9]">
                  {activeStep.previewData.badge}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                {activeStep.previewData.metrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-lg border border-[#E0DDCF] bg-[#FFFFFF] p-3"
                  >
                    <span className="text-[11px] text-[#756D74] block">{m.label}</span>
                    <span className="mt-1 block text-base font-semibold text-[#2D232E] font-mono tabular-nums">
                      {m.value}
                    </span>
                    <span className="text-[10px] text-[#534B52] block mt-0.5">
                      {m.sub}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 text-[11px] font-mono text-[#756D74] text-center border-t border-[#E0DDCF] pt-3">
                Deterministic operational data · No synthetic metrics
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
