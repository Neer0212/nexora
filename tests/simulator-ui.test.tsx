/**
 * Tests for Phase 3D.4 + 3D.5: Decision Simulator UI & Acceptance
 * Uses react-dom/server renderToStaticMarkup for deterministic rendering tests without external dependencies.
 */

import React from "react"
import { describe, it, expect, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"

import SimulatorView from "@/components/simulator/SimulatorView"
import { AssumptionControls } from "@/components/simulator/AssumptionControls"
import { ProjectionResults } from "@/components/simulator/ProjectionResults"
import { ScenarioWorkspaceList } from "@/components/simulator/ScenarioWorkspaceList"
import {
  calculateScenario,
  type ScenarioBaselineInput,
  type ScenarioAssumptions,
  type ScenarioResult,
} from "@/lib/simulator-calc"
import type {
  DecisionScenarioWithCalculations,
  StoredBaselineSnapshot,
} from "@/app/simulator/types"

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/simulator",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}))

// Mock simulator server actions
vi.mock("@/app/simulator/actions", () => ({
  createScenario: vi.fn(),
  updateScenario: vi.fn(),
  deleteScenario: vi.fn(),
  duplicateScenario: vi.fn(),
}))

describe("Phase 3D.4 & 3D.5 — Decision Simulator UI & Acceptance", () => {
  const mockBaseline: ScenarioBaselineInput = {
    grossSales: 120000,
    returns: 6000,
    unitsSold: 1500,
    operatingExpenses: 24000,
    currencyCode: "USD",
    products: [
      {
        productId: "prod-01",
        productName: "Signature Espresso Beans",
        baselineUnitsSold: 900,
        currentProductUnitCost: 20,
        currentStock: 1200,
      },
      {
        productId: "prod-02",
        productName: "Pour-Over Ceramic Dripper",
        baselineUnitsSold: 600,
        currentProductUnitCost: 15,
        currentStock: 450, // Shortfall risk under +5% volume (600*1.05=630 > 450)
      },
    ],
  }

  const mockSnapshot: StoredBaselineSnapshot = {
    period: "trailing_30d",
    windowStart: "2026-10-01",
    windowEnd: "2026-10-30",
    snapshotCreatedAt: "2026-10-31T00:00:00Z",
    currencyCode: "USD",
    baseline: mockBaseline,
    sourceAvailability: {
      grossSales: "available",
      returns: "available",
      unitsSold: "available",
      operatingExpenses: "available",
      products: "available",
    },
  }

  const mockAssumptions: ScenarioAssumptions = {
    priceDelta: 0.1,
    volumeDelta: 0.05,
    unitCostDelta: 0,
    expenseDelta: -0.05,
  }

  const mockCalculation: ScenarioResult = calculateScenario(mockBaseline, mockAssumptions)

  const mockScenario: DecisionScenarioWithCalculations = {
    id: "scen-001",
    business_id: "biz-123",
    name: "Q4 Premium Pricing",
    description: "Model 10% price bump with 5% volume expansion and 5% OpEx savings",
    baseline_period: "trailing_30d",
    baseline_snapshot: mockSnapshot,
    assumptions: mockAssumptions,
    model_version: "1.0.0",
    created_by: "user-456",
    created_at: "2026-10-31T10:00:00Z",
    updated_at: "2026-10-31T10:30:00Z",
    calculation: mockCalculation,
  }

  const secondScenario: DecisionScenarioWithCalculations = {
    id: "scen-002",
    business_id: "biz-123",
    name: "Conservative Cost-Cutting",
    description: "Freeze price, model flat volume, cut expenses by 15%",
    baseline_period: "trailing_30d",
    baseline_snapshot: mockSnapshot,
    assumptions: {
      priceDelta: 0,
      volumeDelta: 0,
      unitCostDelta: 0,
      expenseDelta: -0.15,
    },
    model_version: "1.0.0",
    created_by: "user-456",
    created_at: "2026-10-30T10:00:00Z",
    updated_at: "2026-10-30T10:30:00Z",
    calculation: calculateScenario(mockBaseline, {
      priceDelta: 0,
      volumeDelta: 0,
      unitCostDelta: 0,
      expenseDelta: -0.15,
    }),
  }

  // ── 1. SimulatorView Workspace Header & Structure ──────────────────────────

  it("renders standardized SectionHeader with Warm Neutral typography and ProvenancePill", () => {
    const html = renderToStaticMarkup(
      <SimulatorView initialScenarios={[mockScenario, secondScenario]} />
    )

    expect(html).toContain("Decision Simulator")
    expect(html).toContain("Trailing 30-Day Frozen Baseline")
    expect(html).toContain("Decide &amp; Assist")
    expect(html).toContain("Saved Scenarios")
    expect(html).toContain("2 available")
  })

  it("renders active scenario metadata, frozen baseline badge, and baseline metrics strip", () => {
    const html = renderToStaticMarkup(
      <SimulatorView initialScenarios={[mockScenario]} />
    )

    expect(html).toContain("Q4 Premium Pricing")
    expect(html).toContain("Model 10% price bump with 5% volume expansion and 5% OpEx savings")
    expect(html).toContain("2026-10-01 to 2026-10-30")
    expect(html).toContain("Frozen Trailing-30d Baseline Context")
    expect(html).toContain("USD 120,000") // Gross sales
    expect(html).toContain("USD 6,000")   // Returns
    expect(html).toContain("USD 114,000") // Net sales
    expect(html).toContain("1,500")       // Units sold
    expect(html).toContain("USD 27,000")  // Estimated COGS: 900*20 + 600*15 = 18000 + 9000 = 27000
    expect(html).toContain("USD 24,000")  // Operating Expenses
  })

  it("renders EvidenceDrawer toggle and model provenance information", () => {
    const html = renderToStaticMarkup(
      <SimulatorView initialScenarios={[mockScenario]} defaultEvidenceOpen={true} />
    )

    expect(html).toContain("Verified Baseline Provenance &amp; Model Audit")
    expect(html).toContain("Server Snapshot")
    expect(html).toContain("Baseline Gross Sales")
    expect(html).toContain("Baseline Returns")
    expect(html).toContain("Baseline Units Sold")
    expect(html).toContain("Estimated COGS Coverage")
    expect(html).toContain("Operating Expenses")
    expect(html).toContain("Calculation Model Version")
    expect(html).toContain("Deterministic Pure Engine")
    expect(html).toContain("v1.0.0")
  })

  // ── 2. Empty & Error States ────────────────────────────────────────────────

  it("renders EmptyState when initialScenarios is empty", () => {
    const html = renderToStaticMarkup(<SimulatorView initialScenarios={[]} />)

    expect(html).toContain("No Scenario Selected")
    expect(html).toContain("Create a scenario to capture a server-verified 30-day operational baseline")
    expect(html).toContain("Create First Scenario")
  })

  it("renders error banner when initialError is present", () => {
    const html = renderToStaticMarkup(
      <SimulatorView
        initialScenarios={[]}
        initialError="Database connection timeout while retrieving scenarios."
      />
    )

    expect(html).toContain("Database connection timeout while retrieving scenarios.")
  })

  // ── 3. ScenarioWorkspaceList ───────────────────────────────────────────────

  it("renders ScenarioWorkspaceList with all scenarios, active badge, and action buttons", () => {
    const html = renderToStaticMarkup(
      <ScenarioWorkspaceList
        scenarios={[mockScenario, secondScenario]}
        selectedScenarioId={mockScenario.id}
        onSelect={vi.fn()}
        onCreate={vi.fn()}
        onRename={vi.fn()}
        onDuplicate={vi.fn()}
        onDelete={vi.fn()}
        isBusy={false}
      />
    )

    expect(html).toContain("Q4 Premium Pricing")
    expect(html).toContain("Conservative Cost-Cutting")
    expect(html).toContain("Active")
    expect(html).toContain("Create new scenario")
    expect(html).toContain("Rename")
    expect(html).toContain("Duplicate scenario")
    expect(html).toContain("Delete scenario")
  })

  // ── 4. AssumptionControls ──────────────────────────────────────────────────

  it("renders all four assumption levers with bounds and input controls", () => {
    const html = renderToStaticMarkup(
      <AssumptionControls
        assumptions={mockAssumptions}
        onChange={vi.fn()}
        onSave={vi.fn()}
        onReset={vi.fn()}
        isDirty={true}
        isSaving={false}
      />
    )

    expect(html).toContain("Price Adjustment")
    expect(html).toContain("Volume Adjustment")
    expect(html).toContain("Unit Cost Adjustment")
    expect(html).toContain("Operating Expense Adjustment")
    expect(html).toContain("value=\"10\"")
    expect(html).toContain("value=\"5\"")
    expect(html).toContain("value=\"0\"")
    expect(html).toContain("value=\"-5\"")
    expect(html).toContain("-50%")
    expect(html).toContain("+50%")
    expect(html).toContain("Save Assumptions")
    expect(html).toContain("Reset (0%)")
  })

  it("renders disabled Save button when clean (isDirty = false)", () => {
    const html = renderToStaticMarkup(
      <AssumptionControls
        assumptions={mockAssumptions}
        onChange={vi.fn()}
        onSave={vi.fn()}
        onReset={vi.fn()}
        isDirty={false}
        isSaving={false}
      />
    )

    expect(html).toContain("disabled=\"\"")
    expect(html).toContain("Save Assumptions")
  })

  // ── 5. ProjectionResults & Financial Projections ───────────────────────────

  it("renders 4-column primary performance MetricGrid with projected values and deltas", () => {
    const html = renderToStaticMarkup(
      <ProjectionResults
        calculation={mockCalculation}
        snapshot={mockSnapshot}
        currencyCode="USD"
      />
    )

    expect(html).toContain("Projected Financial Performance")
    expect(html).toContain("Projected Gross Sales")
    expect(html).toContain("Projected Returns")
    expect(html).toContain("Projected Net Sales")
    expect(html).toContain("Projected Units Sold")
    // Values:
    // Projected gross sales = 120000 * 1.10 * 1.05 = 138,600.00
    expect(html).toContain("USD 138,600.00")
    // Projected returns = 6000 * 1.05 = 6,300.00
    expect(html).toContain("USD 6,300.00")
    // Projected net sales = 138600 - 6300 = 132,300.00
    expect(html).toContain("USD 132,300.00")
    // Projected units = 1500 * 1.05 = 1,575
    expect(html).toContain("1,575")
  })

  it("renders cost structure and margin projections", () => {
    const html = renderToStaticMarkup(
      <ProjectionResults
        calculation={mockCalculation}
        snapshot={mockSnapshot}
        currencyCode="USD"
      />
    )

    expect(html).toContain("Cost Structure &amp; Margins")
    expect(html).toContain("Estimated COGS")
    expect(html).toContain("Projected Operating Expenses")
    expect(html).toContain("Projected Gross Profit")
    expect(html).toContain("Projected Operating Profit")
    expect(html).toContain("Gross Margin")
    expect(html).toContain("Operating Margin")
  })

  // ── 6. Inventory Feasibility & Coverage States ────────────────────────────

  it("renders complete inventory feasibility with complete coverage badge and risk items", () => {
    const html = renderToStaticMarkup(
      <ProjectionResults
        calculation={mockCalculation}
        snapshot={mockSnapshot}
        currencyCode="USD"
      />
    )

    expect(html).toContain("Inventory Feasibility Context")
    expect(html).toContain("Complete Coverage")
    expect(html).toContain("Products at Risk:")
    expect(html).toContain("Signature Espresso Beans")
    expect(html).toContain("Pour-Over Ceramic Dripper")
    expect(html).toContain("Feasible")
    expect(html).toContain("Stockout Risk")
  })

  it("renders partial inventory feasibility with warning badge when catalog tracking is partial", () => {
    const partialBaseline: ScenarioBaselineInput = {
      ...mockBaseline,
      products: [
        {
          productId: "prod-01",
          productName: "Tracked Coffee Bean",
          baselineUnitsSold: 900,
          currentProductUnitCost: 20,
          currentStock: 1200,
        },
        {
          productId: "prod-02",
          productName: "Untracked Dripper",
          baselineUnitsSold: 600,
          currentProductUnitCost: 15,
          currentStock: null, // Untracked stock triggers partial coverage
        },
      ],
    }

    const partialCalc = calculateScenario(partialBaseline, mockAssumptions)
    const partialSnapshot: StoredBaselineSnapshot = {
      ...mockSnapshot,
      baseline: partialBaseline,
      sourceAvailability: {
        ...mockSnapshot.sourceAvailability,
        products: "partial",
      },
    }

    const html = renderToStaticMarkup(
      <ProjectionResults
        calculation={partialCalc}
        snapshot={partialSnapshot}
        currencyCode="USD"
      />
    )

    expect(html).toContain("Partial Tracking (1 untracked)")
    expect(html).toContain("Tracked Coffee Bean")
    expect(html).toContain("Untracked Dripper")
  })

  it("renders disconnected catalog notice when no product records are available", () => {
    const disconnectedBaseline: ScenarioBaselineInput = {
      ...mockBaseline,
      products: null,
    }

    const disconnectedCalc = calculateScenario(disconnectedBaseline, mockAssumptions)
    const disconnectedSnapshot: StoredBaselineSnapshot = {
      ...mockSnapshot,
      baseline: disconnectedBaseline,
      sourceAvailability: {
        ...mockSnapshot.sourceAvailability,
        products: "unavailable",
      },
    }

    const html = renderToStaticMarkup(
      <ProjectionResults
        calculation={disconnectedCalc}
        snapshot={disconnectedSnapshot}
        currencyCode="USD"
      />
    )

    expect(html).toContain("No Catalog Connected")
    expect(html).toContain("Product-level sales and inventory records are not connected.")
  })

  // ── 7. Fallback states for unavailable or insufficient evidence ─────────────

  it("renders fallback details when financial metrics lack evidence", () => {
    const emptyBaseline: ScenarioBaselineInput = {
      grossSales: null,
      returns: null,
      unitsSold: null,
      operatingExpenses: null,
      products: null,
    }

    const emptyCalc = calculateScenario(emptyBaseline, mockAssumptions)
    const emptySnapshot: StoredBaselineSnapshot = {
      ...mockSnapshot,
      baseline: emptyBaseline,
      sourceAvailability: {
        grossSales: "unavailable",
        returns: "unavailable",
        unitsSold: "unavailable",
        operatingExpenses: "unavailable",
        products: "unavailable",
      },
    }

    const html = renderToStaticMarkup(
      <ProjectionResults
        calculation={emptyCalc}
        snapshot={emptySnapshot}
        currencyCode="USD"
      />
    )

    expect(html).toContain("Baseline gross sales data is not connected or unavailable.")
    expect(html).toContain("Operating expense records not connected.")
  })
})
