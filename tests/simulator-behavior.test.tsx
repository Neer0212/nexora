// @vitest-environment jsdom
/**
 * Nexora Phase 3D.5 — Final Interactive Behavior & Runtime Audit
 *
 * Full behavioral testing in simulated DOM (JSDOM):
 * - Assumption controls interactive binding & clamping
 * - Scenario management (create, rename, duplicate, delete, cancel delete)
 * - Dirty state tracking & unsaved changes confirmation on scenario switch
 * - Persistence contract (submitting only approved assumption fields)
 * - Failed save error handling preserving draft state
 * - Results availability states (genuine zero, negative profit, undefined margins, inventory coverage)
 * - Hydration & runtime error resilience
 */

import React, { act } from "react"
import { renderToString } from "react-dom/server"
import { createRoot, hydrateRoot, type Root } from "react-dom/client"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

// Configure React act environment
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import SimulatorView from "@/components/simulator/SimulatorView"
import { AssumptionControls } from "@/components/simulator/AssumptionControls"
import { ProjectionResults } from "@/components/simulator/ProjectionResults"
import {
  calculateScenario,
  type ScenarioBaselineInput,
  type ScenarioAssumptions,
} from "@/lib/simulator-calc"
import type {
  DecisionScenarioWithCalculations,
  StoredBaselineSnapshot,
} from "@/app/simulator/types"
import * as actions from "@/app/simulator/actions"

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/simulator",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}))

// Mock Server Actions
vi.mock("@/app/simulator/actions", () => ({
  createScenario: vi.fn(),
  updateScenario: vi.fn(),
  deleteScenario: vi.fn(),
  duplicateScenario: vi.fn(),
  getScenarios: vi.fn(),
}))

/**
 * React 19 synthetic input event helper.
 * Calls native setter so React detects the controlled input value change.
 */
function setInputValue(element: HTMLInputElement, value: string) {
  const valueSetter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set
  valueSetter?.call(element, value)
  element.dispatchEvent(new Event("input", { bubbles: true }))
  element.dispatchEvent(new Event("change", { bubbles: true }))
}

/**
 * Flush microtasks for React 19 useTransition async promises.
 */
async function flushTransitions() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
}

