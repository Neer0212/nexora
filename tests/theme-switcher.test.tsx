// @vitest-environment jsdom
import React, { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import ThemeSwitcher from "@/components/layout/ThemeSwitcher"

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe("ThemeSwitcher", () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    localStorage.clear()
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    })
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    document.documentElement.removeAttribute("data-theme")
    document.documentElement.style.removeProperty("color-scheme")
    localStorage.clear()
  })

  it("cycles system, light, and dark preferences and persists the choice", async () => {
    await act(async () => root.render(<ThemeSwitcher />))
    expect(document.documentElement.dataset.theme).toBe("dark")

    const systemButton = container.querySelector("button")!
    await act(async () => systemButton.click())
    expect(document.documentElement.dataset.theme).toBe("light")
    expect(localStorage.getItem("nexora-theme")).toBe("light")

    const lightButton = container.querySelector("button")!
    await act(async () => lightButton.click())
    expect(document.documentElement.dataset.theme).toBe("dark")
    expect(localStorage.getItem("nexora-theme")).toBe("dark")

    const darkButton = container.querySelector("button")!
    await act(async () => darkButton.click())
    expect(document.documentElement.dataset.theme).toBe("dark")
    expect(localStorage.getItem("nexora-theme")).toBe("system")
  })
})
