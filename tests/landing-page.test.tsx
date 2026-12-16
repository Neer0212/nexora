// @vitest-environment jsdom
import React, { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// Mock IntersectionObserver for jsdom
class MockIntersectionObserver {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}
Object.defineProperty(globalThis, "IntersectionObserver", {
  writable: true,
  configurable: true,
  value: MockIntersectionObserver,
})

import Navbar from "@/components/landing/Navbar"
import Hero from "@/components/landing/Hero"
import ProblemSection from "@/components/landing/ProblemSection"
import WorkflowSection from "@/components/landing/WorkflowSection"
import ModulesSection from "@/components/landing/ModulesSection"
import InteractiveStorySection from "@/components/landing/InteractiveStorySection"
import FinalCTA from "@/components/landing/FinalCTA"
import Footer from "@/components/landing/Footer"

describe("Landing Page — Visual Redesign & Product Communication", () => {
  let container: HTMLDivElement | null = null
  let root: Root | null = null

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount()
      })
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container)
    }
    container = null
    root = null
  })

  it("renders Navbar with brand, links, and accessible controls", async () => {
    await act(async () => {
      root!.render(<Navbar />)
    })

    const text = container?.textContent || ""
    expect(text).toContain("nexora")
    expect(text).toContain("Capabilities")
    expect(text).toContain("How it works")
    expect(text).toContain("Product")
    expect(text).toContain("Walkthrough")
    expect(text).toContain("Sign in")
    expect(text).toContain("Get started")

    // Mobile menu trigger toggle
    const menuBtn = container?.querySelector("button[aria-label='Open menu']") as HTMLButtonElement
    expect(menuBtn).not.toBeNull()
    await act(async () => {
      menuBtn.click()
    })
    const closeBtn = container?.querySelector("button[aria-label='Close menu']") as HTMLButtonElement
    expect(closeBtn).not.toBeNull()
  })

  it("renders Hero with preferred headline, eyebrow, supporting copy, and CTAs", async () => {
    await act(async () => {
      root!.render(<Hero />)
    })

    const text = container?.textContent || ""

    // Preferred eyebrow
    expect(text).toContain("BUSINESS INTELLIGENCE, MADE CLEAR.")

    // Preferred headline
    const h1 = container?.querySelector("h1")
    expect(h1).not.toBeNull()
    expect(h1?.textContent).toContain("Know your business.")
    expect(h1?.textContent).toContain("Understand what needs to change.")

    // Preferred supporting copy
    expect(text).toContain(
      "Nexora brings your sales, inventory, suppliers, and financial data together to explain business performance, uncover operational problems, and help you make better-informed decisions."
    )

    // Preferred CTAs
    expect(text).toContain("Explore Nexora")
    expect(text).toContain("View live demo")

    // Demonstrates actual product interfaces: Autopsy and Autopilot
    expect(text).toContain("Business Autopsy Diagnostic")
    expect(text).toContain("Autopilot Action Governance")
    expect(text).toContain("₹44,03,545")

    // Prohibited slogans must NOT appear
    expect(text).not.toContain("Autonomous Intelligence for Modern Commerce")
    expect(text).not.toContain("AI-powered business transformation")
    expect(text).not.toContain("The future of intelligent commerce")
    expect(text).not.toContain("Revolutionizing business intelligence")
    expect(text).not.toContain("Unlock the power of AI")
  })

  it("renders ProblemSection explaining the operational silo problem", async () => {
    await act(async () => {
      root!.render(<ProblemSection />)
    })

    const text = container?.textContent || ""
    expect(text).toContain("Numbers show what happened.")
    expect(text).toContain("They don't explain why.")
    expect(text).toContain("Sales & POS")
    expect(text).toContain("Warehouse & Inventory")
    expect(text).toContain("Suppliers & Lead Time")
    expect(text).toContain("Operating Expenses")
    expect(text).toContain("The Nexora Model")
    expect(text).toContain("Unified Causal Graph")
  })

  it("renders WorkflowSection with Connect, Understand, Decide, and Act", async () => {
    await act(async () => {
      root!.render(<WorkflowSection />)
    })

    const text = container?.textContent || ""
    expect(text).toContain("THE OPERATIONAL WORKFLOW")
    expect(text).toContain("Connect")
    expect(text).toContain("Understand")
    expect(text).toContain("Decide")
    expect(text).toContain("Act")

    // Clicking step switches preview
    const buttons = Array.from(container?.querySelectorAll("button") || [])
    const understandBtn = buttons.find((b) => b.textContent?.includes("Understand"))
    expect(understandBtn).toBeDefined()
    await act(async () => {
      understandBtn?.click()
    })
    expect(container?.textContent).toContain("Diagnostic Investigation Summary")
  })

  it("renders ModulesSection showcasing all 7 core modules", async () => {
    await act(async () => {
      root!.render(<ModulesSection />)
    })

    const text = container?.textContent || ""
    const expectedModules = [
      "Business Autopsy",
      "Business Brain",
      "Analytics",
      "Decision Simulator",
      "Recommendations",
      "What Changed",
      "Autopilot",
    ]

    for (const name of expectedModules) {
      expect(text).toContain(name)
    }

    // Interactive module button selection
    const buttons = Array.from(container?.querySelectorAll("button") || [])
    const simBtn = buttons.find((b) => b.textContent?.includes("Decision Simulator"))
    expect(simBtn).toBeDefined()
    await act(async () => {
      simBtn?.click()
    })
    expect(container?.textContent).toContain("Explore Decision Simulator in demo")
    expect(container?.textContent).toContain("Scenario: 4-Day Safety Stock Increase")
  })

  it("renders InteractiveStorySection with multi-step scenario walkthrough", async () => {
    await act(async () => {
      root!.render(<InteractiveStorySection />)
    })

    const text = container?.textContent || ""
    expect(text).toContain("See it in practice:")
    expect(text).toContain("How an issue gets solved.")
    expect(text).toContain("Net Sales dropped 11.2% over 30 days")

    // Next step navigation
    const buttons = Array.from(container?.querySelectorAll("button") || [])
    const nextBtn = buttons.find((b) => b.textContent?.includes("Next step"))
    expect(nextBtn).toBeDefined()
    await act(async () => {
      nextBtn?.click()
    })

    expect(container?.textContent).toContain("Volume vs. price reveals top SKU stockout")
  })

  it("renders FinalCTA with clear, confident messaging", async () => {
    await act(async () => {
      root!.render(<FinalCTA />)
    })

    const text = container?.textContent || ""
    expect(text).toContain("Make better decisions with a clearer view of your business.")
    expect(text).toContain("Explore Nexora")
    expect(text).toContain("View live demo")
  })

  it("renders Footer with platform modules, workflow, and legal links", async () => {
    await act(async () => {
      root!.render(<Footer />)
    })

    const text = container?.textContent || ""
    expect(text).toContain("Platform Modules")
    expect(text).toContain("Business Autopsy")
    expect(text).toContain("Business Brain")
    expect(text).toContain("Analytics")
    expect(text).toContain("Decision Simulator")
    expect(text).toContain("Recommendations")
    expect(text).toContain("What Changed")
    expect(text).toContain("Autopilot")
    expect(text).toContain("Privacy")
    expect(text).toContain("Terms")
    expect(text).toContain("Nexora. All rights reserved.")
  })
})
