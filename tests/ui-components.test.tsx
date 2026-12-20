/**
 * Tests for Phase 1 UI Foundational Components (Button, Badge, MetricCard)
 * Uses react-dom/server renderToStaticMarkup to avoid adding external dependencies.
 */

import React from "react"
import { describe, it, expect } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { Button } from "../src/components/ui/button"
import { Badge, inferBadgeVariant } from "../src/components/ui/badge"
import { MetricCard } from "../src/components/ui/metric-card"

describe("UI Foundational Components — Phase 1 Design Tokens & Primitives", () => {
  // ---------------------------------------------------------------------------
  // Button
  // ---------------------------------------------------------------------------
  describe("Button Component", () => {
    it("renders with the primary action and inverse label tokens", () => {
      const html = renderToStaticMarkup(<Button>Execute Action</Button>)
      expect(html).toContain("bg-brand-action")
      expect(html).toContain("text-brand-action-ink")
      expect(html).toContain("Execute Action")
      expect(html).toContain("type=\"button\"")
    })

    it("renders secondary and outline variants with semantic surface and border tokens", () => {
      const secHtml = renderToStaticMarkup(<Button variant="secondary">Cancel</Button>)
      expect(secHtml).toContain("border-border-default")
      expect(secHtml).toContain("bg-surface-subtle")

      const outHtml = renderToStaticMarkup(<Button variant="outline">Inspect</Button>)
      expect(outHtml).toContain("border-border-default")
      expect(outHtml).toContain("bg-surface")
    })

    it("renders destructive variant with warm danger palette", () => {
      const html = renderToStaticMarkup(<Button variant="destructive">Delete Dataset</Button>)
      expect(html).toContain("text-status-danger-text")
      expect(html).toContain("border-status-danger-border")
    })

    it("handles loading state gracefully by rendering spinner and setting aria-busy", () => {
      const html = renderToStaticMarkup(<Button isLoading>Saving Goal</Button>)
      expect(html).toContain("aria-busy=\"true\"")
      expect(html).toContain("disabled")
      expect(html).toContain("animate-spin")
    })

    it("disables button when disabled prop is provided", () => {
      const html = renderToStaticMarkup(<Button disabled>Disabled Action</Button>)
      expect(html).toContain("disabled")
      expect(html).toContain("disabled:opacity-45")
    })
  })

  // ---------------------------------------------------------------------------
  // Badge
  // ---------------------------------------------------------------------------
  describe("Badge Component", () => {
    it("renders explicit variants correctly", () => {
      const sHtml = renderToStaticMarkup(<Badge variant="success">Active</Badge>)
      expect(sHtml).toContain("Active")
      expect(sHtml).toContain("text-status-success-text")

      const wHtml = renderToStaticMarkup(<Badge variant="warning">Warning</Badge>)
      expect(wHtml).toContain("text-status-warning-text")

      const dHtml = renderToStaticMarkup(<Badge variant="danger">Critical</Badge>)
      expect(dHtml).toContain("text-status-danger-text")
    })

    it("infers correct semantic variant from existing business statuses", () => {
      expect(inferBadgeVariant("Insufficient Evidence")).toBe("warning")
      expect(inferBadgeVariant("Verified Risk")).toBe("danger")
      expect(inferBadgeVariant("Low Risk")).toBe("success")
      expect(inferBadgeVariant("Stockout")).toBe("danger")
      expect(inferBadgeVariant("Out of stock")).toBe("danger")
      expect(inferBadgeVariant("Low Stock")).toBe("warning")
      expect(inferBadgeVariant("Critical Runway")).toBe("danger")
      expect(inferBadgeVariant("Low Runway")).toBe("warning")
      expect(inferBadgeVariant("Healthy Runway")).toBe("success")
      expect(inferBadgeVariant("Operational Data")).toBe("neutral")
      expect(inferBadgeVariant("Uploaded")).toBe("neutral")
      expect(inferBadgeVariant("Demo")).toBe("warning")
      expect(inferBadgeVariant("Completed")).toBe("success")
      expect(inferBadgeVariant("Overdue")).toBe("danger")
      expect(inferBadgeVariant("Over Budget")).toBe("danger")
    })

    it("renders badge with status prop and dot indicator", () => {
      const html = renderToStaticMarkup(<Badge status="Insufficient Evidence" dot />)
      expect(html).toContain("Insufficient Evidence")
      expect(html).toContain("rounded-full")
    })
  })

  // ---------------------------------------------------------------------------
  // MetricCard
  // ---------------------------------------------------------------------------
  describe("MetricCard Component", () => {
    it("renders label, value, and tabular figure font-mono classes", () => {
      const html = renderToStaticMarkup(
        <MetricCard
          label="Total Revenue"
          value="$125,000"
          detail="320 completed orders"
          period="Oct 1 – Oct 30, 2026"
        />
      )

      expect(html).toContain("Total Revenue")
      expect(html).toContain("$125,000")
      expect(html).toContain("320 completed orders")
      expect(html).toContain("Oct 1 – Oct 30, 2026")
      expect(html).toContain("font-mono")
      expect(html).toContain("tabular-nums")
    })

    it("renders verified positive percentage delta with trending up indicator", () => {
      const html = renderToStaticMarkup(
        <MetricCard
          label="Revenue"
          value="$50,000"
          changePercent={18.5}
          hasBaseline={true}
        />
      )

      expect(html).toContain("+18.5%")
      expect(html).toContain("text-status-success-text")
    })

    it("renders verified negative percentage delta with trending down indicator", () => {
      const html = renderToStaticMarkup(
        <MetricCard
          label="Revenue"
          value="$40,000"
          changePercent={-12.4}
          hasBaseline={true}
        />
      )

      expect(html).toContain("-12.4%")
      expect(html).toContain("text-status-danger-text")
    })

    it("honestly renders baseline unavailable when hasBaseline is false", () => {
      const html = renderToStaticMarkup(
        <MetricCard
          label="Revenue"
          value="$15,000"
          hasBaseline={false}
          changeLabel="Baseline unavailable"
        />
      )

      expect(html).toContain("Baseline unavailable")
      // Should NOT render a fake percentage
      expect(html).not.toContain("%")
    })

    it("supports compact layout", () => {
      const html = renderToStaticMarkup(
        <MetricCard
          layout="compact"
          label="Active Orders"
          value="45"
          detail="Live terminal"
        />
      )

      expect(html).toContain("Active Orders")
      expect(html).toContain("45")
      expect(html).toContain("p-3.5")
    })
  })
})
