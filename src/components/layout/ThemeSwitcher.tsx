"use client"

import { useEffect, useSyncExternalStore } from "react"
import { Monitor, Moon, Sun } from "lucide-react"

type ThemePreference = "system" | "light" | "dark"

const themeOrder: ThemePreference[] = ["system", "light", "dark"]
const themeIcons = { system: Monitor, light: Sun, dark: Moon }
const themePreferenceEvent = "nexora-theme-preference-change"

function subscribeToPreference(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(themePreferenceEvent, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(themePreferenceEvent, onChange)
  }
}

function getPreferenceSnapshot(): ThemePreference {
  try {
    const stored = localStorage.getItem("nexora-theme")
    return stored === "light" || stored === "dark" ? stored : "system"
  } catch {
    return "system"
  }
}

function applyTheme(preference: ThemePreference) {
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ?? false
  const resolved = preference === "system" ? (prefersDark ? "dark" : "light") : preference

  document.documentElement.dataset.theme = resolved
  document.documentElement.style.colorScheme = resolved
}

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem("nexora-theme")
    return stored === "light" || stored === "dark" ? stored : "system"
  } catch {
    return "system"
  }
}

export default function ThemeSwitcher({ className = "" }: { className?: string }) {
  const preference = useSyncExternalStore<ThemePreference>(
    subscribeToPreference,
    getPreferenceSnapshot,
    () => "system"
  )

  useEffect(() => {
    const storedPreference = readPreference()
    applyTheme(storedPreference)

    const media = window.matchMedia?.("(prefers-color-scheme: dark)")
    if (!media) return
    const handleSystemChange = () => {
      if (readPreference() === "system") applyTheme("system")
    }
    media.addEventListener("change", handleSystemChange)
    return () => media.removeEventListener("change", handleSystemChange)
  }, [])

  const nextPreference = themeOrder[(themeOrder.indexOf(preference) + 1) % themeOrder.length]
  const Icon = themeIcons[preference]

  function cycleTheme() {
    const next = nextPreference
    applyTheme(next)
    try {
      localStorage.setItem("nexora-theme", next)
    } catch {
      // The selected theme still applies for this page even when storage is unavailable.
    }
    window.dispatchEvent(new Event(themePreferenceEvent))
  }

  return (
    <button
      type="button"
      onClick={cycleTheme}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border-default bg-surface text-text-secondary transition-colors hover:bg-surface-subtle hover:text-text-primary ${className}`}
      aria-label={`Theme preference is ${preference}. Switch to ${nextPreference} theme.`}
      title={`Theme: ${preference}`}
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
      <span className="sr-only">Switch to {nextPreference} theme</span>
    </button>
  )
}
