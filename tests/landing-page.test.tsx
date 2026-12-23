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
import IntelligenceJourney from "@/components/landing/IntelligenceJourney"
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
    expect(text).toContain("Create account")

    // Mobile menu trigger toggle
    const menuBtn = container?.querySelector("button[aria-label='Open menu']") as HTMLButtonElement
    expect(menuBtn).not.toBeNull()
    await act(async () => {
      menuBtn.click()
    })
    const closeBtn = container?.querySelector("button[aria-label='Close menu']") as HTMLButtonElement
    expect(closeBtn).not.toBeNull()
  })

  it("renders Hero with the product purpose, authentic preview, and account CTA", async () => {
    await act(async () => {
      root!.render(<Hero />)
    })

    const text = container?.textContent || ""

    const h1 = container?.querySelector("h1")
    expect(h1).not.toBeNull()
    expect(h1?.textContent).toContain("See the business behind the numbers.")

    // Preferred supporting copy
    expect(text).toContain("Nexora brings business information into context")

    // Preferred CTAs
    expect(text).toContain("Create your account")
    expect(text).toContain("See how Nexora works")

    expect(text).toContain("Business Brain")
    expect(text).toContain("Illustrative product demo")
    expect(text).not.toContain("₹")
    expect(text).not.toContain("Stockout detected")

    // Prohibited slogans must NOT appear
    expect(text).not.toContain("Autonomous Intelligence for Modern Commerce")
    expect(text).not.toContain("AI-powered business transformation")
    expect(text).not.toContain("The future of intelligent commerce")
    expect(text).not.toContain("Revolutionizing business intelligence")
    expect(text).not.toContain("Unlock the power of AI")
  })

  it("connects the sample decision to scenario inputs and keeps demonstration execution held", async () => {
    await act(async () => { root!.render(<IntelligenceJourney />) })
    const chapter = container!.querySelector("#evaluate")!
    const slider = chapter.querySelector("input")!
    expect(chapter.textContent).toContain("14 days")
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider, "120")
      slider.dispatchEvent(new Event("input", { bubbles: true }))
      slider.dispatchEvent(new Event("change", { bubbles: true }))
    })
    expect(chapter.textContent).toContain("18 days")
    expect(chapter.textContent).toContain("$2,160")
    const action = container!.querySelector("#act")!
    expect(action.textContent).toContain("Review a reorder of 120 units")
    const review = action.querySelector("button")!
    await act(async () => { review.click() })
    expect(action.textContent).toContain("Review acknowledged in demo")
    expect(action.textContent).toContain("Execution held")
  })

  it("renders ProblemSection explaining the operational silo problem", async () => {
    await act(async () => {
      root!.render(<ProblemSection />)
    })

    const text = container?.textContent || ""
    expect(text).toContain("Your business has more than one story.")
    expect(text).toContain("Orders")
    expect(text).toContain("Inventory")
    expect(text).toContain("Suppliers")
    expect(text).toContain("Finance")
    expect(text).toContain("Understand")
    expect(text).toContain("Investigate")
    expect(text).toContain("Evaluate")
    expect(text).toContain("Act")
    expect(text).not.toContain("causal graph")
  })

  it("renders WorkflowSection with Connect, Understand, Decide, and Act", async () => {
    await act(async () => {
      root!.render(<WorkflowSection />)
    })

    const text = container?.textContent || ""
    expect(text).toContain("Understand")
    expect(text).toContain("Investigate")
    expect(text).toContain("Evaluate")
    expect(text).toContain("Act")

    const buttons = Array.from(container?.querySelectorAll("button") || [])
    const investigateBtn = buttons.find((b) => b.textContent?.includes("Investigate"))
    expect(investigateBtn).toBeDefined()
    await act(async () => {
      investigateBtn?.click()
    })
    expect(container?.textContent).toContain("Examine changes over time")
    expect(container?.textContent).not.toContain("1,842")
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
    expect(container?.textContent).toContain("Decision Simulator")
    expect(container?.textContent).toContain("assumptions")
    expect(container?.textContent).toContain("no sample business figures")
  })

  it("renders InteractiveStorySection with a truthful multi-step product walkthrough", async () => {
    await act(async () => {
      root!.render(<InteractiveStorySection />)
    })

    const text = container?.textContent || ""
    expect(text).toContain("A clearer path from question to review.")
    expect(text).toContain("This is a product walkthrough, not a live business report.")
    expect(text).toContain("What information is available to this business?")
    expect(text).not.toContain("₹")

    // Next step navigation
    const buttons = Array.from(container?.querySelectorAll("button") || [])
    const nextBtn = buttons.find((b) => b.getAttribute("aria-label") === "Next walkthrough stage")
    expect(nextBtn).toBeDefined()
    await act(async () => {
      nextBtn?.click()
    })

    expect(container?.textContent).toContain("What changed, and what evidence is related?")
  })

  it("renders FinalCTA with clear, confident messaging", async () => {
    await act(async () => {
      root!.render(<FinalCTA />)
    })

    const text = container?.textContent || ""
    expect(text).toContain("Make better decisions with a clearer view of your business.")
    expect(text).toContain("Create your account")
    expect(text).toContain("See how it works")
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
