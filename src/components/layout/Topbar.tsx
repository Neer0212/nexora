"use client"

import React, { useState, useRef, useEffect } from "react"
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

  // Close mobile nav on escape key
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileNavOpen(false)
        setMenuOpen(false)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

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
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="rounded-lg p-2 text-taupe hover:bg-parchment hover:text-shadow transition-colors lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden lg:block" />

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded-lg p-2 text-taupe transition-colors hover:bg-parchment hover:text-shadow"
            aria-label="Notifications"
          >
            <Bell className="h-[18px] w-[18px]" />
          </button>

          {/* Profile menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-shadow text-xs font-medium text-parchment transition-opacity hover:opacity-90 shadow-2xs"
              aria-label="Profile menu"
              aria-expanded={menuOpen}
            >
              N
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-bone bg-surface py-1.5 shadow-sm">
                <Link
                  href="/profile"
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-shadow transition-colors hover:bg-parchment/70"
                  onClick={() => setMenuOpen(false)}
                >
                  <User className="h-4 w-4 text-taupe" />
                  Profile
                </Link>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-shadow transition-colors hover:bg-parchment/70"
                  onClick={() => setMenuOpen(false)}
                >
                  <Building2 className="h-4 w-4 text-taupe" />
                  Workspace
                </Link>
                <div className="my-1 border-t border-bone" />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-status-danger-text transition-colors hover:bg-status-danger-bg"
                >
                  <LogOut className="h-4 w-4" />
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile navigation slide-out drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40 bg-shadow/40 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer panel */}
          <div
            className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-bone bg-surface shadow-lg"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
          >
            {/* Drawer header */}
            <div className="flex h-16 items-center justify-between border-b border-bone px-5">
              <Link
                href="/dashboard"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-2.5"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-shadow shadow-xs">
                  <Sparkles className="h-4 w-4 text-parchment" />
                </div>
                <span className="text-[15px] font-semibold tracking-tight text-shadow">
                  nexora
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-1.5 text-taupe hover:bg-parchment hover:text-shadow"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable nav items */}
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 [scrollbar-gutter:stable] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-bone hover:[&::-webkit-scrollbar-thumb]:bg-taupe/50">
              <SidebarNavContent
                industryConfig={resolvedIndustry}
                onNavigate={() => setMobileNavOpen(false)}
              />
            </div>

            {/* Drawer footer */}
            <div className="border-t border-bone p-3">
              <NavItem
                href="/profile"
                label="Profile"
                icon={User}
                pathname={pathname}
                onNavigate={() => setMobileNavOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
