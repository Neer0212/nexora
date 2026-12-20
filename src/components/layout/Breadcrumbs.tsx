import Link from "next/link"
import { ChevronRight, Home } from "lucide-react"

export type Breadcrumb = { label: string; href?: string }

export default function Breadcrumbs({
  items,
  homeHref = "/dashboard",
  homeLabel = "Dashboard",
}: {
  items: Breadcrumb[]
  homeHref?: string
  homeLabel?: string
}) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-text-secondary"
    >
      <Link
        href={homeHref}
        aria-label={homeLabel}
        className="inline-flex items-center rounded-md p-1 transition hover:bg-surface-subtle hover:text-text-primary"
      >
        <Home className="h-3.5 w-3.5" />
      </Link>

      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="flex items-center gap-1.5">
          <ChevronRight className="h-3 w-3 text-text-secondary/40" />
          {item.href ? (
            <Link href={item.href} className="transition hover:text-text-primary">
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" className="font-medium text-text-primary">
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  )
}
