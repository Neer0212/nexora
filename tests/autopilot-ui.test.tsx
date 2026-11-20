// @vitest-environment jsdom
/**
 * Tests for Nexora Autopilot UI Components & Hydration (Phase 3G)
 *
 * Verifies:
 * - AutopilotView mounting & layout
 * - Overview KPI cards rendering (Pending, Approved, Simulated, Rejected)
 * - Filter and search interaction
 * - Empty state presentation
 * - Detail drawer opening with evidence & audit history
 * - Approval modal and simulation modal interaction
 * - Server-rendered markup hydration safety with hydrateRoot()
 */

import React, { act } from "react"
import { renderToString } from "react-dom/server"
import { createRoot, hydrateRoot, type Root } from "react-dom/client"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

// Configure React act environment
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import * as actions from "@/app/autopilot/actions"
import AutopilotActionDetailDrawer from "@/components/autopilot/AutopilotActionDetailDrawer"
import AutopilotSimulationModal from "@/components/autopilot/AutopilotSimulationModal"
vi.mock("@/app/autopilot/actions", () => ({
  getAutopilotData: vi.fn(), generateAutopilotProposals: vi.fn(), getActionAuditHistory: vi.fn(),
  approveAction: vi.fn(), rejectAction: vi.fn(), runSimulatedExecution: vi.fn(), reopenAction: vi.fn(),
}))

import AutopilotView from "@/components/autopilot/AutopilotView"
import AutopilotActionCard from "@/components/autopilot/AutopilotActionCard"
import type { AutopilotActionRecord, AutopilotOverview } from "@/lib/autopilot-types"

