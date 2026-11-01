"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Menu, X } from "lucide-react"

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
            ? "border-[#E0DDCF] bg-[#FFFFFF]/95 shadow-sm backdrop-blur-md"
            : "border-[#E0DDCF]/80 bg-[#FFFFFF]/85 backdrop-blur-md"
        }`}
      >
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 transition-transform hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] focus-visible:ring-offset-2 rounded-lg"
          aria-label="Nexora home"
        >
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-[#2D232E]/5 p-1 border border-[#E0DDCF]/60">
            <Image
              src="/nexora.logo.png"
              alt="Nexora mark"
              width={28}
              height={28}
              priority
              className="h-6 w-6 object-contain"
            />
          </div>
          <span className="text-base font-semibold tracking-tight text-[#2D232E]">
            nexora
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <div className="hidden items-center gap-7 md:flex">
          <a
            href="#problem"
            className="text-sm font-medium text-[#534B52] transition-colors hover:text-[#2D232E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] rounded px-1"
          >
            Capabilities
          </a>

          <a
            href="#how-it-works"
            className="text-sm font-medium text-[#534B52] transition-colors hover:text-[#2D232E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] rounded px-1"
          >
            How it works
          </a>

          <a
            href="#modules"
            className="text-sm font-medium text-[#534B52] transition-colors hover:text-[#2D232E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] rounded px-1"
          >
            Product
          </a>

          <a
            href="#product-story"
            className="text-sm font-medium text-[#534B52] transition-colors hover:text-[#2D232E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] rounded px-1"
          >
            Walkthrough
          </a>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="hidden text-sm font-medium text-[#534B52] transition-colors hover:text-[#2D232E] sm:inline-block px-3 py-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E]"
          >
            Sign in
          </Link>

          <Link
            href="/signup"
            className="group flex items-center gap-1.5 rounded-xl bg-[#2D232E] px-4 py-2 text-sm font-medium text-[#F1F0EA] shadow-sm transition-all hover:bg-[#474448] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E] focus-visible:ring-offset-2"
          >
            <span>Get started</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>

          {/* Mobile menu trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E0DDCF] text-[#474448] hover:bg-[#F1F0EA] md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D232E]"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile menu panel */}
      {mobileMenuOpen && (
        <div
          className="mx-auto mt-2 max-w-7xl rounded-2xl border border-[#E0DDCF] bg-[#FFFFFF] p-5 shadow-lg md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-3">
            <a
              href="#problem"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#2D232E] hover:bg-[#F1F0EA] transition-colors"
            >
              Capabilities
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#2D232E] hover:bg-[#F1F0EA] transition-colors"
            >
              How it works
            </a>
            <a
              href="#modules"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#2D232E] hover:bg-[#F1F0EA] transition-colors"
            >
              Product
            </a>
            <a
              href="#product-story"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#2D232E] hover:bg-[#F1F0EA] transition-colors"
            >
              Walkthrough
            </a>
            <div className="my-2 border-t border-[#E0DDCF]" />
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#534B52] hover:bg-[#F1F0EA]"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#2D232E] px-4 py-2.5 text-sm font-medium text-[#F1F0EA] hover:bg-[#474448]"
            >
              <span>Get started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
