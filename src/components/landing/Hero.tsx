"use client"

import Link from "next/link"
import { motion, useReducedMotion } from "motion/react"
import {
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Layers,
  Clock,
  ShieldCheck,
  CheckCircle2,
  FileText,
} from "lucide-react"

export default function Hero() {
  const shouldReduceMotion = useReducedMotion()

  return (
    <section className="relative overflow-hidden pt-28 pb-16 sm:pt-36 sm:pb-24">
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Header & Copy */}
        <div className="mx-auto max-w-4xl text-center">
          {/* Eyebrow */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#E0DDCF] bg-[#FFFFFF] px-3.5 py-1 text-[11px] font-mono tracking-[0.2em] text-[#534B52] shadow-xs"
          >
            <span>BUSINESS INTELLIGENCE, MADE CLEAR.</span>
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: "easeOut" }}
            className="text-4xl font-semibold tracking-tight text-[#2D232E] sm:text-6xl lg:text-[4.25rem] leading-[1.08]"
          >
            Know your business.{" "}
            <span className="block sm:inline text-[#474448]">
              Understand what needs to change.
            </span>
          </motion.h1>

          {/* Supporting text */}
          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16, ease: "easeOut" }}
            className="mx-auto mt-6 max-w-2xl text-base sm:text-lg leading-relaxed text-[#534B52]"
          >
            Nexora brings your sales, inventory, suppliers, and financial data together to explain business performance, uncover operational problems, and help you make better-informed decisions.
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24, ease: "easeOut" }}
            className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row"
          >
            <Link
              href="/signup"
              className="group inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#2D232E] px-6 py-3.5 text-sm font-semibold text-[#F1F0EA] shadow-sm transition-all hover:bg-[#474448] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] focus-visible:ring-offset-2"
            >
              <span>Explore Nexora</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>

            <a
              href="#product-story"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[#E0DDCF] bg-[#FFFFFF] px-6 py-3.5 text-sm font-semibold text-[#2D232E] shadow-2xs transition-all hover:bg-[#F1F0EA] hover:border-[#C4BFB0] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] focus-visible:ring-offset-2"
            >
              <span>View live demo</span>
            </a>
          </motion.div>
        </div>

        {/* Hero Product Visual Showcase */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="relative mt-12 sm:mt-16 mx-auto max-w-5xl"
        >
          {/* Outer Application Frame */}
          <div className="overflow-hidden rounded-2xl border border-[#E0DDCF] bg-[#FFFFFF] shadow-xl shadow-[#2D232E]/5">
            {/* Application Window Bar */}
            <div className="flex h-11 items-center justify-between border-b border-[#E0DDCF] bg-[#F1F0EA]/70 px-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E0DDCF] border border-[#C4BFB0]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E0DDCF] border border-[#C4BFB0]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E0DDCF] border border-[#C4BFB0]" />
                </div>
                <span className="text-xs font-mono text-[#534B52] border-l border-[#E0DDCF] pl-3 hidden sm:inline">
                  demo-workspace / apex-retail-group (illustrative fixture)
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#204A27] bg-[#EDF4ED] px-2.5 py-0.5 rounded-md border border-[#C8DEC9]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#204A27]" />
                <span>Demo Telemetry: 4 streams active</span>
              </div>
            </div>

            {/* Application Interior */}
            <div className="p-5 sm:p-7 space-y-6 bg-[#F7F6F2]/30">
              {/* Executive Summary Metrics */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E0DDCF] bg-[#FFFFFF] p-4">
                  <div className="flex items-center justify-between text-xs text-[#534B52]">
                    <span>30-Day Net Revenue</span>
                    <TrendingUp className="h-3.5 w-3.5 text-[#204A27]" />
                  </div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight text-[#2D232E] tabular-nums font-mono">
                    ₹44,03,545
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-[#204A27] font-medium">
                    <span>+14.2%</span>
                    <span className="text-[#756D74]">vs prior period</span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E0DDCF] bg-[#FFFFFF] p-4">
                  <div className="flex items-center justify-between text-xs text-[#534B52]">
                    <span>Operational Orders</span>
                    <Layers className="h-3.5 w-3.5 text-[#474448]" />
                  </div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight text-[#2D232E] tabular-nums font-mono">
                    1,842 Orders
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-[#534B52] font-medium">
                    <span>99.2% fulfilled</span>
                    <span className="text-[#756D74]">· 0 backlog</span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E0DDCF] bg-[#FFFFFF] p-4">
                  <div className="flex items-center justify-between text-xs text-[#534B52]">
                    <span>Diagnostic Triage</span>
                    <AlertTriangle className="h-3.5 w-3.5 text-[#6B4310]" />
                  </div>
                  <div className="mt-2 text-2xl font-semibold tracking-tight text-[#2D232E] tabular-nums font-mono">
                    1 Active Issue
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-[#6B4310] font-medium">
                    <span>Stockout detected</span>
                    <span className="text-[#756D74]">· SKU #005</span>
                  </div>
                </div>
              </div>

              {/* Dual Diagnostic & Governed Action Preview */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Autopsy Investigation Card */}
                <div className="rounded-xl border border-[#E0DDCF] bg-[#FFFFFF] p-5">
                  <div className="flex items-center justify-between border-b border-[#ECE9DF] pb-3">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[#2D232E]" />
                      <span className="text-xs font-semibold text-[#2D232E]">
                        Business Autopsy Diagnostic
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[#756D74]">
                      ID: AUTOPSY-2026-081
                    </span>
                  </div>

                  <div className="mt-3.5 space-y-2.5">
                    <div className="rounded-lg bg-[#FAF3E8] p-3 border border-[#E8D4B4]/70">
                      <div className="flex items-center justify-between text-xs font-medium text-[#6B4310]">
                        <span>Variance Detected</span>
                        <span className="font-mono tabular-nums">-₹4,80,000 (-11.2%)</span>
                      </div>
                      <p className="mt-1 text-xs text-[#474448]">
                        Revenue dropped despite stable store traffic and healthy gross transaction volume.
                      </p>
                    </div>

                    <div className="rounded-lg bg-[#F7F6F2] p-3 border border-[#E0DDCF]">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#2D232E]">
                        <Clock className="h-3.5 w-3.5 text-[#534B52]" />
                        <span>Root Cause Pinpointed</span>
                      </div>
                      <p className="mt-1 text-xs text-[#534B52]">
                        Top SKU #005 was out of stock for 14 days due to supplier shipment latency (+3.8 days).
                      </p>
                    </div>
                  </div>
                </div>

                {/* Governed Action Card (Autopilot) */}
                <div className="rounded-xl border border-[#E0DDCF] bg-[#FFFFFF] p-5">
                  <div className="flex items-center justify-between border-b border-[#ECE9DF] pb-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#204A27]" />
                      <span className="text-xs font-semibold text-[#2D232E]">
                        Autopilot Action Governance
                      </span>
                    </div>
                    <span className="rounded-full bg-[#FAF3E8] px-2 py-0.5 text-[10px] font-semibold text-[#6B4310] border border-[#E8D4B4]">
                      Pending Approval
                    </span>
                  </div>

                  <div className="mt-3.5 space-y-2.5">
                    <div>
                      <h4 className="text-xs font-semibold text-[#2D232E]">
                        Adjust Safety Stock Buffer & Split Supplier Allocation
                      </h4>
                      <p className="mt-1 text-xs text-[#534B52]">
                        Deterministic simulation projects +₹3,20,000 monthly recovered sales at ₹45,000 inventory carrying cost.
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#ECE9DF] text-xs">
                      <span className="text-[#756D74]">Simulated Net Recovery</span>
                      <span className="font-mono font-semibold text-[#204A27] tabular-nums">
                        +₹2,75,000 / mo
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#204A27]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Governance Gate Active
                      </span>
                      <span className="text-[11px] text-[#756D74]">
                        · Requires owner sign-off
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Explicit Illustrative Data Label */}
              <div className="pt-2 text-center border-t border-[#ECE9DF] text-[11px] font-mono text-[#756D74]">
                Illustrative demo fixture · Sample scenario demonstrating Business Autopsy &amp; Autopilot governance
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
