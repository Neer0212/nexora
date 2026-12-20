import type { Metadata } from "next"
import Breadcrumbs from "@/components/layout/Breadcrumbs"
import PublicPageShell from "@/components/landing/PublicPageShell"

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Nexora approaches privacy and business data.",
  alternates: { canonical: "/privacy" },
}

export default function Page() {
  return (
    <PublicPageShell>
      <main className="page-shell">
        <article className="mx-auto max-w-3xl">
          <Breadcrumbs items={[{ label: "Privacy" }]} homeHref="/" homeLabel="Home" />
          <p className="mt-10 text-sm font-semibold text-brand-link">Legal information</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">Privacy</h1>
          <p className="mt-5 text-lg leading-8 text-text-secondary">A product-stage privacy overview.</p>
          <section className="mt-10 border-y border-border-default py-7 text-sm leading-7 text-text-secondary">
            <p>Nexora is designed around the principle that business data should be handled deliberately and transparently. This page is not a complete privacy notice.</p>
            <p className="mt-4">A final privacy notice describing the product&apos;s data practices must be published before production launch.</p>
          </section>
        </article>
      </main>
    </PublicPageShell>
  )
}
