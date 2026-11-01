"use client"

import { motion, useReducedMotion } from "motion/react"
import { ShoppingCart, Package, Truck, CircleDollarSign, Check } from "lucide-react"

const silos = [
  {
    source: "Sales & POS",
    icon: ShoppingCart,
    observation: "Sales dipped 11.2% this month",
    limitation: "Counter receipts record transactions, but cannot identify why shoppers left without buying.",
  },
  {
    source: "Warehouse & Inventory",
    icon: Package,
    observation: "Overall stock level is 84% full",
    limitation: "Aggregated unit counts mask that your highest-margin SKU was depleted for two consecutive weeks.",
  },
  {
    source: "Suppliers & Lead Time",
    icon: Truck,
    observation: "Purchase orders marked fulfilled",
    limitation: "Shipments arrived 4 days past scheduled reorder dates, silently causing the warehouse stockout.",
  },
  {
    source: "Operating Expenses",
    icon: CircleDollarSign,
    observation: "Monthly expenses remained flat",
    limitation: "General accounting categorizes line items without tying cash burn to supplier performance or missed sales.",
  },
]

export default function ProblemSection() {
  const shouldReduceMotion = useReducedMotion()

  return (
    <section id="problem" className="relative border-t border-[#E0DDCF] bg-[#FFFFFF] py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center">
          <motion.h2
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5 }}
            className="text-3xl font-semibold tracking-tight text-[#2D232E] sm:text-4xl lg:text-5xl"
          >
            Numbers show what happened.
            <span className="block text-[#534B52]">They don&apos;t explain why.</span>
          </motion.h2>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mt-5 text-base sm:text-lg leading-relaxed text-[#534B52]"
          >
            Most businesses operate with fragmented data. When a metric shifts unexpectedly, teams spend days exporting spreadsheets and comparing reports to find the cause.
          </motion.p>
        </div>

        {/* Editorial Comparative Layout */}
        <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Left Column: Fragmented Silos (7 cols) */}
          <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-[#E0DDCF] bg-[#F7F6F2] p-6 sm:p-8">
            <div>
              <div className="flex items-center justify-between border-b border-[#E0DDCF] pb-4">
                <span className="text-xs font-mono tracking-wider uppercase text-[#756D74]">
                  Disconnected Operational Reality
                </span>
                <span className="text-xs font-medium text-[#6B4310] bg-[#FAF3E8] px-2.5 py-0.5 rounded-md border border-[#E8D4B4]">
                  Isolated Datasets
                </span>
              </div>

              <div className="mt-6 space-y-4">
                {silos.map((silo) => {
                  const Icon = silo.icon
                  return (
                    <div
                      key={silo.source}
                      className="rounded-xl border border-[#E0DDCF] bg-[#FFFFFF] p-4 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F1F0EA] text-[#474448]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#2D232E]">
                              {silo.source}
                            </span>
                            <span className="text-[11px] font-mono text-[#534B52] bg-[#F1F0EA] px-2 py-0.5 rounded">
                              {silo.observation}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#534B52] leading-normal">
                            {silo.limitation}
                          </p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-[#E0DDCF] bg-[#F1F0EA] p-4 text-xs text-[#534B52]">
              <span className="font-semibold text-[#2D232E]">The result:</span> Guesswork, disputed numbers, and delayed operational intervention.
            </div>
          </div>

          {/* Right Column: Nexora Connected Intelligence (5 cols) */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-[#2D232E] bg-[#2D232E] p-6 sm:p-8 text-[#F1F0EA]">
            <div>
              <div className="flex items-center justify-between border-b border-[#474448] pb-4">
                <span className="text-xs font-mono tracking-wider uppercase text-[#E0DDCF]">
                  The Nexora Model
                </span>
                <span className="text-xs font-medium text-[#204A27] bg-[#EDF4ED] px-2.5 py-0.5 rounded-md">
                  Unified Causal Graph
                </span>
              </div>

              <div className="mt-6 space-y-5">
                <div>
                  <h3 className="text-base font-semibold text-[#FFFFFF]">
                    Cross-functional context
                  </h3>
                  <p className="mt-1.5 text-xs text-[#E0DDCF] leading-relaxed">
                    Nexora joins point-of-sale transactions with inventory states, vendor delivery histories, and expense sheets.
                  </p>
                </div>

                <div className="space-y-3 pt-3 border-t border-[#474448]/80">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E0DDCF]/20 text-[#E0DDCF]">
                      <Check className="h-3 w-3" />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-[#FFFFFF]">
                        Deterministic Evidence
                      </span>
                      <p className="text-xs text-[#E0DDCF] mt-0.5">
                        Every diagnostic insight links directly to underlying transaction rows and timestamps.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E0DDCF]/20 text-[#E0DDCF]">
                      <Check className="h-3 w-3" />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-[#FFFFFF]">
                        Root-Cause Tracing
                      </span>
                      <p className="text-xs text-[#E0DDCF] mt-0.5">
                        Isolates whether shifts stem from customer demand, pricing, discounts, stockouts, or supplier lag.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E0DDCF]/20 text-[#E0DDCF]">
                      <Check className="h-3 w-3" />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-[#FFFFFF]">
                        Simulated Decisions
                      </span>
                      <p className="text-xs text-[#E0DDCF] mt-0.5">
                        Test assumptions before acting so you understand probable operational trade-offs upfront.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#474448]">
              <span className="text-xs font-mono text-[#E0DDCF]/80">
                Data truth without hallucinations or approximations.
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
