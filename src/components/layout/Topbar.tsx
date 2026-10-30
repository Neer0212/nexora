"use client"

import React, { useState, useRef, useEffect, useCallback } from "react"
import { useRouter, usePathname } from "next/navigation"
import Link from "next/link"
import { Bell, Menu, User, LogOut, Building2, X, Sparkles } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import type { IndustryConfig } from "@/lib/industries"
import { getIndustryConfig } from "@/lib/industries"
import { SidebarNavContent, NavItem } from "./Sidebar"

export interface TopbarProps {
  industryConfig?: IndustryConfig
}

export default function Topbar({ industryConfig }: TopbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const previousFocusedElementRef = useRef<HTMLElement | null>(null)

  const router = useRouter()
  const pathname = usePathname()
  const resolvedIndustry = industryConfig ?? getIndustryConfig(null)

  // Close profile menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside)
      return () => document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [menuOpen])

  // Open mobile nav and store trigger focus
  const handleOpenMobileNav = () => {
    if (typeof document !== "undefined") {
      previousFocusedElementRef.current = document.activeElement as HTMLElement | null
    }
    setMobileNavOpen(true)
  }

  // Close mobile nav and restore trigger focus
  const handleCloseMobileNav = useCallback(() => {
    setMobileNavOpen(false)
    // Return focus to the trigger button that opened the drawer
    const trigger = triggerRef.current
    if (trigger && typeof trigger.focus === "function") {
      // Use requestAnimationFrame or timeout to ensure focus returns after unmount
      requestAnimationFrame(() => {
        trigger.focus()
      })
    } else if (previousFocusedElementRef.current) {
      requestAnimationFrame(() => {
        previousFocusedElementRef.current?.focus()
      })
    }
  }, [])

  // Focus management: move focus into the drawer when opened
  useEffect(() => {
    if (mobileNavOpen) {
      // Focus close button on open for immediate keyboard dismissal access
      requestAnimationFrame(() => {
        closeButtonRef.current?.focus()
      })
    }
  }, [mobileNavOpen])

  // Keyboard navigation: Escape dismissal & Tab focus containment (Focus Trap)
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (mobileNavOpen) {
          event.preventDefault()
          event.stopPropagation()
          handleCloseMobileNav()
        } else if (menuOpen) {
          setMenuOpen(false)
        }
        return
      }

      // Trap Tab navigation inside drawer when open
      if (mobileNavOpen && event.key === "Tab" && drawerRef.current) {
        const focusableSelector =
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        const focusableElements = drawerRef.current.querySelectorAll<HTMLElement>(focusableSelector)

        if (focusableElements.length === 0) {
          event.preventDefault()
          return
        }

        const firstElement = focusableElements[0]
        const lastElement = focusableElements[focusableElements.length - 1]

        if (event.shiftKey) {
          if (document.activeElement === firstElement || !drawerRef.current.contains(document.activeElement)) {
            event.preventDefault()
            lastElement.focus()
          }
        } else {
          if (document.activeElement === lastElement || !drawerRef.current.contains(document.activeElement)) {
            event.preventDefault()
            firstElement.focus()
          }
        }
      }
    }

    if (mobileNavOpen || menuOpen) {
      window.addEventListener("keydown", handleKeyDown)
      return () => window.removeEventListener("keydown", handleKeyDown)
    }
  }, [mobileNavOpen, menuOpen, handleCloseMobileNav])

  // Prevent background scroll when mobile navigation is open
  useEffect(() => {
    if (mobileNavOpen) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }
    return () => {
      document.body.style.overflow = ""
    }
  }, [mobileNavOpen])

  // Responsive edge case: close drawer when viewport crosses into desktop (>= 1024px)
  useEffect(() => {
    if (typeof window === "undefined") return

    const mediaQuery = window.matchMedia("(min-width: 1024px)")

    const handleBreakpointChange = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) {
        setMobileNavOpen(false)
      }
    }

    try {
      mediaQuery.addEventListener("change", handleBreakpointChange)
      return () => mediaQuery.removeEventListener("change", handleBreakpointChange)
    } catch {
      // Fallback for older WebKit / Safari
      mediaQuery.addListener(handleBreakpointChange)
      return () => mediaQuery.removeListener(handleBreakpointChange)
    }
  }, [])

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/login")
    router.refresh()
  }

  return (
    <>
      <header className="flex h-16 items-center justify-between border-b border-bone bg-surface px-4 sm:px-6">
        <button
          ref={triggerRef}
          type="button"
          onClick={handleOpenMobileNav}
          className="rounded-lg p-2 text-taupe hover:bg-parchment hover:text-shadow transition-colors lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shadow"
          aria-label="Open navigation"
          aria-expanded={mobileNavOpen}
          aria-controls="mobile-navigation-drawer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden lg:block" />

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded-lg p-2 text-taupe transition-colors hover:bg-parchment hover:text-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shadow"
            aria-label="Notifications"
          >
            <Bell className="h-[18px] w-[18px]" />
          </button>

          {/* Profile menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-shadow text-xs font-medium text-parchment transition-opacity hover:opacity-90 shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shadow"
              aria-label="Profile menu"
              aria-expanded={menuOpen}
            >
              N
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-bone bg-surface py-1.5 shadow-sm">
                <Link
                  href="/profile"
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-shadow transition-colors hover:bg-parchment/70 focus-visible:outline-none focus-visible:bg-parchment"
                  onClick={() => setMenuOpen(false)}
                >
                  <User className="h-4 w-4 text-taupe" />
                  Profile
                </Link>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-shadow transition-colors hover:bg-parchment/70 focus-visible:outline-none focus-visible:bg-parchment"
                  onClick={() => setMenuOpen(false)}
                >
                  <Building2 className="h-4 w-4 text-taupe" />
                  Workspace
                </Link>
                <div className="my-1 border-t border-bone" />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-status-danger-text transition-colors hover:bg-status-danger-bg focus-visible:outline-none focus-visible:bg-status-danger-bg"
                >
                  <LogOut className="h-4 w-4" />
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile navigation slide-out modal drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden" aria-live="polite">
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 z-40 bg-shadow/40 backdrop-blur-xs transition-opacity"
            onClick={handleCloseMobileNav}
            aria-hidden="true"
          />

          {/* Modal drawer panel */}
          <div
            ref={drawerRef}
            id="mobile-navigation-drawer"
            className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-bone bg-surface shadow-lg focus:outline-none"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation Menu"
            tabIndex={-1}
          >
            {/* Drawer header */}
            <div className="flex h-16 items-center justify-between border-b border-bone px-5">
              <Link
                href="/dashboard"
                onClick={handleCloseMobileNav}
                className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shadow rounded-lg p-1"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-shadow shadow-xs">
                  <Sparkles className="h-4 w-4 text-parchment" />
                </div>
                <span className="text-[15px] font-semibold tracking-tight text-shadow">
                  nexora
                </span>
              </Link>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={handleCloseMobileNav}
                className="rounded-lg p-1.5 text-taupe hover:bg-parchment hover:text-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-shadow"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable nav items */}
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 [scrollbar-gutter:stable] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-bone hover:[&::-webkit-scrollbar-thumb]:bg-taupe/50">
              <SidebarNavContent
                industryConfig={resolvedIndustry}
                onNavigate={handleCloseMobileNav}
              />
            </div>

            {/* Drawer footer */}
            <div className="border-t border-bone p-3">
              <NavItem
                href="/profile"
                label="Profile"
                icon={User}
                pathname={pathname}
                onNavigate={handleCloseMobileNav}
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
