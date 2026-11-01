"use client"

import Link from "next/link"
import { motion, useReducedMotion } from "motion/react"
import { ArrowRight } from "lucide-react"

export default function FinalCTA() {
  const shouldReduceMotion = useReducedMotion()

  return (
    <section className="relative border-t border-[#E0DDCF] bg-[#FFFFFF] py-20 sm:py-28">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5 }}
          className="rounded-3xl border border-[#E0DDCF] bg-[#F7F6F2] p-8 sm:p-14 shadow-xs"
        >
          <h2 className="text-3xl font-semibold tracking-tight text-[#2D232E] sm:text-5xl max-w-2xl mx-auto leading-tight">
            Make better decisions with a clearer view of your business.
          </h2>

          <p className="mx-auto mt-5 max-w-xl text-base text-[#534B52] leading-relaxed">
            Connect your sales, inventory, suppliers, and financial data into one governed intelligence workspace.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href="/signup"
              className="group inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#2D232E] px-7 py-3.5 text-sm font-semibold text-[#F1F0EA] shadow-sm transition-all hover:bg-[#474448] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] focus-visible:ring-offset-2"
            >
              <span>Explore Nexora</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>

            <Link
              href="/dashboard"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[#E0DDCF] bg-[#FFFFFF] px-7 py-3.5 text-sm font-semibold text-[#2D232E] shadow-2xs transition-all hover:bg-[#F1F0EA] hover:border-[#C4BFB0] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] focus-visible:ring-offset-2"
            >
              <span>View live demo</span>
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
