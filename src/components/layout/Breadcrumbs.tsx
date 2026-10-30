import Link from "next/link"
import { ChevronRight, Home } from "lucide-react"

export type Breadcrumb = { label: string; href?: string }

export default function Breadcrumbs({ items }: { items: Breadcrumb[] }) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-taupe"
    >
      <Link
        href="/dashboard"
        aria-label="Dashboard"
        className="inline-flex items-center rounded-md p-1 transition hover:bg-parchment hover:text-shadow"
      >
        <Home className="h-3.5 w-3.5" />
      </Link>

      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="flex items-center gap-1.5">
          <ChevronRight className="h-3 w-3 text-taupe/40" />
          {item.href ? (
            <Link href={item.href} className="transition hover:text-shadow">
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" className="font-medium text-shadow">
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  )
}
