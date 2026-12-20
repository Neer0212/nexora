"use client"

import React, { useState, useRef, useEffect, useCallback, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { useRouter, usePathname } from "next/navigation"
import Link from "next/link"
import { Bell, Menu, User, LogOut, Building2, X, Sparkles } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import type { IndustryConfig } from "@/lib/industries"
import { getIndustryConfig } from "@/lib/industries"
import { SidebarNavContent, NavItem } from "./Sidebar"
import ThemeSwitcher from "./ThemeSwitcher"
import CommandSearch from "./CommandSearch"

const emptySubscribe = () => () => {}
function useIsHydrated() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
}

export interface TopbarProps {
  industryConfig?: IndustryConfig
}

export default function Topbar({ industryConfig }: TopbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const isHydrated = useIsHydrated()

  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const previousFocusedElementRef = useRef<HTMLElement | null>(null)
  const rafIdRef = useRef<number | null>(null)

  const router = useRouter()
  const pathname = usePathname()
  const resolvedIndustry = industryConfig ?? getIndustryConfig(null)

  // Safely schedule and cancel requestAnimationFrame calls
  const safeRaf = useCallback((callback: () => void) => {
    if (typeof window === "undefined") return
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current)
    }
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null
      callback()
    })
  }, [])

  // Cancel any pending animation frames on unmount
  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current)
        rafIdRef.current = null
      }
    }
  }, [])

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

  // Determine if viewport is currently at or above desktop breakpoint (1024px)
  const isDesktopViewport = () => {
    if (typeof window === "undefined") return false
    return window.matchMedia("(min-width: 1024px)").matches
  }

  // Close mobile nav and restore focus appropriately
  const handleCloseMobileNav = useCallback(
    (reason: "resize" | "user" = "user") => {
      setMobileNavOpen(false)

      safeRaf(() => {
        // If closed because of desktop resize, the hamburger trigger is hidden (lg:hidden).
        // Transfer focus to main content so keyboard navigation continues sensibly on desktop.
        if (reason === "resize" || isDesktopViewport()) {
          const mainContent = document.getElementById("main-content")
          if (mainContent) {
            mainContent.focus()
            return
          }
        }

        // On mobile, return focus to the trigger button if it is visible
        const trigger = triggerRef.current
        if (trigger && typeof trigger.focus === "function" && trigger.offsetParent !== null) {
          trigger.focus()
        } else if (
          previousFocusedElementRef.current &&
          previousFocusedElementRef.current.offsetParent !== null
        ) {
          previousFocusedElementRef.current.focus()
        } else {
          const mainContent = document.getElementById("main-content")
          mainContent?.focus()
        }
      })
    },
    [safeRaf]
  )

  // Combined effect: body scroll locking, background inertness, and focus entry
  useEffect(() => {
    if (!mobileNavOpen) return

    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    // Make background application content inert while drawer is open
    const appLayout = document.getElementById("nexora-app-layout")
    if (appLayout) {
      appLayout.setAttribute("inert", "")
    }

    // Move focus into drawer
    safeRaf(() => {
      closeButtonRef.current?.focus()
    })

    return () => {
      document.body.style.overflow = originalOverflow
      if (appLayout) {
        appLayout.removeAttribute("inert")
      }
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current)
        rafIdRef.current = null
      }
    }
  }, [mobileNavOpen, safeRaf])

  // Keyboard navigation: Escape dismissal & Tab focus containment (Focus Trap)
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (mobileNavOpen) {
          event.preventDefault()
          event.stopPropagation()
          handleCloseMobileNav("user")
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
          if (
            document.activeElement === firstElement ||
            !drawerRef.current.contains(document.activeElement)
          ) {
            event.preventDefault()
            lastElement.focus()
          }
        } else {
          if (
            document.activeElement === lastElement ||
            !drawerRef.current.contains(document.activeElement)
          ) {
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

  // Responsive edge case: close drawer and restore desktop focus when crossing into >= 1024px
  useEffect(() => {
    if (typeof window === "undefined") return

    const mediaQuery = window.matchMedia("(min-width: 1024px)")

    const handleBreakpointChange = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches && mobileNavOpen) {
        handleCloseMobileNav("resize")
      }
    }

    try {
      mediaQuery.addEventListener("change", handleBreakpointChange)
      return () => mediaQuery.removeEventListener("change", handleBreakpointChange)
    } catch {
      mediaQuery.addListener(handleBreakpointChange)
      return () => mediaQuery.removeListener(handleBreakpointChange)
    }
  }, [mobileNavOpen, handleCloseMobileNav])

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/login")
    router.refresh()
  }

  const drawerContent = (
    <div className="lg:hidden" aria-live="polite">
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 z-40 bg-surface-inverse/40 backdrop-blur-xs transition-opacity"
        onClick={() => handleCloseMobileNav("user")}
        aria-hidden="true"
      />

      {/* Modal drawer panel */}
      <div
        ref={drawerRef}
        id="mobile-navigation-drawer"
        className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-border-default bg-surface shadow-lg focus:outline-none"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation Menu"
        tabIndex={-1}
      >
        {/* Drawer header */}
        <div className="flex h-16 items-center justify-between border-b border-border-default px-5">
          <Link
            href="/dashboard"
            onClick={() => handleCloseMobileNav("user")}
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded-lg p-1"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-inverse shadow-xs">
              <Sparkles className="h-4 w-4 text-brand-ivory" />
            </div>
            <span className="text-[15px] font-semibold tracking-tight text-text-primary">
              nexora
            </span>
          </Link>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => handleCloseMobileNav("user")}
            className="rounded-lg p-1.5 text-text-secondary hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable nav items */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 [scrollbar-gutter:stable] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-surface-subtle hover:[&::-webkit-scrollbar-thumb]:bg-surface-subtle/50">
          <SidebarNavContent
            industryConfig={resolvedIndustry}
            onNavigate={() => handleCloseMobileNav("user")}
          />
        </div>

        {/* Drawer footer */}
        <div className="border-t border-border-default p-3">
          <NavItem
            href="/profile"
            label="Profile"
            icon={User}
            pathname={pathname}
            onNavigate={() => handleCloseMobileNav("user")}
          />
        </div>
      </div>
    </div>
  )

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border-default bg-surface/95 px-3 backdrop-blur-sm sm:px-6">
        <button
          ref={triggerRef}
          type="button"
          onClick={handleOpenMobileNav}
          className="rounded-lg p-2 text-text-secondary hover:bg-surface-subtle hover:text-text-primary transition-colors lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          aria-label="Open navigation"
          aria-expanded={mobileNavOpen}
          aria-controls="mobile-navigation-drawer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden min-w-0 flex-1 lg:block" />

        <div className="flex items-center gap-2">
          <CommandSearch />
          <Link
            href="/alerts"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-transparent text-text-secondary transition-colors hover:border-border-default hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            aria-label="Open alerts"
          >
            <Bell aria-hidden="true" className="h-[18px] w-[18px]" />
          </Link>
          <ThemeSwitcher />

          {/* Profile menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-brand-action text-xs font-semibold text-brand-action-ink transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              aria-label="Profile menu"
              aria-expanded={menuOpen}
            >
              N
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-border-default bg-surface py-1.5 shadow-[var(--elevation-2)]">
                <Link
                  href="/profile"
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-text-primary transition-colors hover:bg-surface-subtle/70 focus-visible:outline-none focus-visible:bg-surface-subtle"
                  onClick={() => setMenuOpen(false)}
                >
                  <User className="h-4 w-4 text-text-secondary" />
                  Profile
                </Link>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-text-primary transition-colors hover:bg-surface-subtle/70 focus-visible:outline-none focus-visible:bg-surface-subtle"
                  onClick={() => setMenuOpen(false)}
                >
                  <Building2 className="h-4 w-4 text-text-secondary" />
                  Workspace
                </Link>
                <div className="my-1 border-t border-border-default" />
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

      {/* Render mobile navigation drawer outside background application content via Portal */}
      {mobileNavOpen && (isHydrated && typeof document !== "undefined"
        ? createPortal(drawerContent, document.body)
        : drawerContent)}
    </>
  )
}
