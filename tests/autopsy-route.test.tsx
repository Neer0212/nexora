// @vitest-environment jsdom

import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import AutopsyPage from "@/app/autopsy/page"
import AutopsyError from "@/app/autopsy/error"
import { AUTOPSY_OPERATIONAL_SOURCES } from "@/lib/autopsy-data"

const { getWorkspaceData, redirect, view } = vi.hoisted(() => ({
  getWorkspaceData: vi.fn(),
  redirect: vi.fn((path: string): never => { throw new Error(`REDIRECT:${path}`) }),
  view: vi.fn(() => <div>Autopsy diagnosis rendered</div>),
}))

vi.mock("@/lib/workspace-data", () => ({ getWorkspaceData }))
vi.mock("next/navigation", () => ({ redirect }))
vi.mock("@/components/investigate/AutopsyView", () => ({ default: view }))

describe("Business Autopsy route reliability", () => {
  let root: Root | undefined
  let container: HTMLDivElement | undefined

  beforeEach(() => {
    vi.clearAllMocks()
    getWorkspaceData.mockRejectedValue(new Error("provider SQL detail"))
  })

  afterEach(async () => {
    if (root) await act(async () => root?.unmount())
    root = undefined
    container?.remove()
    container = undefined
  })

  it("requests strict source-shape validation and never renders a diagnosis after a read failure", async () => {
    await expect(AutopsyPage()).rejects.toThrow("AUTOPSY_DATA_UNAVAILABLE")
    expect(getWorkspaceData).toHaveBeenCalledWith({
      validateSources: true,
      operationalSources: AUTOPSY_OPERATIONAL_SOURCES,
    })
    expect(view).not.toHaveBeenCalled()
  })

  it("keeps the authentication and missing-membership redirects", async () => {
    getWorkspaceData.mockRejectedValueOnce(new Error("AUTH_REQUIRED"))
    await expect(AutopsyPage()).rejects.toThrow("REDIRECT:/login")
    getWorkspaceData.mockRejectedValueOnce(new Error("BUSINESS_REQUIRED"))
    await expect(AutopsyPage()).rejects.toThrow("REDIRECT:/onboarding")
    expect(view).not.toHaveBeenCalled()
  })

  it("shows a safe error and invokes Next's retry callback", async () => {
    const retry = vi.fn()
    const error = new Error("provider SQL detail")
    const html = renderToStaticMarkup(<AutopsyError error={error} retry={retry} />)
    expect(html).toContain("Business intelligence could not be loaded reliably")
    expect(html).toContain("Try Again")
    expect(html).not.toContain("provider SQL detail")

    container = document.createElement("div")
    document.body.append(container)
    root = createRoot(container)
    await act(async () => root?.render(<AutopsyError error={error} retry={retry} />))
    const button = container.querySelector<HTMLButtonElement>("button")
    expect(button?.textContent).toContain("Try Again")
    await act(async () => button?.click())
    expect(retry).toHaveBeenCalledOnce()
  })
})
