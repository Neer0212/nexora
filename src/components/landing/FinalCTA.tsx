"use client"

import Link from "next/link"
import { motion, useReducedMotion } from "motion/react"
import { ArrowRight } from "lucide-react"

export default function FinalCTA() {
  const shouldReduceMotion = useReducedMotion()

  return (
    <section className="motion-final relative border-t border-border-default py-20 sm:py-28">
      <div className="motion-width">
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0.8, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5 }}
          className="relative text-left"
        >
          <h2 className="max-w-3xl text-4xl font-semibold leading-[1.04] tracking-[-0.055em] text-text-primary sm:text-5xl lg:text-7xl">
            Make better decisions with a clearer view of your business.
          </h2>

          <p className="mt-5 max-w-xl text-base text-text-secondary leading-relaxed">
            Bring your business context into one place, then explore the workflows for investigation, decision modeling, and governed review.
          </p>

          <div className="mt-8 flex flex-col items-start gap-3.5 sm:flex-row">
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
