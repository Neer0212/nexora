"use client"

import { useState } from "react"
import Link from "next/link"
import {
  FileText,
  Brain,
  BarChart3,
  Sliders,
  CheckCircle2,
  GitCompare,
  ShieldCheck,
  ArrowRight,
} from "lucide-react"

interface ModuleInfo {
  id: string
  name: string
  route: string
  category: string
  icon: typeof FileText
  summary: string
  capabilities: string[]
  previewCard: {
    title: string
    status: string
    statusColor: string
    detail: string
    stats: { label: string; value: string }[]
  }
}

const modules: ModuleInfo[] = [
  {
    id: "autopsy",
    name: "Business Autopsy",
    route: "/autopsy",
    category: "Root-Cause Triage",
    icon: FileText,
    summary:
      "Identify operational problems and investigate their possible causes using available business evidence.",
    capabilities: [
      "Decomposes revenue changes into volume vs. price variance",
      "Correlates sales dips with inventory stockouts",
      "Traces supply chain purchase order latency",
      "Verifiable diagnostic audit without narrative hallucinations",
    ],
    previewCard: {
      title: "Active Autopsy: SKU #005 Stockout",
      status: "Root Cause Verified",
      statusColor: "bg-[#FAEEEE] text-[#6E1E1E] border-[#E8C1C1]",
      detail:
        "14 out-of-stock days accounted for ₹4,80,000 lost revenue. Root cause traced to vendor delivery latency (+3.8 days).",
      stats: [
        { label: "Lost Revenue", value: "₹4,80,000" },
        { label: "Out of Stock", value: "14 Days" },
        { label: "Vendor Latency", value: "+3.8 Days" },
        { label: "Volume Drift", value: "+1.1% (Flat)" },
      ],
    },
  },
  {
    id: "brain",
    name: "Business Brain",
    route: "/brain",
    category: "Operational Telemetry",
    icon: Brain,
    summary:
      "Understand business performance and the availability of supporting operational data.",
    capabilities: [
      "Real-time health monitoring of connected data streams",
      "Evaluates schema completeness across sales, inventory, and finance",
      "Computes deterministic confidence ratings for business metrics",
      "Flags data ingestion gaps before analysis is executed",
    ],
    previewCard: {
      title: "Data Stream Telemetry & Readiness",
      status: "Telemetry Healthy",
      statusColor: "bg-[#EDF4ED] text-[#204A27] border-[#C8DEC9]",
      detail:
        "4 connected streams operating with 98.6% completeness score. Zero orphaned transactions across sales and inventory.",
      stats: [
        { label: "Data Quality", value: "98.6%" },
        { label: "Active Streams", value: "4 of 4" },
        { label: "Orphaned Rows", value: "0" },
        { label: "Sync Latency", value: "Real-time" },
      ],
    },
  },
  {
    id: "dashboard",
    name: "Analytics",
    route: "/dashboard",
    category: "Performance Overview",
    icon: BarChart3,
    summary:
      "Monitor business metrics, trends, and performance across sales, margin, and order volumes.",
    capabilities: [
      "Executive overview with net sales and period-over-period comparisons",
      "Gross margin analysis by category and SKU performance",
      "Customer order frequency and average transaction value",
      "Tabular financial numbers with exact reconciliation",
    ],
    previewCard: {
      title: "Executive Revenue & Margin Overview",
      status: "Net Sales Positive",
      statusColor: "bg-[#EDF4ED] text-[#204A27] border-[#C8DEC9]",
      detail:
        "30-day net sales of ₹44,03,545 up 14.2% against prior period. Gross margin expanded 1.6 percentage points to 41.8%.",
      stats: [
        { label: "Net Revenue", value: "₹44,03,545" },
        { label: "Period Growth", value: "+14.2%" },
        { label: "Gross Margin", value: "41.8%" },
        { label: "Total Orders", value: "1,842" },
      ],
    },
  },
  {
    id: "simulator",
    name: "Decision Simulator",
    route: "/simulator",
    category: "Scenario Modeling",
    icon: Sliders,
    summary:
      "Explore the potential impact of changing business assumptions before committing resources.",
    capabilities: [
      "Interactive sliders for pricing, discounts, demand, and costs",
      "Calculates revenue, margin, and cashflow outcomes mathematically",
      "Identifies trade-offs between inventory holding costs and stockout prevention",
      "Isolates scenarios so business data remains untouched",
    ],
    previewCard: {
      title: "Scenario: 4-Day Safety Stock Increase",
      status: "Simulation Complete",
      statusColor: "bg-[#FAF3E8] text-[#6B4310] border-[#E8D4B4]",
      detail:
        "Simulating a 4-day inventory buffer across top 5 SKUs recovers ₹3,20,000 monthly sales at ₹45,000 additional inventory holding cost.",
      stats: [
        { label: "Gross Recovery", value: "+₹3,20,000" },
        { label: "Holding Cost", value: "-₹45,000" },
        { label: "Net Benefit", value: "+₹2,75,000" },
        { label: "Breakeven", value: "12 Days" },
      ],
    },
  },
  {
    id: "recommendations",
    name: "Recommendations",
    route: "/recommendations",
    category: "Evidence-Based Guidance",
    icon: CheckCircle2,
    summary:
      "Prioritize operational opportunities and risks using deterministic evidence-based scoring.",
    capabilities: [
      "Calculates objective impact score (0-100) from operational data",
      "Classifies recommendations by effort, category, and urgency",
      "Governed status transitions: Pending → In Review → Implemented",
      "Complete provenance trail linking back to supporting ledger rows",
    ],
    previewCard: {
      title: "Recommendation: Restock Buffer Adjustment",
      status: "Score 91 / 100",
      statusColor: "bg-[#EDF4ED] text-[#204A27] border-[#C8DEC9]",
      detail:
        "Raise minimum reorder threshold for SKU #005 by 25 units. Prevents forecasted stockout during supplier lead-time fluctuations.",
      stats: [
        { label: "Impact Score", value: "91 / 100" },
        { label: "Effort", value: "Low" },
        { label: "Confidence", value: "High (94%)" },
        { label: "Target Area", value: "Inventory" },
      ],
    },
  },
  {
    id: "what-changed",
    name: "What Changed",
    route: "/what-changed",
    category: "Variance Intelligence",
    icon: GitCompare,
    summary:
      "Compare business performance across two adjacent time periods and understand what changed.",
    capabilities: [
      "Answers the four operational questions: What, How significant, What evidence, What next",
      "Waterfall factor breakdown across price, volume, discounts, and mix",
      "Side-by-side time window comparison with statistical significance",
      "Zero AI storytelling or hallucinated historical causes",
    ],
    previewCard: {
      title: "Period-over-Period Variance Analysis",
      status: "Significant Shift",
      statusColor: "bg-[#FAF3E8] text-[#6B4310] border-[#E8D4B4]",
      detail:
        "Net sales increased by ₹5,45,000 (+14.2%). Primary driver: Average Order Value rose 12.8% due to category bundling in electronics.",
      stats: [
        { label: "Total Shift", value: "+₹5,45,000" },
        { label: "AOV Delta", value: "+12.8%" },
        { label: "Unit Sales", value: "+1.2%" },
        { label: "Return Rate", value: "-0.4 pp" },
      ],
    },
  },
  {
    id: "autopilot",
    name: "Autopilot",
    route: "/autopilot",
    category: "Action Governance",
    icon: ShieldCheck,
    summary:
      "Review, approve, reject, and simulate proposed operational actions with an authoritative audit trail.",
    capabilities: [
      "Strict governance gate: human-in-the-loop review before any action moves forward",
      "Simulated execution sandbox without real-world side-effects",
      "Authoritative PostgreSQL state machine with strict transition security",
      "Comprehensive, immutable audit history capturing actor, timestamp, and rationale",
    ],
    previewCard: {
      title: "Governed Action: Supplier Reallocation",
      status: "Pending Executive Review",
      statusColor: "bg-[#FAF3E8] text-[#6B4310] border-[#E8D4B4]",
      detail:
        "Proposed reallocation of 30% order volume from Primary Vendor to Secondary Vendor to prevent delivery lead-time stockouts.",
      stats: [
        { label: "Action Status", value: "Pending" },
        { label: "Audit Logged", value: "Yes" },
        { label: "Simulated Run", value: "Passed" },
        { label: "Owner Gate", value: "Required" },
      ],
    },
  },
]

