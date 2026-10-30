import { Database, Upload } from "lucide-react"
import Link from "next/link"

type EmptyStateProps = {
  icon?: React.ReactNode
  title: string
  description: string
  ctaLabel?: string
  ctaHref?: string
}

/**
 * Reusable empty state component for pages with no data.
 * Updated to adhere to the Nexora Warm Neutral design system.
 */
export default function EmptyState({
  icon,
  title,
  description,
  ctaLabel,
  ctaHref,
}: EmptyStateProps) {
  return (
    <div className="flex min-h-[380px] items-center justify-center p-6">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-bone bg-parchment text-shadow shadow-xs">
          {icon ?? <Database className="h-6 w-6 text-taupe" />}
        </div>

        <h3 className="text-base font-semibold text-shadow">{title}</h3>

        <p className="mt-2 text-sm leading-relaxed text-gunmetal">
          {description}
        </p>

        {ctaLabel && ctaHref && (
          <Link
            href={ctaHref}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-shadow px-4 py-2.5 text-xs font-semibold text-parchment transition-colors hover:bg-gunmetal shadow-xs"
          >
            <Upload className="h-3.5 w-3.5" />
            {ctaLabel}
          </Link>
        )}
      </div>
    </div>
  )
}
