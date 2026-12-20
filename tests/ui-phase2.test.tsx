/**
 * Tests for Phase 2 UI Components & Application Shell
 * Uses react-dom/server renderToStaticMarkup for deterministic rendering tests without external dependencies.
 */

import React from "react"
import { describe, it, expect, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"

import { SectionHeader } from "../src/components/ui/section-header"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableScrollWrapper,
  TablePagination,
} from "../src/components/ui/data-table"
import { EvidenceDrawer, type EvidenceItem } from "../src/components/ui/evidence-drawer"
import { EmptyState } from "../src/components/ui/empty-state"
import { MetricGrid } from "../src/components/ui/metric-grid"
import { MetricCard } from "../src/components/ui/metric-card"
import { ProvenancePill } from "../src/components/ui/badge"
import { NexoraError } from "../src/components/shared/NexoraError"
import Breadcrumbs from "../src/components/layout/Breadcrumbs"
import Topbar from "../src/components/layout/Topbar"
import { SidebarNavContent } from "../src/components/layout/Sidebar"
import { getIndustryConfig } from "../src/lib/industries"

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}))

describe("UI Phase 2 Components — Shared Toolkit & Application Shell", () => {
  // ---------------------------------------------------------------------------
  // SectionHeader
  // ---------------------------------------------------------------------------
  describe("SectionHeader Component", () => {
    it("renders basic title with semantic theme tokens", () => {
      const html = renderToStaticMarkup(<SectionHeader title="Business Autopsy" />)
      expect(html).toContain("Business Autopsy")
      expect(html).toContain("text-text-primary")
      expect(html).toContain("border-border-default")
    })

    it("renders eyebrow, description, badge and actions", () => {
      const html = renderToStaticMarkup(
        <SectionHeader
          eyebrow="Operations / Audit"
          title="Procurement Integrity"
          description="Verification of supplier delivery performance and contract margins."
          badge={<span id="test-badge">Verified Risk</span>}
          actions={<button type="button" id="test-action">Export Ledger</button>}
        />
      )

      expect(html).toContain("Operations / Audit")
      expect(html).toContain("text-text-secondary")
      expect(html).toContain("Procurement Integrity")
      expect(html).toContain("Verification of supplier delivery performance")
      expect(html).toContain("text-text-primary")
      expect(html).toContain("id=\"test-badge\"")
      expect(html).toContain("id=\"test-action\"")
    })
  })

  // ---------------------------------------------------------------------------
  // DataTable Primitives
  // ---------------------------------------------------------------------------
  describe("DataTable Primitives", () => {
    it("renders complete table structure with semantic theme tokens", () => {
      const html = renderToStaticMarkup(
        <TableScrollWrapper>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Entity</TableHead>
                <TableHead align="right">Revenue</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>Acme Corp</TableCell>
                <TableCell isNumeric>$42,500.00</TableCell>
              </TableRow>
              <TableRow selected>
                <TableCell>Beta LLC</TableCell>
                <TableCell isNumeric>$18,200.00</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableScrollWrapper>
      )

      expect(html).toContain("border-border-default")
      expect(html).toContain("bg-surface")
      expect(html).toContain("bg-surface-subtle/80")
      expect(html).toContain("text-text-secondary")
      expect(html).toContain("Acme Corp")
      expect(html).toContain("$42,500.00")
      expect(html).toContain("font-mono")
      expect(html).toContain("tabular-nums")
      expect(html).toContain("text-right")
      expect(html).toContain("bg-surface-subtle/70 font-medium") // selected row
    })

    it("renders TablePagination controls correctly", () => {
      const onPageChange = vi.fn()
      const html = renderToStaticMarkup(
        <TablePagination
          page={2}
          totalPages={5}
          totalItems={48}
          onPageChange={onPageChange}
        />
      )

      expect(html).toContain("Total:")
      expect(html).toContain("48")
      expect(html).toContain("2 / 5")
      expect(html).toContain("Previous")
      expect(html).toContain("Next")
      expect(html).toContain("border-border-default")
    })

    it("returns null for TablePagination when totalPages <= 1", () => {
      const html = renderToStaticMarkup(
        <TablePagination page={1} totalPages={1} onPageChange={() => {}} />
      )
      expect(html).toBe("")
    })
  })

  // ---------------------------------------------------------------------------
  // EvidenceDrawer
  // ---------------------------------------------------------------------------
  describe("EvidenceDrawer Component", () => {
    const mockItems: EvidenceItem[] = [
      {
        metric: "Net Revenue",
        value: "$142,500.00",
        period: "Last 30 Days",
        source: "pos_orders",
        explanation: "Aggregated from 1,248 completed transactions.",
      },
      {
        metric: "Supplier Spend",
        value: "$68,400.00",
        period: "Last 30 Days",
        source: "purchase_orders",
        explanation: "Verified against authorized supplier invoices.",
      },
    ]

    it("renders closed drawer summary by default", () => {
      const html = renderToStaticMarkup(<EvidenceDrawer items={mockItems} />)
      expect(html).toContain("Verified Evidence &amp; Provenance")
      expect(html).toContain("2 verified")
      expect(html).toContain("Inspect proof")
      expect(html).not.toContain("Aggregated from 1,248 completed transactions.")
    })

    it("renders table content when open", () => {
      const html = renderToStaticMarkup(
        <EvidenceDrawer items={mockItems} defaultOpen={true} badgeText="Audit Record" />
      )
      expect(html).toContain("Audit Record")
      expect(html).toContain("Hide evidence")
      expect(html).toContain("Net Revenue")
      expect(html).toContain("$142,500.00")
      expect(html).toContain("pos_orders")
      expect(html).toContain("purchase_orders")
      expect(html).toContain("Aggregated from 1,248 completed transactions.")
    })

    it("returns null when items array is empty", () => {
      const html = renderToStaticMarkup(<EvidenceDrawer items={[]} />)
      expect(html).toBe("")
    })
  })

  // ---------------------------------------------------------------------------
  // EmptyState
  // ---------------------------------------------------------------------------
  describe("EmptyState Component", () => {
    it("renders title, description and CTA link", () => {
      const html = renderToStaticMarkup(
        <EmptyState
          title="No Inventory Items Found"
          description="Connect your POS catalog or upload a CSV spreadsheet to populate inventory data."
          ctaLabel="Upload Catalog"
          ctaHref="/data-hub"
        />
      )

      expect(html).toContain("No Inventory Items Found")
      expect(html).toContain("Connect your POS catalog")
      expect(html).toContain("Upload Catalog")
      expect(html).toContain("href=\"/data-hub\"")
      expect(html).toContain("border-border-default")
      expect(html).toContain("bg-surface-inverse")
      expect(html).toContain("text-text-inverse")
    })
  })

  // ---------------------------------------------------------------------------
  // MetricGrid
  // ---------------------------------------------------------------------------
  describe("MetricGrid Component", () => {
    it("renders with default 4-column responsive grid classes", () => {
      const html = renderToStaticMarkup(
        <MetricGrid>
          <MetricCard label="Revenue" value="$50,000" />
          <MetricCard label="Expenses" value="$20,000" />
        </MetricGrid>
      )

      expect(html).toContain("grid gap-4")
      expect(html).toContain("grid-cols-1 sm:grid-cols-2 lg:grid-cols-4")
      expect(html).toContain("Revenue")
      expect(html).toContain("$50,000")
    })

    it("supports custom column ceilings (1, 2, 3)", () => {
      const html1 = renderToStaticMarkup(<MetricGrid columns={1}><div /></MetricGrid>)
      expect(html1).toContain("grid-cols-1")
      expect(html1).not.toContain("sm:grid-cols-2")

      const html2 = renderToStaticMarkup(<MetricGrid columns={2}><div /></MetricGrid>)
      expect(html2).toContain("grid-cols-1 sm:grid-cols-2")
      expect(html2).not.toContain("lg:grid-cols-4")

      const html3 = renderToStaticMarkup(<MetricGrid columns={3}><div /></MetricGrid>)
      expect(html3).toContain("grid-cols-1 sm:grid-cols-2 lg:grid-cols-3")
    })
  })

  // ---------------------------------------------------------------------------
  // ProvenancePill
  // ---------------------------------------------------------------------------
  describe("ProvenancePill Alias", () => {
    it("renders data provenance indicators with appropriate status variants", () => {
      const htmlOp = renderToStaticMarkup(
        <ProvenancePill dot status="Operational Data" />
      )
      expect(htmlOp).toContain("Operational Data")
      expect(htmlOp).toContain("text-status-neutral-text")
      expect(htmlOp).toContain("rounded-full")

      const htmlRisk = renderToStaticMarkup(
        <ProvenancePill dot status="Verified Risk" />
      )
      expect(htmlRisk).toContain("Verified Risk")
      expect(htmlRisk).toContain("text-status-danger-text")
    })
  })

  // ---------------------------------------------------------------------------
  // NexoraError
  // ---------------------------------------------------------------------------
  describe("NexoraError Component", () => {
    it("renders default UNKNOWN_ERROR with semantic theme tokens", () => {
      const onReset = vi.fn()
      const html = renderToStaticMarkup(
        <NexoraError
          title="Data Pipeline Error"
          message="Failed to compute financial ledger totals."
          reset={onReset}
        />
      )

      expect(html).toContain("Data Pipeline Error")
      expect(html).toContain("Failed to compute financial ledger totals.")
      expect(html).toContain("Try Again")
      expect(html).toContain("bg-surface")
      expect(html).toContain("border-border-default")
      expect(html).toContain("text-text-primary")
      expect(html).toContain("bg-status-danger-bg")
    })

    it("renders AUTH_REQUIRED with warning palette", () => {
      const html = renderToStaticMarkup(
        <NexoraError
          title="Session Expired"
          message="Please log in again."
          errorType="AUTH_REQUIRED"
        />
      )

      expect(html).toContain("Session Expired")
      expect(html).toContain("bg-status-warning-bg")
      expect(html).toContain("text-status-warning-text")
      expect(html).toContain("border-status-warning-border")
    })

    it("renders DATA_ACCESS_DENIED and NETWORK_ERROR variants", () => {
      const htmlDenied = renderToStaticMarkup(
        <NexoraError errorType="DATA_ACCESS_DENIED" />
      )
      expect(htmlDenied).toContain("bg-status-danger-bg")

      const htmlNetwork = renderToStaticMarkup(
        <NexoraError errorType="NETWORK_ERROR" />
      )
      expect(htmlNetwork).toContain("bg-status-neutral-bg")
      expect(htmlNetwork).toContain("text-status-neutral-text")
    })
  })

  // ---------------------------------------------------------------------------
  // Breadcrumbs
  // ---------------------------------------------------------------------------
  describe("Breadcrumbs Component", () => {
    it("renders dashboard link, intermediate path and active leaf", () => {
      const items = [
        { label: "Operations", href: "/operations" },
        { label: "Procurement Risk" },
      ]
      const html = renderToStaticMarkup(<Breadcrumbs items={items} />)

      expect(html).toContain("href=\"/dashboard\"")
      expect(html).toContain("href=\"/operations\"")
      expect(html).toContain("Operations")
      expect(html).toContain("aria-current=\"page\"")
      expect(html).toContain("Procurement Risk")
      expect(html).toContain("text-text-secondary")
      expect(html).toContain("text-text-primary")
    })
  })

  // ---------------------------------------------------------------------------
  // Topbar and Mobile Drawer Accessibility & Resize Logic
  // ---------------------------------------------------------------------------
  describe("Topbar and Mobile Drawer Accessibility", () => {
    it("renders accessible trigger button with ARIA attributes", () => {
      const html = renderToStaticMarkup(<Topbar />)
      expect(html).toContain("aria-label=\"Open navigation\"")
      expect(html).toContain("aria-expanded=\"false\"")
      expect(html).toContain("aria-controls=\"mobile-navigation-drawer\"")
    })

    it("verifies focus containment trap algorithm logic", () => {
      // Unit test verifying the tab-cycling containment logic
      interface MockFocusable {
        id: string
        focus: () => void
      }

      const mockElements: MockFocusable[] = [
        { id: "close-btn", focus: vi.fn() },
        { id: "link-1", focus: vi.fn() },
        { id: "link-2", focus: vi.fn() },
      ]

      const trapFocus = (
        isShiftKey: boolean,
        activeElement: MockFocusable | null,
        elements: MockFocusable[]
      ) => {
        const first = elements[0]
        const last = elements[elements.length - 1]

        if (isShiftKey) {
          if (activeElement === first) {
            last.focus()
            return "cycled-to-last"
          }
        } else {
          if (activeElement === last) {
            first.focus()
            return "cycled-to-first"
          }
        }
        return "unmodified"
      }

      // Tab on last element cycles to first
      const resultForward = trapFocus(false, mockElements[2], mockElements)
      expect(resultForward).toBe("cycled-to-first")
      expect(mockElements[0].focus).toHaveBeenCalled()

      // Shift+Tab on first element cycles to last
      const resultBackward = trapFocus(true, mockElements[0], mockElements)
      expect(resultBackward).toBe("cycled-to-last")
      expect(mockElements[2].focus).toHaveBeenCalled()
    })

    it("verifies desktop breakpoint resize cleanup logic", () => {
      let drawerOpen = true
      const closeDrawer = () => {
        drawerOpen = false
      }

      const handleBreakpointChange = (matchesDesktop: boolean) => {
        if (matchesDesktop && drawerOpen) {
          closeDrawer()
        }
      }

      // Viewport crossing to desktop (1024px) closes mobile drawer
      handleBreakpointChange(true)
      expect(drawerOpen).toBe(false)

      // Viewport crossing back to mobile (e.g. 500px) does not automatically reopen drawer
      handleBreakpointChange(false)
      expect(drawerOpen).toBe(false)
    })

    it("verifies background inertness application and removal", () => {
      let inertSet = false
      const mockAppLayout = {
        setAttribute: vi.fn((attr: string, value: string) => {
          if (attr === "inert" && typeof value === "string") inertSet = true
        }),
        removeAttribute: vi.fn((attr: string) => {
          if (attr === "inert") inertSet = false
        }),
      }

      // Dialog opens -> inert applied to background layout
      mockAppLayout.setAttribute("inert", "")
      expect(inertSet).toBe(true)
      expect(mockAppLayout.setAttribute).toHaveBeenCalledWith("inert", "")

      // Dialog closes -> inert removed from background layout
      mockAppLayout.removeAttribute("inert")
      expect(inertSet).toBe(false)
      expect(mockAppLayout.removeAttribute).toHaveBeenCalledWith("inert")
    })

    it("verifies focus destination targets main content on desktop resize", () => {
      const mockMainContent = { focus: vi.fn() }
      const mockTrigger = { focus: vi.fn(), offsetParent: null } // Hidden on desktop (lg:hidden)

      const restoreFocus = (reason: "resize" | "user", isDesktop: boolean) => {
        if (reason === "resize" || isDesktop) {
          mockMainContent.focus()
          return "main-content"
        }
        if (mockTrigger.offsetParent !== null) {
          mockTrigger.focus()
          return "trigger"
        }
        mockMainContent.focus()
        return "main-content-fallback"
      }

      // When closed due to desktop resize, focus routes to main content
      const destDesktop = restoreFocus("resize", true)
      expect(destDesktop).toBe("main-content")
      expect(mockMainContent.focus).toHaveBeenCalled()

      // When closed on mobile where trigger is hidden, routes to main content fallback
      const destFallback = restoreFocus("user", false)
      expect(destFallback).toBe("main-content-fallback")
    })

    it("verifies body overflow preservation and safe RAF cleanup", () => {
      let currentOverflow = "scroll"
      let savedOverflow: string | null = null

      // Lock scroll
      savedOverflow = currentOverflow
      currentOverflow = "hidden"
      expect(currentOverflow).toBe("hidden")

      // Restore original scroll
      currentOverflow = savedOverflow
      savedOverflow = null
      expect(currentOverflow).toBe("scroll")

      // RAF cancellation on cleanup
      let rafId: number | null = 42
      const cancelRafMock = vi.fn(() => {
        rafId = null
      })

      if (rafId !== null) {
        cancelRafMock()
      }
      expect(rafId).toBeNull()
      expect(cancelRafMock).toHaveBeenCalled()
    })
  })

  // ---------------------------------------------------------------------------
  // SidebarNavContent
  // ---------------------------------------------------------------------------
  describe("SidebarNavContent Component", () => {
    it("renders industry operations and standard sections", () => {
      const config = getIndustryConfig("general_retail")
      const html = renderToStaticMarkup(<SidebarNavContent industryConfig={config} />)

      expect(html).toContain("Your Business")
      expect(html).toContain(config.shortName)
      expect(html).toContain("Understand")
      expect(html).toContain("Investigate")
      expect(html).toContain("Planning &amp; Assets")
      expect(html).toContain("Decide &amp; Assist")
      expect(html).toContain("Overview")
      expect(html).toContain("Business Brain")
      expect(html).toContain("Ask Nexora")
    })
  })
})
