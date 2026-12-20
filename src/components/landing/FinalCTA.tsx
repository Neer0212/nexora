"use client"

import Link from "next/link"
import { motion, useReducedMotion } from "motion/react"
import { ArrowRight } from "lucide-react"

export default function FinalCTA() {
  const shouldReduceMotion = useReducedMotion()

  return (
    <section className="relative border-t border-border-default bg-surface py-20 sm:py-28">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5 }}
          className="rounded-3xl border border-border-default bg-canvas p-8 sm:p-14 shadow-xs"
        >
          <h2 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-5xl max-w-2xl mx-auto leading-tight">
            Make better decisions with a clearer view of your business.
          </h2>

          <p className="mx-auto mt-5 max-w-xl text-base text-text-secondary leading-relaxed">
            Bring your business context into one place, then explore the workflows for investigation, decision modeling, and governed review.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href="/signup"
              className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-action px-7 py-3.5 text-sm font-semibold text-brand-action-ink transition-colors hover:bg-brand-action-hover sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              <span>Create your account</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>

            <a
              href="#product-story"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-border-default bg-surface px-7 py-3.5 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-subtle sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
            >
              <span>See how it works</span>
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
