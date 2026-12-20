import type { Metadata } from "next"
import Breadcrumbs from "@/components/layout/Breadcrumbs"
import PublicPageShell from "@/components/landing/PublicPageShell"

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The basic terms for using Nexora.",
  alternates: { canonical: "/terms" },
}

export default function Page() {
  return (
    <PublicPageShell>
      <main className="page-shell">
        <article className="mx-auto max-w-3xl">
          <Breadcrumbs items={[{ label: "Terms of use" }]} homeHref="/" homeLabel="Home" />
          <p className="mt-10 text-sm font-semibold text-brand-link">Legal information</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">Terms of use</h1>
          <p className="mt-5 text-lg leading-8 text-text-secondary">Nexora is currently in product development.</p>
          <section className="mt-10 border-y border-border-default py-7 text-sm leading-7 text-text-secondary">
            <p>Final terms covering accounts, acceptable use, data processing, subscriptions, and service limitations have not yet been published.</p>
            <p className="mt-4">The complete terms must be available before production launch.</p>
          </section>
        </article>
      </main>
    </PublicPageShell>
  )
}
