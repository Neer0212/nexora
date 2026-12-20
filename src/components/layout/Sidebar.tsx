"use client"

import React, { useEffect, useRef } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import type { IndustryConfig } from "@/lib/industries"
import {
  Activity, Bell, Bot, Brain, Boxes, Building2, ChevronDown,
  ClipboardCheck, Database, FileSearch, FileText, FolderKanban,
  MessageCircleQuestion, PackageSearch, Sparkles, Target, TrendingUp,
  User, Users, Package, LineChart, ShoppingCart, Receipt, Store,
  Truck, Wallet, UserCircle, UtensilsCrossed, Scissors, Dumbbell,
  Stethoscope, Car, GraduationCap, Hotel, CalendarCheck, SlidersHorizontal
} from "lucide-react"

// Icon map — maps string icon names from IndustryConfig to Lucide components
const ICON_MAP: Record<string, React.ElementType> = {
  Activity, Bell, Bot, Brain, Boxes, Building2, ChevronDown,
  ClipboardCheck, Database, FileSearch, FileText, FolderKanban,
  MessageCircleQuestion, PackageSearch, Sparkles, Target, TrendingUp,
  User, Users, Package, LineChart, ShoppingCart, Receipt, Store,
  Truck, Wallet, UserCircle, UtensilsCrossed, Scissors, Dumbbell,
  Stethoscope, Car, GraduationCap, Hotel, CalendarCheck,
}

function getIcon(name: string): React.ElementType {
  return ICON_MAP[name] ?? Store
}

// Static nav sections that don't change by industry
const understandNav = [
  { label: "Overview", href: "/dashboard", icon: Activity },
  { label: "Business Brain", href: "/brain", icon: Brain },
  { label: "Finance", href: "/finance", icon: TrendingUp },
  { label: "Operations", href: "/operations", icon: Activity },
  { label: "Intelligence", href: "/intelligence", icon: Sparkles },
  { label: "Data Hub", href: "/data-hub", icon: Database },
]

const investigateNav = [
  { label: "Business Autopsy", href: "/autopsy", icon: FileSearch },
  { label: "Entities", href: "/entities", icon: Building2 },
  { label: "Inventory", href: "/inventory", icon: Boxes },
  { label: "Suppliers", href: "/suppliers", icon: PackageSearch },
  { label: "Projects", href: "/projects", icon: FolderKanban },
  { label: "What Changed", href: "/what-changed", icon: TrendingUp },
]

const decideNav = [
  { label: "Autopilot", href: "/autopilot", icon: Bot },
  { label: "Recommendations", href: "/recommendations", icon: Sparkles },
  { label: "Decision Simulator", href: "/simulator", icon: SlidersHorizontal },
  { label: "Alerts", href: "/alerts", icon: Bell },
  { label: "Ask Nexora", href: "/ask", icon: MessageCircleQuestion },
  { label: "Reports", href: "/reports", icon: FileText },
]

const intelligenceNav = [
  { label: "Goals & Targets", href: "/goals", icon: Target },
  { label: "Forecasting", href: "/forecasting", icon: LineChart },
  { label: "Customers", href: "/customers", icon: Users },
  { label: "Products", href: "/products", icon: Package },
]

export function NavItem({
  href,
  label,
  icon: Icon,
  pathname,
  onNavigate,
}: {
  href: string
  label: string
  icon: React.ElementType
  pathname: string
  onNavigate?: () => void
}) {
  const isActive = href === "/pos"
    ? pathname === "/pos"
    : pathname === href ||
      pathname.startsWith(`${href}/`) ||
      (href === "/what-changed" && (pathname === "/changes" || pathname.startsWith("/changes/"))) ||
      (href === "/autopilot" && (pathname === "/actions" || pathname.startsWith("/actions/")))

  return (
    <Link
      href={href}
      onClick={onNavigate}
      data-active={isActive ? "true" : undefined}
      className={[
        "group flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
        isActive
          ? "border border-brand-action/20 bg-brand-wash font-semibold text-brand-link"
          : "text-text-secondary hover:bg-surface-subtle hover:text-text-primary",
      ].join(" ")}
    >
      <Icon
        className={[
          "h-[17px] w-[17px] shrink-0 transition-colors",
          isActive
            ? "text-brand-link"
            : "text-text-muted group-hover:text-text-primary",
        ].join(" ")}
        strokeWidth={1.8}
      />
      <span>{label}</span>
    </Link>
  )
}

