import Link from "next/link"
import type { Metadata } from "next"
import Breadcrumbs from "@/components/layout/Breadcrumbs"
import PublicPageShell from "@/components/landing/PublicPageShell"

export const metadata: Metadata = {
  title: "Contact Nexora",
  description: "Have a question about Nexora or want to talk about your business data?",
  alternates: { canonical: "/contact" },
}

export default function Page() {
  return (
    <PublicPageShell>
      <main className="page-shell">
        <div className="mx-auto max-w-3xl">
          <Breadcrumbs items={[{ label: "Contact Nexora" }]} homeHref="/" homeLabel="Home" />
          <p className="mt-10 text-sm font-semibold text-brand-link">Contact</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">Start with your Nexora account.</h1>
          <p className="mt-5 max-w-[60ch] text-lg leading-8 text-text-secondary">Nexora does not currently publish a contact address or provide a contact form on this page.</p>
          <section className="mt-10 border-y border-border-default py-7 text-sm leading-7 text-text-secondary">
            <p>If you are exploring the product, create an account to continue to workspace setup. Existing users can sign in to return to their business workspace.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/signup" className="inline-flex min-h-11 items-center rounded-lg bg-brand-action px-4 py-2.5 text-sm font-semibold text-brand-action-ink hover:bg-brand-action-hover">Create account</Link>
              <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg border border-border-default bg-surface px-4 py-2.5 text-sm font-semibold text-text-primary hover:bg-surface-subtle">Sign in</Link>
            </div>
          </section>
        </div>
      </main>
    </PublicPageShell>
  )
}
