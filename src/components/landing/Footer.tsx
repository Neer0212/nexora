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
  { label: "Sign in", href: "/login" },
  { label: "Get started", href: "/signup" },
  { label: "Live demo", href: "/dashboard" },
]

export default function Footer() {
  return (
    <footer className="border-t border-[#E0DDCF] bg-[#FFFFFF] text-[#2D232E]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="py-14 sm:py-16">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
            {/* Brand Column */}
            <div>
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] rounded"
                aria-label="Nexora home"
              >
                <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-[#2D232E]/5 p-1 border border-[#E0DDCF]">
                  <Image
                    src="/nexora.logo.png"
                    alt="Nexora mark"
                    width={28}
                    height={28}
                    className="h-6 w-6 object-contain"
                  />
                </div>
                <span className="text-base font-semibold tracking-tight text-[#2D232E]">
                  nexora
                </span>
              </Link>

              <p className="mt-4 max-w-xs text-xs sm:text-sm leading-relaxed text-[#534B52]">
                Deterministic business intelligence and decision support for modern commerce and operations.
              </p>

              <p className="mt-4 text-[11px] font-mono text-[#756D74]">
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
        <div className="flex flex-col gap-4 border-t border-[#E0DDCF] py-6 sm:flex-row sm:items-center sm:justify-between text-xs text-[#756D74]">
          <p>© {new Date().getFullYear()} Nexora. All rights reserved.</p>

          <div className="flex items-center gap-6">
            <Link
              href="/privacy"
              className="transition-colors hover:text-[#2D232E] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#2D232E] rounded"
            >
              Privacy
            </Link>

            <Link
              href="/terms"
              className="transition-colors hover:text-[#2D232E] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#2D232E] rounded"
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
      <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#2D232E]">
        {title}
      </h3>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.label}>
            {link.href.startsWith("#") ? (
              <a
                href={link.href}
                className="text-xs text-[#534B52] transition-colors hover:text-[#2D232E] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#2D232E] rounded"
              >
                {link.label}
              </a>
            ) : (
              <Link
                href={link.href}
                className="text-xs text-[#534B52] transition-colors hover:text-[#2D232E] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#2D232E] rounded"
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
