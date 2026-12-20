"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Search, X } from "lucide-react"

const destinations = [
  ["Overview", "/dashboard", "Business summary"],
  ["Business Brain", "/brain", "Business context and signals"],
  ["Business Autopsy", "/autopsy", "Investigate performance"],
  ["Recommendations", "/recommendations", "Review suggested decisions"],
  ["Decision Simulator", "/simulator", "Evaluate a scenario"],
  ["Data Hub", "/data-hub", "Manage connected data"],
  ["Reports", "/reports", "View business reports"],
  ["Goals & Targets", "/goals", "Track business goals"],
  ["Ask Nexora", "/ask", "Ask about business context"],
  ["Autopilot", "/autopilot", "Govern proposals and actions"],
  ["Alerts", "/alerts", "Review business alerts"],
  ["Operations", "/operations", "Open operational workspace"],
  ["Orders", "/pos/orders", "Review point of sale orders"],
  ["Products", "/pos/products", "Manage products"],
  ["Inventory", "/pos/inventory", "Review stock"],
  ["Suppliers", "/pos/suppliers", "Manage suppliers"],
  ["Customers", "/pos/customers", "Manage customers"],
  ["Finance", "/finance", "Review financial activity"],
  ["Profile", "/profile", "Account and preferences"],
] as const

export default function CommandSearch() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  function closeSearch() {
    setOpen(false)
    setQuery("")
  }

  const results = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    if (!normalizedQuery) return destinations.slice(0, 6)
    return destinations.filter(([label, path, description]) =>
      `${label} ${path} ${description}`.toLocaleLowerCase().includes(normalizedQuery)
    ).slice(0, 8)
  }, [query])

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen(true)
        requestAnimationFrame(() => inputRef.current?.focus())
      }
      if (event.key === "Escape") closeSearch()
    }
    window.addEventListener("keydown", handleShortcut)
    return () => window.removeEventListener("keydown", handleShortcut)
  }, [])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => open ? closeSearch() : setOpen(true)}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-default bg-surface px-3 text-sm text-text-muted transition-colors hover:bg-surface-subtle hover:text-text-primary"
        aria-expanded={open}
        aria-controls="workspace-search"
      >
        <Search aria-hidden="true" className="h-4 w-4" />
        <span className="hidden sm:inline">Search</span>
        <kbd className="hidden rounded border border-border-subtle bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-text-muted sm:inline">⌘ / Ctrl K</kbd>
      </button>

      {open && (
        <div
          id="workspace-search"
          className="absolute right-0 top-12 z-[60] w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border-default bg-surface shadow-[var(--elevation-2)]"
          role="search"
        >
          <div className="flex items-center gap-2 border-b border-border-subtle px-3">
            <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-text-muted" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") closeSearch()
                if (event.key === "Enter" && results[0]) {
                  event.preventDefault()
                  router.push(results[0][1])
                  closeSearch()
                }
              }}
              placeholder="Find a workspace"
              className="h-12 min-w-0 flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-muted"
              aria-label="Search Nexora workspaces"
            />
            <button
              type="button"
              onClick={closeSearch}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-text-muted hover:bg-surface-subtle hover:text-text-primary"
              aria-label="Close search"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <nav aria-label="Workspace destinations" className="max-h-[min(60vh,24rem)] overflow-y-auto p-1.5">
            {results.length ? results.map(([label, href, description]) => (
              <Link
                key={href}
                href={href}
                onClick={closeSearch}
                className="flex min-h-12 items-center justify-between gap-4 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-surface-subtle focus-visible:bg-surface-subtle"
              >
                <span className="min-w-0">
                  <span className="block font-medium text-text-primary">{label}</span>
                  <span className="block truncate text-xs text-text-muted">{description}</span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-text-muted">{href}</span>
              </Link>
            )) : (
              <p className="px-3 py-6 text-center text-sm text-text-muted">No workspace matches “{query}”.</p>
            )}
          </nav>
          <div className="border-t border-border-subtle px-3 py-2 text-[11px] text-text-muted">
            Search navigates Nexora workspaces; it does not search business records.
          </div>
        </div>
      )}
    </div>
  )
}