describe("Phase 3D.5 — Interactive Behavior & Runtime Audit", () => {
  let container: HTMLDivElement | null = null
  let root: Root | null = null

  const getRoot = () => {
    if (!root && container) {
      root = createRoot(container)
    }
    return root!
  }

  beforeEach(() => {
    container = document.createElement("div")
    document.body.appendChild(container)
    root = null
    vi.clearAllMocks()
  })

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount()
      })
      root = null
    }
    if (container) {
      container.remove()
      container = null
    }
  })

  const mockBaseline: ScenarioBaselineInput = {
    grossSales: 100000,
    returns: 5000,
    unitsSold: 1000,
    operatingExpenses: 20000,
    currencyCode: "USD",
    products: [
      {
        productId: "p1",
        productName: "Product A",
        baselineUnitsSold: 600,
        currentProductUnitCost: 20,
        currentStock: 800,
      },
      {
        productId: "p2",
        productName: "Product B",
        baselineUnitsSold: 400,
        currentProductUnitCost: 15,
        currentStock: 350,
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

  const defaultAssumptions: ScenarioAssumptions = {
    priceDelta: 0,
    volumeDelta: 0,
    unitCostDelta: 0,
    expenseDelta: 0,
  }

  const sampleScenario: DecisionScenarioWithCalculations = {
    id: "scen-01",
    business_id: "biz-01",
    name: "Base Scenario",
    description: "Initial baseline scenario",
    baseline_period: "trailing_30d",
    baseline_snapshot: mockSnapshot,
    assumptions: defaultAssumptions,
    model_version: "1.0.0",
    created_by: "user-01",
    created_at: "2026-10-31T00:00:00Z",
    updated_at: "2026-10-31T00:00:00Z",
    calculation: calculateScenario(mockBaseline, defaultAssumptions),
  }

  const secondScenario: DecisionScenarioWithCalculations = {
    id: "scen-02",
    business_id: "biz-01",
    name: "Expansion Plan",
    description: "Expansion scenario",
    baseline_period: "trailing_30d",
    baseline_snapshot: mockSnapshot,
    assumptions: {
      priceDelta: 0.1,
      volumeDelta: 0.05,
      unitCostDelta: 0,
      expenseDelta: -0.05,
    },
    model_version: "1.0.0",
    created_by: "user-01",
    created_at: "2026-10-31T01:00:00Z",
    updated_at: "2026-10-31T01:00:00Z",
    calculation: calculateScenario(mockBaseline, {
      priceDelta: 0.1,
      volumeDelta: 0.05,
      unitCostDelta: 0,
      expenseDelta: -0.05,
    }),
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 1. Assumption Controls Interactive Tests
  // ───────────────────────────────────────────────────────────────────────────
  describe("Assumption Controls Behavior", () => {
    it("updates numeric input when range slider changes", async () => {
      let currentAssumptions = { ...defaultAssumptions }
      const handleChange = vi.fn((next: ScenarioAssumptions) => {
        currentAssumptions = next
      })

      await act(async () => {
        getRoot().render(
          <AssumptionControls
            assumptions={currentAssumptions}
            onChange={handleChange}
            onSave={vi.fn()}
            onReset={vi.fn()}
            isDirty={false}
            isSaving={false}
          />
        )
      })

      const priceSlider = container?.querySelector(
        'input[aria-label="Price Adjustment slider"]'
      ) as HTMLInputElement
      expect(priceSlider).not.toBeNull()

      await act(async () => {
        setInputValue(priceSlider, "20")
      })

      expect(handleChange).toHaveBeenCalledWith(
        expect.objectContaining({ priceDelta: 0.2 })
      )
    })

    it("updates slider when numeric input changes", async () => {
      let currentAssumptions = { ...defaultAssumptions }
      const handleChange = vi.fn((next: ScenarioAssumptions) => {
        currentAssumptions = next
      })

      await act(async () => {
        getRoot().render(
          <AssumptionControls
            assumptions={currentAssumptions}
            onChange={handleChange}
            onSave={vi.fn()}
            onReset={vi.fn()}
            isDirty={false}
            isSaving={false}
          />
        )
      })

      const volumeInput = container?.querySelector(
        'input[aria-label="Volume Adjustment percentage"]'
      ) as HTMLInputElement
      expect(volumeInput).not.toBeNull()

      await act(async () => {
        setInputValue(volumeInput, "-15")
      })

      expect(handleChange).toHaveBeenCalledWith(
        expect.objectContaining({ volumeDelta: -0.15 })
      )
    })

    it("operates all four assumption levers independently", async () => {
      let assumptions: ScenarioAssumptions = { ...defaultAssumptions }
      const handleChange = vi.fn((next: ScenarioAssumptions) => {
        assumptions = next
      })

      const renderControls = async () => {
        await act(async () => {
          getRoot().render(
            <AssumptionControls
              assumptions={assumptions}
              onChange={handleChange}
              onSave={vi.fn()}
              onReset={vi.fn()}
              isDirty={true}
              isSaving={false}
            />
          )
        })
      }

      await renderControls()

      // Adjust price
      const priceInput = container?.querySelector(
        'input[aria-label="Price Adjustment percentage"]'
      ) as HTMLInputElement
      await act(async () => {
        setInputValue(priceInput, "10")
      })
      expect(assumptions).toEqual({
        priceDelta: 0.1,
        volumeDelta: 0,
        unitCostDelta: 0,
        expenseDelta: 0,
      })

      await renderControls()

      // Adjust unit cost
      const costInput = container?.querySelector(
        'input[aria-label="Unit Cost Adjustment percentage"]'
      ) as HTMLInputElement
      await act(async () => {
        setInputValue(costInput, "-25")
      })
      expect(assumptions).toEqual({
        priceDelta: 0.1,
        volumeDelta: 0,
        unitCostDelta: -0.25,
        expenseDelta: 0,
      })
    })

    it("clamps numeric values exceeding +50% and below -50%", async () => {
      let assumptions: ScenarioAssumptions = { ...defaultAssumptions }
      const handleChange = vi.fn((next: ScenarioAssumptions) => {
        assumptions = next
      })

      await act(async () => {
        getRoot().render(
          <AssumptionControls
            assumptions={assumptions}
            onChange={handleChange}
            onSave={vi.fn()}
            onReset={vi.fn()}
            isDirty={true}
            isSaving={false}
          />
        )
      })

      const priceInput = container?.querySelector(
        'input[aria-label="Price Adjustment percentage"]'
      ) as HTMLInputElement

      // Try typing 85%
      await act(async () => {
        setInputValue(priceInput, "85")
      })
      expect(assumptions.priceDelta).toBe(0.5) // Clamped to MAX 0.50

      // Try typing -90%
      await act(async () => {
        setInputValue(priceInput, "-90")
      })
      expect(assumptions.priceDelta).toBe(-0.5) // Clamped to MIN -0.50
    })

    it("triggers quick-step buttons +5% and -5%", async () => {
      let assumptions: ScenarioAssumptions = { ...defaultAssumptions }
      const handleChange = vi.fn((next: ScenarioAssumptions) => {
        assumptions = next
      })

      await act(async () => {
        getRoot().render(
          <AssumptionControls
            assumptions={assumptions}
            onChange={handleChange}
            onSave={vi.fn()}
            onReset={vi.fn()}
            isDirty={true}
            isSaving={false}
          />
        )
      })

      const plusBtn = container?.querySelector(
        'button[aria-label="Increase Price Adjustment by 5%"]'
      ) as HTMLButtonElement
      expect(plusBtn).not.toBeNull()

      await act(async () => {
        plusBtn.click()
      })
      expect(assumptions.priceDelta).toBe(0.05)
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Scenario Management & Lifecycle Workflows
  // ───────────────────────────────────────────────────────────────────────────
  describe("Scenario Management Workflows", () => {
    it("creates a new scenario and selects it", async () => {
      const newCreatedScenario: DecisionScenarioWithCalculations = {
        id: "scen-new",
        business_id: "biz-01",
        name: "Holiday Promotion",
        description: "Special seasonal promotion",
        baseline_period: "trailing_30d",
        baseline_snapshot: mockSnapshot,
        assumptions: defaultAssumptions,
        model_version: "1.0.0",
        created_by: "user-01",
        created_at: "2026-10-31T02:00:00Z",
        updated_at: "2026-10-31T02:00:00Z",
        calculation: calculateScenario(mockBaseline, defaultAssumptions),
      }

      vi.mocked(actions.createScenario).mockResolvedValueOnce({
        success: true,
        data: newCreatedScenario,
      })

      await act(async () => {
        getRoot().render(<SimulatorView initialScenarios={[sampleScenario]} />)
      })

      // Click "New" scenario button
      const newBtn = container?.querySelector(
        'button[aria-label="Create new scenario"]'
      ) as HTMLButtonElement
      await act(async () => {
        newBtn.click()
      })

      // Fill in scenario name input
      const nameInput = container?.querySelector(
        'input[placeholder="e.g. Q4 Price Increase"]'
      ) as HTMLInputElement
      expect(nameInput).not.toBeNull()

      await act(async () => {
        setInputValue(nameInput, "Holiday Promotion")
      })

      // Submit form
      const submitBtn = container?.querySelector(
        'button[type="submit"]'
      ) as HTMLButtonElement
      expect(submitBtn).not.toBeNull()
      await act(async () => {
        submitBtn.click()
      })

      await flushTransitions()

      expect(actions.createScenario).toHaveBeenCalledWith({
        name: "Holiday Promotion",
        description: undefined,
      })

      // Verify the new scenario is active in header
      expect(container?.textContent).toContain("Holiday Promotion")
    })

    it("renames an existing scenario", async () => {
      const renamedScenario: DecisionScenarioWithCalculations = {
        ...sampleScenario,
        name: "Renamed Base Model",
      }

      vi.mocked(actions.updateScenario).mockResolvedValueOnce({
        success: true,
        data: renamedScenario,
      })

      await act(async () => {
        getRoot().render(<SimulatorView initialScenarios={[sampleScenario]} />)
      })

      // Click rename icon
      const renameBtn = container?.querySelector(
        `button[aria-label="Rename ${sampleScenario.name}"]`
      ) as HTMLButtonElement
      expect(renameBtn).not.toBeNull()

      await act(async () => {
        renameBtn.click()
      })

      // Edit input
      const renameInput = container?.querySelector(
        'input[type="text"][value="Base Scenario"]'
      ) as HTMLInputElement
      expect(renameInput).not.toBeNull()

      await act(async () => {
        setInputValue(renameInput, "Renamed Base Model")
      })

      // Save rename
      const saveRenameBtn = container?.querySelector(
        'button[aria-label="Save name"]'
      ) as HTMLButtonElement
      await act(async () => {
        saveRenameBtn.click()
      })

      await flushTransitions()

      expect(actions.updateScenario).toHaveBeenCalledWith({
        id: sampleScenario.id,
        name: "Renamed Base Model",
      })
    })

    it("duplicates a scenario with independent record", async () => {
      const duplicatedScenario: DecisionScenarioWithCalculations = {
        ...sampleScenario,
        id: "scen-01-copy",
        name: "Base Scenario (Copy)",
        created_at: "2026-10-31T03:00:00Z",
      }

      vi.mocked(actions.duplicateScenario).mockResolvedValueOnce({
        success: true,
        data: duplicatedScenario,
      })

      await act(async () => {
        getRoot().render(<SimulatorView initialScenarios={[sampleScenario]} />)
      })

      const dupBtn = container?.querySelector(
        `button[aria-label="Duplicate ${sampleScenario.name}"]`
      ) as HTMLButtonElement
      expect(dupBtn).not.toBeNull()

      await act(async () => {
        dupBtn.click()
      })

      await flushTransitions()

      expect(actions.duplicateScenario).toHaveBeenCalledWith({
        sourceScenarioId: sampleScenario.id,
      })

      expect(container?.textContent).toContain("Base Scenario (Copy)")
    })

    it("prompts confirmation on deletion and cancels without modifying", async () => {
      await act(async () => {
        getRoot().render(<SimulatorView initialScenarios={[sampleScenario]} />)
      })

      const deleteIconBtn = container?.querySelector(
        `button[aria-label="Delete ${sampleScenario.name}"]`
      ) as HTMLButtonElement
      expect(deleteIconBtn).not.toBeNull()

      // Click delete icon -> shows confirmation prompt
      await act(async () => {
        deleteIconBtn.click()
      })

      expect(container?.textContent).toContain("Delete scenario?")

      // Click Cancel
      const cancelBtn = container?.querySelector(
        'button[aria-label="Cancel deletion"]'
      ) as HTMLButtonElement
      expect(cancelBtn).not.toBeNull()

      await act(async () => {
        cancelBtn.click()
      })

      expect(actions.deleteScenario).not.toHaveBeenCalled()
      expect(container?.textContent).toContain("Base Scenario")
    })

    it("deletes a scenario when confirmed", async () => {
      vi.mocked(actions.deleteScenario).mockResolvedValueOnce({
        success: true,
        data: { id: sampleScenario.id },
      })

      await act(async () => {
        getRoot().render(
          <SimulatorView initialScenarios={[sampleScenario, secondScenario]} />
        )
      })

      const deleteIconBtn = container?.querySelector(
        `button[aria-label="Delete ${sampleScenario.name}"]`
      ) as HTMLButtonElement

      await act(async () => {
        deleteIconBtn.click()
      })

      const confirmBtn = container?.querySelector(
        `button[aria-label="Confirm deleting ${sampleScenario.name}"]`
      ) as HTMLButtonElement
      expect(confirmBtn).not.toBeNull()

      await act(async () => {
        confirmBtn.click()
      })

      await flushTransitions()

      expect(actions.deleteScenario).toHaveBeenCalledWith(sampleScenario.id)
      // Second scenario should now be active
      expect(container?.textContent).toContain("Expansion Plan")
    })

    it("handles switching scenarios with unsaved changes and user confirmation", async () => {
      await act(async () => {
        getRoot().render(
          <SimulatorView initialScenarios={[sampleScenario, secondScenario]} />
        )
      })

      // Change price on sampleScenario to make it dirty
      const priceSlider = container?.querySelector(
        'input[aria-label="Price Adjustment slider"]'
      ) as HTMLInputElement
      await act(async () => {
        setInputValue(priceSlider, "15")
      })

      expect(container?.textContent).toContain("Unsaved Changes")

      // Attempt switch with confirm = false (user cancels)
      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValueOnce(false)

      const secondScenarioBtn = container?.querySelector(
        `button[aria-label="Select scenario ${secondScenario.name}"]`
      ) as HTMLButtonElement

      await act(async () => {
        secondScenarioBtn.click()
      })

      expect(confirmSpy).toHaveBeenCalled()
      // Draft remains on sampleScenario with unsaved changes
      expect(container?.textContent).toContain("Unsaved Changes")
      expect(
        container
          ?.querySelector('input[aria-label="Price Adjustment percentage"]')
          ?.getAttribute("value")
      ).toBe("15")

      // Now switch with confirm = true (user discards)
      confirmSpy.mockReturnValueOnce(true)

      await act(async () => {
        secondScenarioBtn.click()
      })

      // Switched to secondScenario
      expect(container?.textContent).not.toContain("Unsaved Changes")
      expect(
        container
          ?.querySelector('input[aria-label="Price Adjustment percentage"]')
          ?.getAttribute("value")
      ).toBe("10")
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Persistence & Server Action Contracts
  // ───────────────────────────────────────────────────────────────────────────
  describe("Persistence & Server Action Contracts", () => {
    it("submits only approved assumption fields and no client calculation totals", async () => {
      const updatedScenario: DecisionScenarioWithCalculations = {
        ...sampleScenario,
        assumptions: {
          priceDelta: 0.1,
          volumeDelta: 0,
          unitCostDelta: 0,
          expenseDelta: 0,
        },
      }

      vi.mocked(actions.updateScenario).mockResolvedValueOnce({
        success: true,
        data: updatedScenario,
      })

      await act(async () => {
        getRoot().render(<SimulatorView initialScenarios={[sampleScenario]} />)
      })

      // Adjust price to 10%
      const priceSlider = container?.querySelector(
        'input[aria-label="Price Adjustment slider"]'
      ) as HTMLInputElement
      await act(async () => {
        setInputValue(priceSlider, "10")
      })

      const saveBtn = container?.querySelector(
        'button[aria-label="Save scenario assumptions"]'
      ) as HTMLButtonElement
      expect(saveBtn.disabled).toBe(false)

      await act(async () => {
        saveBtn.click()
      })

      await flushTransitions()

      expect(actions.updateScenario).toHaveBeenCalledWith({
        id: sampleScenario.id,
        assumptions: {
          priceDelta: 0.1,
          volumeDelta: 0,
          unitCostDelta: 0,
          expenseDelta: 0,
        },
      })

      // Ensure no calculated outputs were included in the update payload
      const callArg = vi.mocked(actions.updateScenario).mock.calls[0][0]
      expect(callArg).not.toHaveProperty("projectedGrossSales")
      expect(callArg).not.toHaveProperty("projectedNetSales")
      expect(callArg).not.toHaveProperty("projectedOperatingProfit")
    })

    it("preserves unsaved draft state if the server save fails", async () => {
      vi.mocked(actions.updateScenario).mockResolvedValueOnce({
        success: false,
        error: "Network connection refused.",
      })

      await act(async () => {
        getRoot().render(<SimulatorView initialScenarios={[sampleScenario]} />)
      })

      // Adjust price to 20%
      const priceSlider = container?.querySelector(
        'input[aria-label="Price Adjustment slider"]'
      ) as HTMLInputElement
      await act(async () => {
        setInputValue(priceSlider, "20")
      })

      const saveBtn = container?.querySelector(
        'button[aria-label="Save scenario assumptions"]'
      ) as HTMLButtonElement

      await act(async () => {
        saveBtn.click()
      })

      await flushTransitions()

      // Error message is displayed in alert
      expect(container?.textContent).toContain("Network connection refused.")
      // Unsaved changes are preserved, draft value still 20%
      const priceInput = container?.querySelector(
        'input[aria-label="Price Adjustment percentage"]'
      ) as HTMLInputElement
      expect(priceInput.value).toBe("20")
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Financial Calculations & Availability States
  // ───────────────────────────────────────────────────────────────────────────
  describe("Financial Results & Availability States", () => {
    it("distinguishes genuine zero from unavailable metrics", async () => {
      const zeroBaseline: ScenarioBaselineInput = {
        grossSales: 0,
        returns: 0,
        unitsSold: 0,
        operatingExpenses: 0,
        currencyCode: "USD",
        products: [],
      }

      const zeroCalc = calculateScenario(zeroBaseline, defaultAssumptions)

      await act(async () => {
        getRoot().render(
          <ProjectionResults
            calculation={zeroCalc}
            snapshot={{
              ...mockSnapshot,
              baseline: zeroBaseline,
            }}
            currencyCode="USD"
          />
        )
      })

      // Net sales should display as formatted zero, NOT "Unavailable"
      expect(container?.textContent).toContain("USD 0.00")
      expect(container?.textContent).toContain("Projected Net Sales")
    })

    it("renders negative operating profit when expenses exceed gross profit", async () => {
      const unprofitableBaseline: ScenarioBaselineInput = {
        grossSales: 10000,
        returns: 0,
        unitsSold: 100,
        operatingExpenses: 25000, // OpEx > Gross Sales
        currencyCode: "USD",
        products: [
          {
            productId: "p1",
            productName: "High Cost Item",
            baselineUnitsSold: 100,
            currentProductUnitCost: 50,
            currentStock: 200,
          },
        ],
      }

      const lossCalc = calculateScenario(unprofitableBaseline, defaultAssumptions)

      await act(async () => {
        getRoot().render(
          <ProjectionResults
            calculation={lossCalc}
            snapshot={{
              ...mockSnapshot,
              baseline: unprofitableBaseline,
            }}
            currencyCode="USD"
          />
        )
      })

      // Operating Profit = Net Sales (10k) - COGS (5k) - OpEx (25k) = -20k
      expect(container?.textContent).toContain("-USD 20,000.00")
    })

    it("displays Undefined for margin percentages when projected net sales is zero", async () => {
      const zeroSalesBaseline: ScenarioBaselineInput = {
        grossSales: 0,
        returns: 0,
        unitsSold: 0,
        operatingExpenses: 5000,
        currencyCode: "USD",
        products: [],
      }

      const calc = calculateScenario(zeroSalesBaseline, defaultAssumptions)

      await act(async () => {
        getRoot().render(
          <ProjectionResults
            calculation={calc}
            snapshot={{
              ...mockSnapshot,
              baseline: zeroSalesBaseline,
            }}
            currencyCode="USD"
          />
        )
      })

      expect(container?.textContent).toContain("Undefined")
      expect(container?.textContent).toContain(
        "Gross margin is undefined when projected net sales is zero."
      )
    })

    it("verifies inventory feasibility complete coverage with shortfall and feasible lines", async () => {
      const calc = calculateScenario(mockBaseline, {
        priceDelta: 0,
        volumeDelta: 0.1, // +10% volume: p2 baseline 400 * 1.1 = 440 > stock 350 -> shortfall 90!
        unitCostDelta: 0,
        expenseDelta: 0,
      })

      await act(async () => {
        getRoot().render(
          <ProjectionResults
            calculation={calc}
            snapshot={mockSnapshot}
            currencyCode="USD"
          />
        )
      })

      expect(container?.textContent).toContain("Complete Coverage")
      expect(container?.textContent).toContain("Product A")
      expect(container?.textContent).toContain("Product B")
      expect(container?.textContent).toContain("Stockout Risk")
      expect(container?.textContent).toContain("90 units")
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Runtime Resilience & Server-Rendered Hydration
  // ───────────────────────────────────────────────────────────────────────────
  describe("Runtime Resilience & Server-Rendered Hydration", () => {
    it("hydrates server-rendered markup without recoverable errors or hydration warnings", async () => {
      // 1. Generate server-rendered HTML string
      const serverHtml = renderToString(
        <SimulatorView initialScenarios={[sampleScenario, secondScenario]} />
      )
      expect(serverHtml).toContain("Decision Simulator")
      expect(serverHtml).toContain("Base Scenario")
      expect(serverHtml).toContain("Expansion Plan")

      // 2. Prepare container with server HTML
      if (container) {
        container.innerHTML = serverHtml
      }

      const recoverableErrors: Array<{ error: unknown; errorInfo: unknown }> = []
      const consoleErrors: string[] = []
      const consoleWarns: string[] = []

      const originalError = console.error
      const originalWarn = console.warn
      console.error = (...args: unknown[]) => {
        consoleErrors.push(args.map(String).join(" "))
        originalError(...args)
      }
      console.warn = (...args: unknown[]) => {
        consoleWarns.push(args.map(String).join(" "))
        originalWarn(...args)
      }

      // 3. Hydrate the pre-rendered HTML using hydrateRoot
      let hydratedRoot: Root | null = null
      try {
        await act(async () => {
          if (container) {
            hydratedRoot = hydrateRoot(
              container,
              <SimulatorView initialScenarios={[sampleScenario, secondScenario]} />,
              {
                onRecoverableError(error, errorInfo) {
                  recoverableErrors.push({ error, errorInfo })
                },
              }
            )
          }
        })

        // 4. Verify no recoverable hydration errors occurred
        expect(recoverableErrors).toHaveLength(0)

        // Verify no React hydration mismatch warnings were logged
        const hydrationMismatchErrors = consoleErrors.filter(
          (msg) =>
            msg.includes("Hydration failed") ||
            msg.includes("did not match") ||
            msg.includes("Expected server HTML")
        )
        expect(hydrationMismatchErrors).toHaveLength(0)

        // 5. Confirm markup and state consistency post-hydration
        expect(container?.textContent).toContain("Decision Simulator")
        expect(container?.textContent).toContain("Base Scenario")
        expect(container?.textContent).toContain("Expansion Plan")
        expect(container?.textContent).toContain("USD 100,000.00") // Projected Gross Sales

        const priceInput = container?.querySelector(
          'input[aria-label="Price Adjustment percentage"]'
        ) as HTMLInputElement
        expect(priceInput).not.toBeNull()
        expect(priceInput.value).toBe("0")

        // 6. Verify interactive controls work post-hydration
        const plusBtn = container?.querySelector(
          'button[aria-label="Increase Price Adjustment by 5%"]'
        ) as HTMLButtonElement
        expect(plusBtn).not.toBeNull()

        await act(async () => {
          plusBtn.click()
        })

        // Recalculates dynamically post-hydration: 100k * 1.05 = 105k
        expect(priceInput.value).toBe("5")
        expect(container?.textContent).toContain("USD 105,000.00")
        expect(container?.textContent).toContain("Unsaved Changes")

        // 7. Verify unmounting cleans up without errors
        await act(async () => {
          hydratedRoot?.unmount()
          hydratedRoot = null
        })

        expect(container?.innerHTML).toBe("")
      } finally {
        console.error = originalError
        console.warn = originalWarn
        if (hydratedRoot) {
          await act(async () => {
            ;(hydratedRoot as Root).unmount()
          })
        }
      }
    })

    it("hydrates empty workspace markup without recoverable errors and supports creation", async () => {
      const serverHtml = renderToString(<SimulatorView initialScenarios={[]} />)
      expect(serverHtml).toContain("No Scenario Selected")

      if (container) {
        container.innerHTML = serverHtml
      }

      const recoverableErrors: unknown[] = []
      let hydratedRoot: Root | null = null

      try {
        await act(async () => {
          if (container) {
            hydratedRoot = hydrateRoot(
              container,
              <SimulatorView initialScenarios={[]} />,
              {
                onRecoverableError(error, errorInfo) {
                  recoverableErrors.push({ error, errorInfo })
                },
              }
            )
          }
        })

        expect(recoverableErrors).toHaveLength(0)
        expect(container?.textContent).toContain("No Scenario Selected")
        expect(container?.textContent).toContain("Create First Scenario")

        await act(async () => {
          hydratedRoot?.unmount()
          hydratedRoot = null
        })
      } finally {
        if (hydratedRoot) {
          await act(async () => {
            ;(hydratedRoot as Root).unmount()
          })
        }
      }
    })

    it("hydrates server error state markup without recoverable errors", async () => {
      const serverHtml = renderToString(
        <SimulatorView
          initialScenarios={[]}
          initialError="BUSINESS_REQUIRED: Onboarding incomplete."
        />
      )
      expect(serverHtml).toContain("BUSINESS_REQUIRED: Onboarding incomplete.")

      if (container) {
        container.innerHTML = serverHtml
      }

      const recoverableErrors: unknown[] = []
      let hydratedRoot: Root | null = null

      try {
        await act(async () => {
          if (container) {
            hydratedRoot = hydrateRoot(
              container,
              <SimulatorView
                initialScenarios={[]}
                initialError="BUSINESS_REQUIRED: Onboarding incomplete."
              />,
              {
                onRecoverableError(error, errorInfo) {
                  recoverableErrors.push({ error, errorInfo })
                },
              }
            )
          }
        })

        expect(recoverableErrors).toHaveLength(0)
        expect(container?.textContent).toContain("BUSINESS_REQUIRED: Onboarding incomplete.")

        await act(async () => {
          hydratedRoot?.unmount()
          hydratedRoot = null
        })
      } finally {
        if (hydratedRoot) {
          await act(async () => {
            ;(hydratedRoot as Root).unmount()
          })
        }
      }
    })
  })
})
