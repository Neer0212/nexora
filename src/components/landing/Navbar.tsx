"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Menu, X } from "lucide-react"
import ThemeSwitcher from "@/components/layout/ThemeSwitcher"

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20)
    }
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  // Close mobile menu on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false)
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-3 sm:px-6">
      <nav
        aria-label="Main Navigation"
        className={`mx-auto flex h-16 max-w-7xl items-center justify-between rounded-2xl border px-4 transition-all duration-200 sm:px-6 ${
          scrolled
            ? "border-border-default bg-surface/95 shadow-sm backdrop-blur-md"
            : "border-border-default/80 bg-surface/85 backdrop-blur-md"
        }`}
      >
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 transition-transform hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 rounded-lg"
          aria-label="Nexora home"
        >
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-surface-inverse/5 p-1 border border-border-default/60">
            <Image
              src="/nexora.logo.png"
              alt="Nexora mark"
              width={28}
              height={28}
              priority
              className="h-6 w-6 object-contain"
            />
          </div>
          <span className="text-base font-semibold tracking-tight text-text-primary">
            nexora
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <div className="hidden items-center gap-7 whitespace-nowrap lg:flex">
          <a
            href="#understand"
            className="text-sm font-medium text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded px-1"
          >
            Capabilities
          </a>

          <a
            href="#how-it-works"
            className="text-sm font-medium text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded px-1"
          >
            How it works
          </a>

          <a
            href="#modules"
            className="text-sm font-medium text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded px-1"
          >
            Product
          </a>

          <a
            href="#product-story"
            className="text-sm font-medium text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded px-1"
          >
            Walkthrough
          </a>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden lg:block">
            <ThemeSwitcher />
          </div>
          <Link
            href="/login"
            className="hidden text-sm font-medium text-text-secondary transition-colors hover:text-text-primary sm:inline-block px-3 py-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            Sign in
          </Link>

          <Link
            href="/signup"
            className="group flex min-h-10 items-center gap-1.5 rounded-lg bg-brand-action px-4 py-2 text-sm font-semibold text-brand-action-ink transition-colors hover:bg-brand-action-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2"
          >
            <span>Create account</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>

          {/* Mobile menu trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-default text-text-secondary hover:bg-surface-subtle lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="public-mobile-navigation"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile menu panel */}
      {mobileMenuOpen && (
        <nav
          id="public-mobile-navigation"
          className="mx-auto mt-2 max-w-7xl rounded-2xl border border-border-default bg-surface p-5 shadow-lg lg:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-3">
            <a
              href="#understand"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-text-primary hover:bg-surface-subtle transition-colors"
            >
              Capabilities
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-text-primary hover:bg-surface-subtle transition-colors"
            >
              How it works
            </a>
            <a
              href="#modules"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-text-primary hover:bg-surface-subtle transition-colors"
            >
              Product
            </a>
            <a
              href="#product-story"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-text-primary hover:bg-surface-subtle transition-colors"
            >
              Walkthrough
            </a>
            <div className="my-2 border-t border-border-default" />
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-text-secondary hover:bg-surface-subtle"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              onClick={() => setMobileMenuOpen(false)}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-brand-action px-4 py-2.5 text-sm font-semibold text-brand-action-ink hover:bg-brand-action-hover"
            >
              <span>Create account</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <div className="flex items-center justify-between border-t border-border-default pt-3">
              <span className="text-xs font-medium text-text-secondary">Appearance</span>
              <ThemeSwitcher />
            </div>
          </div>
        </nav>
      )}
    </header>
  )
}
