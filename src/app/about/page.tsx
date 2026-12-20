import Link from "next/link"
import type { Metadata } from "next"
import Breadcrumbs from "@/components/layout/Breadcrumbs"
import PublicPageShell from "@/components/landing/PublicPageShell"

export const metadata: Metadata = {
  title: "About Nexora",
  description: "Nexora is being built to make business data easier to understand and act on.",
  alternates: { canonical: "/about" },
}

export default function Page() {
  return (
    <PublicPageShell>
      <main className="page-shell">
        <div className="mx-auto max-w-3xl">
          <Breadcrumbs items={[{ label: "About Nexora" }]} homeHref="/" homeLabel="Home" />
          <p className="mt-10 text-sm font-semibold text-brand-link">About Nexora</p>
          <h1 className="mt-4 max-w-[15ch] text-4xl font-semibold leading-tight tracking-[-0.03em] sm:text-5xl">Business context for better decisions.</h1>
          <p className="mt-5 max-w-[62ch] text-lg leading-8 text-text-secondary">Nexora is designed to help local business owners move from operational information to investigation, decision evaluation, and governed review.</p>
          <section className="mt-10 border-y border-border-default py-7 text-sm leading-7 text-text-secondary">
            <p>Business Brain brings available business context into view. Business Autopsy supports investigation. Recommendations and the Decision Simulator help owners review choices. Autopilot provides a place to govern proposed actions.</p>
            <p className="mt-4">The product is still in development. Feature availability and results depend on the configured workspace, its data, and current release readiness.</p>
          </section>
          <Link href="/#how-it-works" className="mt-7 inline-flex min-h-11 items-center text-sm font-semibold text-brand-link hover:underline">Explore the workflow <span aria-hidden="true" className="ml-2">→</span></Link>
        </div>
      </main>
    </PublicPageShell>
  )
}