export default function ModulesSection() {
  const [selectedModuleId, setSelectedModuleId] = useState("autopsy")
  const activeModule = modules.find((m) => m.id === selectedModuleId) || modules[0]

  return (
    <section id="modules" className="relative border-t border-[#E0DDCF] bg-[#FFFFFF] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-[#2D232E] sm:text-4xl lg:text-5xl">
            Seven specialized modules.
            <span className="block text-[#534B52]">One integrated platform.</span>
          </h2>

          <p className="mt-4 text-base sm:text-lg leading-relaxed text-[#534B52]">
            Each module serves a distinct role in understanding operations, identifying problems, and governing business decisions.
          </p>
        </div>

        {/* Module Selector Pill Strip */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-2">
          {modules.map((m) => {
            const Icon = m.icon
            const isSelected = m.id === selectedModuleId
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedModuleId(m.id)}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] ${
                  isSelected
                    ? "bg-[#2D232E] text-[#F1F0EA] shadow-xs"
                    : "border border-[#E0DDCF] bg-[#F7F6F2] text-[#534B52] hover:bg-[#FFFFFF] hover:text-[#2D232E] hover:border-[#C4BFB0]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.name}</span>
              </button>
            )
          })}
        </div>

        {/* Selected Module Showcase Card */}
        <div className="mt-8 rounded-2xl border border-[#E0DDCF] bg-[#F7F6F2] p-6 sm:p-10 shadow-xs">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            {/* Left Content (7 cols) */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[#FFFFFF] px-2.5 py-1 text-xs font-mono text-[#534B52] border border-[#E0DDCF]">
                  {activeModule.category}
                </span>
                <span className="text-xs text-[#756D74]">Route: {activeModule.route}</span>
              </div>

              <div>
                <h3 className="text-2xl font-semibold tracking-tight text-[#2D232E] sm:text-3xl">
                  {activeModule.name}
                </h3>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#534B52]">
                  {activeModule.summary}
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <span className="text-xs font-mono uppercase tracking-wider text-[#756D74] block">
                  Core Capabilities
                </span>
                <ul className="space-y-2 text-xs sm:text-sm text-[#474448]">
                  {activeModule.capabilities.map((cap, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="mt-1 flex h-1.5 w-1.5 shrink-0 rounded-full bg-[#2D232E]" />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-[#E0DDCF]">
                <Link
                  href={activeModule.route}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2D232E] px-5 py-2.5 text-xs font-semibold text-[#F1F0EA] shadow-2xs hover:bg-[#474448] transition-all"
                >
                  <span>Explore {activeModule.name} in demo</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <span className="text-[11px] text-[#756D74] block mt-1.5">
                  Direct module route · Requires workspace authentication
                </span>
              </div>
            </div>

            {/* Right Card Preview (5 cols) */}
            <div className="lg:col-span-5 rounded-2xl border border-[#E0DDCF] bg-[#FFFFFF] p-5 sm:p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#ECE9DF] pb-3">
                <span className="text-xs font-semibold text-[#2D232E]">
                  {activeModule.previewCard.title}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-medium border ${activeModule.previewCard.statusColor}`}
                >
                  {activeModule.previewCard.status}
                </span>
              </div>

              <p className="mt-4 text-xs text-[#534B52] leading-relaxed">
                {activeModule.previewCard.detail}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#ECE9DF] pt-4">
                {activeModule.previewCard.stats.map((stat, i) => (
                  <div key={i} className="rounded-lg bg-[#F7F6F2] p-3 border border-[#E0DDCF]">
                    <span className="text-[11px] text-[#756D74] block">{stat.label}</span>
                    <span className="mt-0.5 block text-base font-semibold text-[#2D232E] font-mono tabular-nums">
                      {stat.value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-3 border-t border-[#ECE9DF] flex items-center justify-between text-[11px] font-mono text-[#756D74]">
                <span>Illustrative demo fixture</span>
                <span>Deterministic logic</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
