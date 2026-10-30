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
import Breadcrumbs from "../src/components/layout/Breadcrumbs"
import { SidebarNavContent } from "../src/components/layout/Sidebar"
import { getIndustryConfig } from "../src/lib/industries"

// Mock next/navigation for SidebarNavContent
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
    it("renders basic title with Warm Neutral typography", () => {
      const html = renderToStaticMarkup(<SectionHeader title="Business Autopsy" />)
      expect(html).toContain("Business Autopsy")
      expect(html).toContain("text-shadow")
      expect(html).toContain("border-bone")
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
      expect(html).toContain("text-taupe")
      expect(html).toContain("Procurement Integrity")
      expect(html).toContain("Verification of supplier delivery performance")
      expect(html).toContain("text-gunmetal")
      expect(html).toContain("id=\"test-badge\"")
      expect(html).toContain("id=\"test-action\"")
    })
  })

  // ---------------------------------------------------------------------------
  // DataTable Primitives
  // ---------------------------------------------------------------------------
  describe("DataTable Primitives", () => {
    it("renders complete table structure with warm neutral tokens", () => {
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

      expect(html).toContain("border-bone")
      expect(html).toContain("bg-surface")
      expect(html).toContain("bg-parchment/80")
      expect(html).toContain("text-taupe")
      expect(html).toContain("Acme Corp")
      expect(html).toContain("$42,500.00")
      expect(html).toContain("font-mono")
      expect(html).toContain("tabular-nums")
      expect(html).toContain("text-right")
      expect(html).toContain("bg-parchment/70 font-medium") // selected row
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
      expect(html).toContain("border-bone")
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
      expect(html).toContain("border-bone")
      expect(html).toContain("bg-shadow")
      expect(html).toContain("text-parchment")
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
      expect(html).toContain("text-taupe")
      expect(html).toContain("text-shadow")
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