export function NavSection({
  label,
  items,
  pathname,
  onNavigate,
}: {
  label: string
  items: Array<{ label: string; href: string; icon: React.ElementType }>
  pathname: string
  onNavigate?: () => void
}) {
  return (
    <div className="mt-6">
      {label && (
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-text-muted">
          {label}
        </p>
      )}
      <div className="space-y-0.5">
        {items.map((item) => (
          <NavItem
            key={item.href}
            {...item}
            pathname={pathname}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </div>
  )
}

export function SidebarNavContent({
  industryConfig,
  onNavigate,
}: {
  industryConfig: IndustryConfig
  onNavigate?: () => void
}) {
  const pathname = usePathname()

  const operationsItems = industryConfig.navigation.operationsItems.map((item) => ({
    ...item,
    icon: getIcon(item.icon),
  }))

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Business switcher */}
      <Link
        href="/dashboard"
        onClick={onNavigate}
        className="mb-4 flex items-center justify-between rounded-lg border border-border-default bg-surface px-3 py-2 transition-colors hover:bg-surface-subtle"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-default bg-surface-subtle">
            <Building2 className="h-4 w-4 text-brand-link" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-text-primary">
              Your Business
            </p>
            <p className="text-xs text-text-muted">
              {industryConfig.shortName}
            </p>
          </div>
        </div>
        <ChevronDown className="h-4 w-4 text-text-muted" />
      </Link>

      {/* Industry-aware operations */}
      <NavSection
        label={industryConfig.navigation.operationsLabel}
        items={operationsItems}
        pathname={pathname}
        onNavigate={onNavigate}
      />

      {/* Static core sections with visible category names */}
      <NavSection
        label="Understand"
        items={understandNav}
        pathname={pathname}
        onNavigate={onNavigate}
      />
      <NavSection
        label="Investigate"
        items={investigateNav}
        pathname={pathname}
        onNavigate={onNavigate}
      />
      <NavSection
        label="Planning & Assets"
        items={intelligenceNav}
        pathname={pathname}
        onNavigate={onNavigate}
      />
      <NavSection
        label="Decide & Assist"
        items={decideNav}
        pathname={pathname}
        onNavigate={onNavigate}
      />
    </div>
  )
}

export default function Sidebar({ industryConfig }: { industryConfig: IndustryConfig }) {
  const pathname = usePathname()
  const navContainerRef = useRef<HTMLDivElement>(null)

  // Preserve and restore scroll position across Next.js route navigation
  useEffect(() => {
    const container = navContainerRef.current
    if (!container) return

    const savedScroll = sessionStorage.getItem("nexora_sidebar_scroll")
    if (savedScroll !== null) {
      container.scrollTop = Number(savedScroll)
    }

    // Ensure the active item is visible in view
    const activeItem = container.querySelector("[data-active='true']")
    if (activeItem) {
      activeItem.scrollIntoView({ block: "nearest", behavior: "instant" })
    }
  }, [pathname])

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    sessionStorage.setItem("nexora_sidebar_scroll", String(e.currentTarget.scrollTop))
  }

  return (
    <aside aria-label="Primary navigation" className="sticky top-0 hidden h-dvh w-64 shrink-0 self-start border-r border-border-default bg-surface lg:flex lg:flex-col">
      {/* Logo */}
      <div className="flex h-16 items-center border-b border-border-default px-5">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-action">
            <Sparkles className="h-4 w-4 text-brand-action-ink" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-text-primary">
            nexora
          </span>
        </Link>
      </div>

      {/* Nav with custom sleek scrollbar and scroll restoration */}
      <div
        ref={navContainerRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto px-3 py-4 [scrollbar-gutter:stable] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border-default hover:[&::-webkit-scrollbar-thumb]:bg-border-strong"
      >
        <SidebarNavContent industryConfig={industryConfig} />
      </div>

      {/* Footer */}
      <div className="border-t border-border-default p-3">
        <NavItem href="/profile" label="Profile" icon={User} pathname={pathname} />
      </div>
    </aside>
  )
}
