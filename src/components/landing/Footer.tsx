import Image from "next/image"
import Link from "next/link"

const productModules = [
  { label: "Business Autopsy", href: "/autopsy" },
  { label: "Business Brain", href: "/brain" },
  { label: "Analytics", href: "/dashboard" },
  { label: "Decision Simulator", href: "/simulator" },
  { label: "Recommendations", href: "/recommendations" },
  { label: "What Changed", href: "/what-changed" },
  { label: "Autopilot", href: "/autopilot" },
]

const workflowSteps = [
  { label: "Capabilities", href: "#problem" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Product modules", href: "#modules" },
  { label: "Operational walkthrough", href: "#product-story" },
]

const accountLinks = [
  { label: "Create account", href: "/signup" },
  { label: "Sign in", href: "/login" },
]

export default function Footer() {
  return (
    <footer className="border-t border-border-default bg-surface text-text-primary">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="py-14 sm:py-16">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
            {/* Brand Column */}
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
                aria-label="Nexora home"
              >
                <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-surface-inverse/5 p-1 border border-border-default">
                  <Image
                    src="/nexora.logo.png"
                    alt="Nexora mark"
                    width={28}
                    height={28}
                    className="h-6 w-6 object-contain"
                  />
                </div>
                <span className="text-base font-semibold tracking-tight text-text-primary">
                  nexora
                </span>
              </Link>

              <p className="mt-4 max-w-xs text-xs sm:text-sm leading-relaxed text-text-secondary">
                Business intelligence and decision support for local business owners and operators.
              </p>

              <p className="mt-4 text-[11px] font-mono text-text-muted">
                Know your business. Understand what needs to change.
              </p>
            </div>

            {/* Modules Column */}
            <FooterColumn title="Platform Modules" links={productModules} />

            {/* Workflow Column */}
            <FooterColumn title="Workflow" links={workflowSteps} />

            {/* Account Column */}
            <FooterColumn title="Access" links={accountLinks} />
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col gap-4 border-t border-border-default py-6 sm:flex-row sm:items-center sm:justify-between text-xs text-text-muted">
          <p>© {new Date().getFullYear()} Nexora. All rights reserved.</p>

          <div className="flex items-center gap-6">
            <Link
              href="/privacy"
              className="transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-focus-ring rounded"
            >
              Privacy
            </Link>

            <Link
              href="/terms"
              className="transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-focus-ring rounded"
            >
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

function FooterColumn({
  title,
  links,
}: {
  title: string
  links: { label: string; href: string }[]
}) {
  return (
    <div>
      <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-text-primary">
        {title}
      </h3>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.label}>
            {link.href.startsWith("#") ? (
              <a
                href={link.href}
                className="text-xs text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-focus-ring rounded"
              >
                {link.label}
              </a>
            ) : (
              <Link
                href={link.href}
                className="text-xs text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-focus-ring rounded"
              >
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
