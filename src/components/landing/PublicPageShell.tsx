import Link from "next/link"
import { ArrowRight, Sparkles } from "lucide-react"
import ThemeSwitcher from "@/components/layout/ThemeSwitcher"

export default function PublicPageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-text-primary">
      <header className="border-b border-border-default bg-surface">
        <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring" aria-label="Nexora home">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-action text-brand-action-ink"><Sparkles aria-hidden="true" className="h-4 w-4" /></span>
            <span className="text-base font-semibold tracking-tight">nexora</span>
          </Link>
          <nav aria-label="Public navigation" className="flex items-center gap-2 sm:gap-3">
            <Link href="/about" className="hidden rounded-md px-2 py-2 text-sm text-text-secondary hover:text-text-primary sm:inline-flex">About</Link>
            <Link href="/contact" className="hidden rounded-md px-2 py-2 text-sm text-text-secondary hover:text-text-primary sm:inline-flex">Contact</Link>
            <ThemeSwitcher />
            <Link href="/signup" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand-action px-3.5 py-2 text-xs font-semibold text-brand-action-ink hover:bg-brand-action-hover sm:text-sm">
              Create account <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="border-t border-border-default bg-surface">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>Business intelligence for local businesses.</span>
          <nav aria-label="Legal links" className="flex gap-5">
            <Link href="/privacy" className="hover:text-text-primary">Privacy</Link>
            <Link href="/terms" className="hover:text-text-primary">Terms</Link>
            <Link href="/login" className="hover:text-text-primary">Sign in</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
