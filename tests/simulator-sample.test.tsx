// @vitest-environment jsdom

import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import SimulatorPage from "@/app/simulator/page"
import SampleScenarioView from "@/components/simulator/SampleScenarioView"

const { createClient, getScenarios, mutation, redirect } = vi.hoisted(() => ({
  createClient: vi.fn(),
  getScenarios: vi.fn(),
  mutation: vi.fn(() => { throw new Error("Unexpected scenario write") }),
  redirect: vi.fn((path: string): never => { throw new Error("REDIRECT:" + path) }),
}))

vi.mock("@/lib/supabase/server", () => ({ createClient }))
vi.mock("next/navigation", () => ({
  redirect,
  usePathname: () => "/simulator",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))
vi.mock("@/app/simulator/actions", () => ({
  getScenarios,
  createScenario: mutation,
  updateScenario: mutation,
  deleteScenario: mutation,
  duplicateScenario: mutation,
}))

describe("unsaved sample scenario in Decision Simulator", () => {
  let root: Root | undefined
  let container: HTMLDivElement | undefined

  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
    vi.stubGlobal("fetch", vi.fn(() => { throw new Error("Unexpected network request") }))
    createClient.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: { id: "synthetic-user" } } }) } })
    getScenarios.mockResolvedValue({ success: true, data: [] })
  })

  afterEach(async () => {
    if (root) await act(async () => root?.unmount())
    root = undefined
    container?.remove()
    container = undefined
    vi.unstubAllGlobals()
  })

  it("renders the signed-in sample branch without reading or writing saved scenarios", async () => {
    const html = renderToStaticMarkup(await SimulatorPage({ searchParams: Promise.resolve({ sample: "1" }) }))
    expect(html).toContain("Sample scenario")
    expect(html).toContain("This does not use your workspace data. Nothing is saved.")
    expect(html).toContain("INR 45,000.00")
    expect(html).not.toContain("Save Assumptions")
    expect(getScenarios).not.toHaveBeenCalled()
    expect(mutation).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it("keeps the sample behind sign-in and redirects before loading scenarios", async () => {
    createClient.mockResolvedValue({ auth: { getUser: async () => ({ data: { user: null } }) } })
    await expect(SimulatorPage({ searchParams: Promise.resolve({ sample: "1" }) })).rejects.toThrow("REDIRECT:/login")
    expect(getScenarios).not.toHaveBeenCalled()
    expect(mutation).not.toHaveBeenCalled()
  })

  it("shows a no-save alternative without removing the normal workspace workflow", async () => {
    const html = renderToStaticMarkup(await SimulatorPage())
    expect(getScenarios).toHaveBeenCalledOnce()
    expect(html).toContain("Create First Scenario")
    expect(html).toContain('href="/simulator?sample=1"')
    expect(html).toContain("Try a sample scenario without saving")
    expect(mutation).not.toHaveBeenCalled()
  })

  it("recalculates the illustrative numbers and resets without network or storage", async () => {
    container = document.createElement("div")
    document.body.append(container)
    root = createRoot(container)
    const writeStorage = vi.spyOn(Storage.prototype, "setItem")
    try {
      await act(async () => root?.render(<SampleScenarioView />))
      const click = async (label: string) => {
        const button = container?.querySelector<HTMLButtonElement>('button[aria-label="' + label + '"]')
        expect(button).toBeTruthy()
        await act(async () => button?.click())
      }
      expect(container.textContent).toContain("INR 45,000.00")
      await click("Increase Price Adjustment by 5%")
      await click("Increase Volume Adjustment by 5%")
      await click("Increase Volume Adjustment by 5%")
      expect(container.textContent).toContain("INR 68,200.00")
      await click("Reset all assumption controls to 0%")
      expect(container.textContent).toContain("INR 45,000.00")
      expect(container.textContent).not.toContain("INR 68,200.00")
      expect(fetch).not.toHaveBeenCalled()
      expect(writeStorage).not.toHaveBeenCalled()
      expect(mutation).not.toHaveBeenCalled()
    } finally {
      writeStorage.mockRestore()
    }
  })
})