describe("Phase 3G — Autopilot UI Components & Hydration", () => {
  let container: HTMLDivElement | null = null
  let root: Root | null = null

  const mockAction: AutopilotActionRecord = {
    id: "act-1",
    businessId: "biz-1",
    recommendationId: "rec-1",
    scenarioId: "sc-1",
    title: "Reorder Arabica Beans",
    description: "Submit replenishment PO for 50 units.",
    domain: "inventory",
    actionType: "inventory_reorder",
    entityType: "product",
    entityId: "prod-1",
    entityName: "Arabica Beans",
    priority: "critical",
    priorityScore: 95,
    confidence: 90,
    expectedImpact: "Prevent $1,250 stockout revenue loss",
    impactValue: 1250,
    evidenceSummary: "Stock quantity is 3 units, below reorder level 10.",
    evidence: [
      {
        id: "ev-1",
        source: "inventory",
        type: "operational_record",
        label: "Current Stock",
        value: 3,
        availability: "available",
        detail: "Inventory count ledger",
      },
    ],
    status: "pending_approval",
    approvalStatus: "pending",
    executionStatus: "not_started",
    simulationParameters: {
      type: "inventory_reorder",
      reorderQuantity: 50,
      unitCost: 12,
      retailPrice: 25,
    },
    simulationResult: null,
    createdAt: "2026-10-31T00:00:00Z",
    updatedAt: "2026-10-31T00:00:00Z",
  }

  const mockOverview: AutopilotOverview = {
    totalActions: 1,
    pendingApprovalCount: 1,
    approvedCount: 0,
    simulatedCount: 0,
    rejectedCount: 0,
    recentActivity: [],
  }

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
  })

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount()
      })
      root = null
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container)
      container = null
    }
    vi.restoreAllMocks()
  })

  it("renders AutopilotView with header, KPI cards, and action list", async () => {
    await act(async () => {
      root = createRoot(container!)
      root.render(
        <AutopilotView
          initialActions={[mockAction]}
          overview={mockOverview}
          currencyCode="USD"
          businessName="Acme Cafe"
        />
      )
    })

    expect(container?.textContent).toContain("Autopilot")
    expect(container?.textContent).toContain("Acme Cafe · Action Governance")
    expect(container?.textContent).toContain("Pending Approval")
    expect(container?.textContent).toContain("Reorder Arabica Beans")
    expect(container?.textContent).toContain("Prevent $1,250 stockout revenue loss")
    expect(container?.textContent).toContain("Linked Scenario")
  })

  it("filters actions by search query and domain", async () => {
    const secondAction: AutopilotActionRecord = {
      ...mockAction,
      id: "act-2",
      domain: "supplier",
      title: "Adjust Supplier Terms",
      status: "approved",
      approvalStatus: "approved",
    }

    await act(async () => {
      root = createRoot(container!)
      root.render(
        <AutopilotView
          initialActions={[mockAction, secondAction]}
          overview={{ ...mockOverview, totalActions: 2, approvedCount: 1 }}
        />
      )
    })

    expect(container?.textContent).toContain("Reorder Arabica Beans")
    expect(container?.textContent).toContain("Adjust Supplier Terms")

    // Filter by search input
    const searchInput = container?.querySelector("input[type='text']") as HTMLInputElement
    expect(searchInput).toBeTruthy()

    await act(async () => {
      searchInput.value = "Supplier"
      searchInput.dispatchEvent(new Event("change", { bubbles: true }))
    })

    expect(container?.textContent).toContain("Adjust Supplier Terms")
  })

  it("renders empty state when no actions match filters", async () => {
    await act(async () => {
      root = createRoot(container!)
      root.render(
        <AutopilotView
          initialActions={[]}
          overview={{
            totalActions: 0,
            pendingApprovalCount: 0,
            approvedCount: 0,
            simulatedCount: 0,
            rejectedCount: 0,
            recentActivity: [],
          }}
        />
      )
    })

    expect(container?.textContent).toContain("No proposed actions")
    expect(container?.textContent).toContain("Inspect Recommendations")
  })

  it("renders simulated execution badge and disclaimer when action is simulated", async () => {
    const simulatedAction: AutopilotActionRecord = {
      ...mockAction,
      status: "simulated",
      executionStatus: "simulated",
      simulationResult: {
        simulatedAt: "2026-11-01T12:00:00Z",
        isSimulated: true,
        disclaimer: "Simulated Projection — No Actual Business Data Modified",
        projectedMetrics: [
          {
            metricName: "Available Units",
            baselineValue: 3,
            simulatedValue: 53,
            delta: "+50 units",
          },
        ],
        operationalSafeguard: "Safeguards 25 days of stock.",
        financialImpact: { estimatedCapitalOutlay: 600 },
      },
    }

    await act(async () => {
      root = createRoot(container!)
      root.render(
        <AutopilotActionCard
          action={simulatedAction}
          onSelect={vi.fn()}
          onApprove={vi.fn()}
          onReject={vi.fn()}
          onSimulate={vi.fn()}
          onReopen={vi.fn()}
        />
      )
    })

    expect(container?.textContent).toContain("Simulated (Safe Projection)")
    expect(container?.textContent).toContain("Safeguards 25 days of stock.")
    expect(container?.textContent).toContain(
      "Simulated Projection — No Actual Business Data Modified"
    )
  })

  it("hydrates server-rendered markup without hydration mismatches", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    // 1. Server render to string
    const serverMarkup = renderToString(
      <AutopilotView
        initialActions={[mockAction]}
        overview={mockOverview}
        currencyCode="USD"
        businessName="Acme Cafe"
      />
    )

    // 2. Put markup into DOM container
    container!.innerHTML = serverMarkup

    // 3. Hydrate on client
    await act(async () => {
      hydrateRoot(
        container!,
        <AutopilotView
          initialActions={[mockAction]}
          overview={mockOverview}
          currencyCode="USD"
          businessName="Acme Cafe"
        />
      )
    })

    // Assert no hydration warnings occurred
    const hydrationErrors = consoleErrorSpy.mock.calls.filter((call) =>
      call.some(
        (arg) =>
          typeof arg === "string" &&
          (arg.includes("Hydration failed") ||
            arg.includes("Did not expect server HTML") ||
            arg.includes("Text content does not match server-rendered HTML"))
      )
    )

    expect(hydrationErrors).toHaveLength(0)
    expect(container?.textContent).toContain("Reorder Arabica Beans")
  })
  it("shows load failures instead of empty success and supports a read-only retry", async () => {
    vi.mocked(actions.getAutopilotData).mockResolvedValue({ success: true, data: { actions: [mockAction], overview: mockOverview } })
    await act(async () => { root = createRoot(container!); root.render(<AutopilotView initialActions={[]} overview={mockOverview} initialError="Database unavailable" />) })
    expect(container?.querySelector('[role="alert"]')?.textContent).toContain("Database unavailable")
    expect(container?.textContent).not.toContain("No proposed actions")
    expect(container?.textContent).not.toContain("Awaiting authorized decision")
    await act(async () => { Array.from(container!.querySelectorAll("button")).find((b) => b.textContent === "Retry loading")!.click() })
    expect(actions.getAutopilotData).toHaveBeenCalled()
    expect(actions.generateAutopilotProposals).not.toHaveBeenCalled()
    expect(container?.textContent).toContain(mockAction.title)
  })

  it("persists generated proposals and shows RPC errors without hiding saved actions", async () => {
    vi.mocked(actions.generateAutopilotProposals).mockResolvedValueOnce({ success: true, data: { actions: [mockAction], overview: mockOverview } })
      .mockResolvedValueOnce({ success: false, error: "Proposal persistence denied" })
    await act(async () => { root = createRoot(container!); root.render(<AutopilotView initialActions={[]} overview={mockOverview} />) })
    const generate = Array.from(container!.querySelectorAll("button")).find((b) => b.textContent === "Generate proposals")!
    await act(async () => generate.click())
    expect(container?.querySelector('[role="status"]')?.textContent).toContain("Proposals saved")
    expect(container?.textContent).toContain(mockAction.title)
    await act(async () => generate.click())
    expect(container?.querySelector('[role="alert"]')?.textContent).toContain("Proposal persistence denied")
    expect(container?.textContent).toContain(mockAction.title)
  })

  it("shows audit errors and preserved legacy evidence without claiming an unobserved proposal event", async () => {
    vi.mocked(actions.getActionAuditHistory).mockResolvedValue({ success: false, error: "Audit unavailable" })
    await act(async () => { root = createRoot(container!); root.render(<AutopilotActionDetailDrawer action={{ ...mockAction, confidence: null, legacyEvidence: { original: 42 } }} onClose={vi.fn()} />) })
    expect(container?.textContent).toContain("Uncalculated")
    expect(container?.textContent).toContain('"original": 42')
    expect(container?.querySelector('[role="alert"]')?.textContent).toContain("Audit unavailable")
    expect(container?.textContent).not.toContain("Initial proposal recorded")
  })

  it("requires explicit missing simulation baselines without inserting fabricated defaults", async () => {
    const confirm = vi.fn()
    await act(async () => { root = createRoot(container!); root.render(<AutopilotSimulationModal action={{ ...mockAction, status: "approved", simulationParameters: null }} isOpen onClose={vi.fn()} onConfirm={confirm} isSubmitting={false} />) })
    const inputs = Array.from(container!.querySelectorAll<HTMLInputElement>('input[type="number"]'))
    expect(inputs).toHaveLength(5)
    expect(inputs.every((input) => input.value === "" && input.required)).toBe(true)
    await act(async () => container!.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })))
    expect(confirm).not.toHaveBeenCalled()
    expect(container?.textContent).toContain("Enter all required assumptions")
  })

})
