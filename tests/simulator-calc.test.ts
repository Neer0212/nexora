/**
 * Unit Tests for Nexora Phase 3D.2 Deterministic Scenario Calculation Engine
 *
 * Verifies all 16 required test scenarios:
 * 1. All adjustments at zero reproduce the baseline
 * 2. Price affects gross sales, not units sold
 * 3. Volume affects gross sales, returns, units and COGS
 * 4. Unit-cost adjustment affects COGS only
 * 5. Expense adjustment affects OpEx only
 * 6. Combined adjustments and reconciliation
 * 7. Genuine zero values
 * 8. Unavailable and insufficient data
 * 9. Missing product costs and incomplete cost coverage
 * 10. Zero net sales and undefined margins
 * 11. Negative operating profit
 * 12. Boundary values at -50% and +50%
 * 13. Invalid and non-finite input
 * 14. Product-level inventory shortfalls
 * 15. No mutation of input data
 * 16. Deterministic results for identical inputs
 */

import { describe, it, expect } from "vitest"
import {
  calculateScenario,
  roundCurrency,
  roundUnits,
  SIMULATOR_MODEL_VERSION,
  SIMULATOR_MODEL_NAME,
  type ScenarioBaselineInput,
  type ScenarioAssumptions,
} from "../src/lib/simulator-calc"

describe("Phase 3D.2 — Scenario Calculation Engine", () => {
  const standardBaseline: ScenarioBaselineInput = {
    grossSales: 100000,
    returns: 5000,
    unitsSold: 2000,
    operatingExpenses: 25000,
    currencyCode: "USD",
    products: [
      {
        productId: "p1",
        productName: "Product Alpha",
        baselineUnitsSold: 1200,
        currentProductUnitCost: 20, // 1200 * 20 = 24,000
        currentStock: 1500,
      },
      {
        productId: "p2",
        productName: "Product Beta",
        baselineUnitsSold: 800,
        currentProductUnitCost: 25, // 800 * 25 = 20,000
        currentStock: 700, // stock shortfall potential
      },
    ],
  }

  // 1. All adjustments at zero reproduce baseline
  it("1. reproduces baseline figures exactly when all adjustments are zero", () => {
    const result = calculateScenario(standardBaseline, {
      priceDelta: 0,
      volumeDelta: 0,
      unitCostDelta: 0,
      expenseDelta: 0,
    })

    expect(result.metadata.modelVersion).toBe(SIMULATOR_MODEL_VERSION)
    expect(result.metadata.modelName).toBe(SIMULATOR_MODEL_NAME)
    expect(result.metadata.currencyCode).toBe("USD")

    // Baseline assertions
    expect(result.baseline.grossSales).toEqual({ status: "available", value: 100000 })
    expect(result.baseline.returns).toEqual({ status: "available", value: 5000 })
    expect(result.baseline.netSales).toEqual({ status: "available", value: 95000 })
    expect(result.baseline.unitsSold).toEqual({ status: "available", value: 2000 })
    expect(result.baseline.estimatedCOGS).toEqual({ status: "available", value: 44000 })
    expect(result.baseline.grossProfit).toEqual({ status: "available", value: 51000 }) // 95000 - 44000
    expect(result.baseline.operatingExpenses).toEqual({ status: "available", value: 25000 })
    expect(result.baseline.operatingProfit).toEqual({ status: "available", value: 26000 }) // 51000 - 25000
    expect(result.baseline.grossMarginPercent).toEqual({ status: "available", value: 53.68 }) // (51000 / 95000) * 100 = 53.684...
    expect(result.baseline.operatingMarginPercent).toEqual({ status: "available", value: 27.37 }) // (26000 / 95000) * 100 = 27.368...

    // Projected equals baseline
    expect(result.projected.grossSales.value).toBe(100000)
    expect(result.projected.returns.value).toBe(5000)
    expect(result.projected.netSales.value).toBe(95000)
    expect(result.projected.unitsSold.value).toBe(2000)
    expect(result.projected.estimatedCOGS.value).toBe(44000)
    expect(result.projected.grossProfit.value).toBe(51000)
    expect(result.projected.operatingExpenses.value).toBe(25000)
    expect(result.projected.operatingProfit.value).toBe(26000)
    expect(result.projected.grossMarginPercent.value).toBe(53.68)
    expect(result.projected.operatingMarginPercent.value).toBe(27.37)

    // Deltas are all 0
    expect(result.deltas.grossSales.value).toBe(0)
    expect(result.deltas.netSales.value).toBe(0)
    expect(result.deltas.unitsSold.value).toBe(0)
    expect(result.deltas.estimatedCOGS.value).toBe(0)
    expect(result.deltas.operatingProfit.value).toBe(0)
    expect(result.deltas.grossMarginPercentagePoints.value).toBe(0)
    expect(result.deltas.operatingMarginPercentagePoints.value).toBe(0)
  })

  // 2. Price affects gross sales, not units sold
  it("2. price adjustment affects gross sales and margins, but leaves units sold unchanged", () => {
    const result = calculateScenario(standardBaseline, {
      priceDelta: 0.10, // +10% price increase
      volumeDelta: 0,
      unitCostDelta: 0,
      expenseDelta: 0,
    })

    // Gross sales increases by exactly 10%: 100,000 * 1.10 = 110,000
    expect(result.projected.grossSales.value).toBe(110000)
    expect(result.deltas.grossSales.value).toBe(10000)

    // Returns remain unchanged at 5000 because volume did not change
    expect(result.projected.returns.value).toBe(5000)

    // Net sales: 110,000 - 5,000 = 105,000
    expect(result.projected.netSales.value).toBe(105000)

    // Units sold strictly unchanged: 2000
    expect(result.projected.unitsSold.value).toBe(2000)
    expect(result.deltas.unitsSold.value).toBe(0)

    // COGS unchanged: 44,000
    expect(result.projected.estimatedCOGS.value).toBe(44000)

    // Gross profit increases by exactly the net revenue gain: 105,000 - 44,000 = 61,000
    expect(result.projected.grossProfit.value).toBe(61000)
    expect(result.deltas.grossProfit.value).toBe(10000)

    // Gross margin increases: (61000 / 105000) * 100 = 58.10%
    expect(result.projected.grossMarginPercent.value).toBe(58.1)
  })

  // 3. Volume affects gross sales, returns, units and COGS
  it("3. volume adjustment scales gross sales, returns, units sold, and COGS proportionally", () => {
    const result = calculateScenario(standardBaseline, {
      priceDelta: 0,
      volumeDelta: 0.20, // +20% volume growth
      unitCostDelta: 0,
      expenseDelta: 0,
    })

    // Gross sales: 100,000 * 1.20 = 120,000
    expect(result.projected.grossSales.value).toBe(120000)

    // Returns scale with volume: 5,000 * 1.20 = 6,000
    expect(result.projected.returns.value).toBe(6000)

    // Net sales: 120,000 - 6,000 = 114,000
    expect(result.projected.netSales.value).toBe(114000)

    // Units sold scale: 2,000 * 1.20 = 2,400
    expect(result.projected.unitsSold.value).toBe(2400)
    expect(result.deltas.unitsSold.value).toBe(400)

    // COGS scales with volume: 44,000 * 1.20 = 52,800
    expect(result.projected.estimatedCOGS.value).toBe(52800)
    expect(result.deltas.estimatedCOGS.value).toBe(8800)

    // Operating expenses stay flat at 25,000
    expect(result.projected.operatingExpenses.value).toBe(25000)

    // Gross profit: 114,000 - 52,800 = 61,200
    expect(result.projected.grossProfit.value).toBe(61200)

    // Operating profit: 61,200 - 25,000 = 36,200
    expect(result.projected.operatingProfit.value).toBe(36200)
  })

  // 4. Unit-cost adjustment affects COGS only
  it("4. unit-cost adjustment affects COGS and gross/operating profit, leaving sales and OpEx intact", () => {
    const result = calculateScenario(standardBaseline, {
      priceDelta: 0,
      volumeDelta: 0,
      unitCostDelta: 0.15, // +15% supplier cost inflation
      expenseDelta: 0,
    })

    // Sales metrics unchanged
    expect(result.projected.grossSales.value).toBe(100000)
    expect(result.projected.netSales.value).toBe(95000)
    expect(result.projected.unitsSold.value).toBe(2000)

    // COGS increases by 15%: 44,000 * 1.15 = 50,600
    expect(result.projected.estimatedCOGS.value).toBe(50600)
    expect(result.deltas.estimatedCOGS.value).toBe(6600)

    // Gross profit decreases: 95,000 - 50,600 = 44,400
    expect(result.projected.grossProfit.value).toBe(44400)
    expect(result.deltas.grossProfit.value).toBe(-6600)

    // OpEx unchanged
    expect(result.projected.operatingExpenses.value).toBe(25000)

    // Operating profit decreases by exactly the COGS increase: 26,000 - 6,600 = 19,400
    expect(result.projected.operatingProfit.value).toBe(19400)
    expect(result.deltas.operatingProfit.value).toBe(-6600)
  })

  // 5. Expense adjustment affects OpEx only
  it("5. expense adjustment alters operating expenses and operating profit without touching gross profit", () => {
    const result = calculateScenario(standardBaseline, {
      priceDelta: 0,
      volumeDelta: 0,
      unitCostDelta: 0,
      expenseDelta: -0.10, // -10% OpEx cost cutting
    })

    // Gross profit unchanged
    expect(result.projected.grossProfit.value).toBe(51000)

    // OpEx drops by 10%: 25,000 * 0.90 = 22,500
    expect(result.projected.operatingExpenses.value).toBe(22500)
    expect(result.deltas.operatingExpenses.value).toBe(-2500)

    // Operating profit increases: 51,000 - 22,500 = 28,500
    expect(result.projected.operatingProfit.value).toBe(28500)
    expect(result.deltas.operatingProfit.value).toBe(2500)
  })

  // 6. Combined adjustments and reconciliation
  it("6. correctly compounds multiple simultaneous adjustments and reconciles all financial lines", () => {
    const result = calculateScenario(standardBaseline, {
      priceDelta: 0.05,    // +5% price
      volumeDelta: -0.10,  // -10% volume
      unitCostDelta: 0.04, // +4% supplier cost
      expenseDelta: -0.05, // -5% expenses
    })

    // Projected gross sales: 100,000 * (1 + 0.05) * (1 - 0.10) = 100,000 * 1.05 * 0.90 = 94,500
    expect(result.projected.grossSales.value).toBe(94500)

    // Projected returns: 5,000 * 0.90 = 4,500
    expect(result.projected.returns.value).toBe(4500)

    // Projected net sales: 94,500 - 4,500 = 90,000
    expect(result.projected.netSales.value).toBe(90000)

    // Projected units: 2,000 * 0.90 = 1,800
    expect(result.projected.unitsSold.value).toBe(1800)

    // Projected COGS: 44,000 * 0.90 * 1.04 = 41,184
    expect(result.projected.estimatedCOGS.value).toBe(41184)

    // Projected Gross profit: 90,000 - 41,184 = 48,816
    expect(result.projected.grossProfit.value).toBe(48816)

    // Projected OpEx: 25,000 * 0.95 = 23,750
    expect(result.projected.operatingExpenses.value).toBe(23750)

    // Projected Operating profit: 48,816 - 23,750 = 25,066
    expect(result.projected.operatingProfit.value).toBe(25066)

    // Gross margin: (48,816 / 90,000) * 100 = 54.24%
    expect(result.projected.grossMarginPercent.value).toBe(54.24)

    // Operating margin: (25,066 / 90,000) * 100 = 27.85%
    expect(result.projected.operatingMarginPercent.value).toBe(27.85)

    // Deltas reconciliation
    expect(result.deltas.netSales.value).toBe(roundCurrency(90000 - 95000)) // -5,000
    expect(result.deltas.operatingProfit.value).toBe(roundCurrency(25066 - 26000)) // -934
  })

  // 7. Genuine zero values
  it("7. handles genuine zero values correctly across sales, returns, and expenses without treating zero as missing", () => {
    const zeroBaseline: ScenarioBaselineInput = {
      grossSales: 0,
      returns: 0,
      unitsSold: 0,
      operatingExpenses: 0,
      products: [],
    }

    const result = calculateScenario(zeroBaseline, {
      priceDelta: 0.10,
      volumeDelta: 0.10,
      unitCostDelta: 0.10,
      expenseDelta: 0.10,
    })

    // Gross sales, returns, net sales, units are available 0
    expect(result.baseline.grossSales).toEqual({ status: "available", value: 0 })
    expect(result.baseline.returns).toEqual({ status: "available", value: 0 })
    expect(result.baseline.netSales).toEqual({ status: "available", value: 0 })
    expect(result.baseline.unitsSold).toEqual({ status: "available", value: 0 })
    expect(result.baseline.estimatedCOGS).toEqual({ status: "available", value: 0 })
    expect(result.baseline.grossProfit).toEqual({ status: "available", value: 0 })
    expect(result.baseline.operatingExpenses).toEqual({ status: "available", value: 0 })
    expect(result.baseline.operatingProfit).toEqual({ status: "available", value: 0 })

    // Margins must be undefined when net sales is 0 (division by zero)
    expect(result.baseline.grossMarginPercent.status).toBe("undefined")
    expect(result.baseline.operatingMarginPercent.status).toBe("undefined")

    expect(result.projected.grossSales.value).toBe(0)
    expect(result.projected.netSales.value).toBe(0)
    expect(result.projected.estimatedCOGS.value).toBe(0)
    expect(result.projected.grossProfit.value).toBe(0)
    expect(result.projected.operatingProfit.value).toBe(0)
    expect(result.projected.grossMarginPercent.status).toBe("undefined")
    expect(result.projected.operatingMarginPercent.status).toBe("undefined")
  })

  // 8. Unavailable and insufficient data
  it("8. explicitly represents unavailable operating expenses and propagates availability down the chain", () => {
    const noOpExBaseline: ScenarioBaselineInput = {
      grossSales: 50000,
      returns: 1000,
      unitsSold: 500,
      operatingExpenses: null, // Disconnected/unavailable
      products: [
        {
          productId: "p1",
          productName: "Item 1",
          baselineUnitsSold: 500,
          currentProductUnitCost: 40,
        },
      ],
    }

    const result = calculateScenario(noOpExBaseline, {
      priceDelta: 0.05,
    })

    // Gross profit is available
    expect(result.baseline.grossProfit.status).toBe("available")
    expect(result.projected.grossProfit.status).toBe("available")

    // OpEx is unavailable
    expect(result.baseline.operatingExpenses.status).toBe("unavailable")
    expect(result.projected.operatingExpenses.status).toBe("unavailable")

    // Operating profit must be unavailable because OpEx is unavailable
    expect(result.baseline.operatingProfit.status).toBe("unavailable")
    expect(result.projected.operatingProfit.status).toBe("unavailable")
    expect(result.projected.operatingMarginPercent.status).toBe("unavailable")

    // Delta for OpEx and Operating Profit must be unavailable
    expect(result.deltas.operatingExpenses.status).toBe("unavailable")
    expect(result.deltas.operatingProfit.status).toBe("unavailable")
  })

  // 9. Missing product costs and incomplete cost coverage
  it("9. marks COGS as insufficient_evidence if any sold product lacks unit cost or product sales don't cover total units", () => {
    // Case A: Missing unit cost on a sold product
    const missingCostBaseline: ScenarioBaselineInput = {
      grossSales: 50000,
      returns: 0,
      unitsSold: 500,
      products: [
        {
          productId: "p1",
          productName: "Product Alpha",
          baselineUnitsSold: 300,
          currentProductUnitCost: 20,
        },
        {
          productId: "p2",
          productName: "Product Beta",
          baselineUnitsSold: 200,
          currentProductUnitCost: null, // Missing cost!
        },
      ],
    }

    const resultA = calculateScenario(missingCostBaseline)
    expect(resultA.baseline.estimatedCOGS.status).toBe("insufficient_evidence")
    expect(resultA.baseline.estimatedCOGS.reason).toContain("Product Beta")
    expect(resultA.baseline.grossProfit.status).toBe("unavailable")
    expect(resultA.projected.estimatedCOGS.status).toBe("insufficient_evidence")
    expect(resultA.projected.grossProfit.status).toBe("unavailable")

    // Case B: Incomplete product sales coverage (product records sum to 300, but unitsSold is 500)
    const partialCoverageBaseline: ScenarioBaselineInput = {
      grossSales: 50000,
      returns: 0,
      unitsSold: 500,
      products: [
        {
          productId: "p1",
          productName: "Product Alpha",
          baselineUnitsSold: 300,
          currentProductUnitCost: 20,
        },
      ],
    }

    const resultB = calculateScenario(partialCoverageBaseline)
    expect(resultB.baseline.estimatedCOGS.status).toBe("insufficient_evidence")
    expect(resultB.baseline.estimatedCOGS.reason).toContain("does not fully cover")
  })

  // 10. Zero net sales and undefined margins
  it("10. handles scenario where 100% of sales are returned resulting in zero net sales and undefined margins", () => {
    const fullReturnBaseline: ScenarioBaselineInput = {
      grossSales: 20000,
      returns: 20000, // Net sales = 0
      unitsSold: 100,
      operatingExpenses: 5000,
      products: [
        {
          productId: "p1",
          productName: "Item",
          baselineUnitsSold: 100,
          currentProductUnitCost: 50,
        },
      ],
    }

    const result = calculateScenario(fullReturnBaseline)

    expect(result.baseline.netSales.value).toBe(0)
    expect(result.projected.netSales.value).toBe(0)

    // Gross profit is 0 - 5,000 = -5,000
    expect(result.baseline.grossProfit.value).toBe(-5000)

    // Margins must be undefined calculation, not NaN or Infinity!
    expect(result.baseline.grossMarginPercent.status).toBe("undefined")
    expect(result.baseline.grossMarginPercent.reason).toContain("net sales is zero")
    expect(result.baseline.operatingMarginPercent.status).toBe("undefined")
    expect(result.projected.grossMarginPercent.status).toBe("undefined")
    expect(result.projected.operatingMarginPercent.status).toBe("undefined")
  })

  // 11. Negative operating profit
  it("11. accurately calculates negative operating profit (operating loss) when costs exceed revenue", () => {
    const lossBaseline: ScenarioBaselineInput = {
      grossSales: 40000,
      returns: 2000,
      unitsSold: 1000,
      operatingExpenses: 25000,
      products: [
        {
          productId: "p1",
          productName: "Item",
          baselineUnitsSold: 1000,
          currentProductUnitCost: 30, // 30,000 COGS
        },
      ],
    }

    const result = calculateScenario(lossBaseline, {
      unitCostDelta: 0.10, // COGS becomes 33,000
    })

    // Net sales: 38,000
    // COGS: 33,000
    // Gross profit: 38,000 - 33,000 = 5,000
    // OpEx: 25,000
    // Operating profit: 5,000 - 25,000 = -20,000 (Loss)
    expect(result.projected.operatingProfit.value).toBe(-20000)
    expect(result.projected.operatingProfit.status).toBe("available")

    // Operating margin: (-20,000 / 38,000) * 100 = -52.63%
    expect(result.projected.operatingMarginPercent.value).toBe(-52.63)
    expect(result.projected.operatingMarginPercent.status).toBe("available")
  })

  // 12. Boundary values at -50% and +50%
  it("12. executes cleanly at extreme boundary adjustments (-50% and +50%) without arithmetic anomalies", () => {
    const minResult = calculateScenario(standardBaseline, {
      priceDelta: -0.50,
      volumeDelta: -0.50,
      unitCostDelta: -0.50,
      expenseDelta: -0.50,
    })

    // Gross sales: 100,000 * 0.50 * 0.50 = 25,000
    expect(minResult.projected.grossSales.value).toBe(25000)
    // Returns: 5,000 * 0.50 = 2,500
    expect(minResult.projected.returns.value).toBe(2500)
    // Net sales: 22,500
    expect(minResult.projected.netSales.value).toBe(22500)
    // Units: 2,000 * 0.50 = 1,000
    expect(minResult.projected.unitsSold.value).toBe(1000)
    // COGS: 44,000 * 0.50 * 0.50 = 11,000
    expect(minResult.projected.estimatedCOGS.value).toBe(11000)
    // OpEx: 25,000 * 0.50 = 12,500
    expect(minResult.projected.operatingExpenses.value).toBe(12500)

    const maxResult = calculateScenario(standardBaseline, {
      priceDelta: 0.50,
      volumeDelta: 0.50,
      unitCostDelta: 0.50,
      expenseDelta: 0.50,
    })

    // Gross sales: 100,000 * 1.50 * 1.50 = 225,000
    expect(maxResult.projected.grossSales.value).toBe(225000)
    // Returns: 5,000 * 1.50 = 7,500
    expect(maxResult.projected.returns.value).toBe(7500)
    // Net sales: 217,500
    expect(maxResult.projected.netSales.value).toBe(217500)
    // Units: 2,000 * 1.50 = 3,000
    expect(maxResult.projected.unitsSold.value).toBe(3000)
    // COGS: 44,000 * 1.50 * 1.50 = 99,000
    expect(maxResult.projected.estimatedCOGS.value).toBe(99000)
    // OpEx: 25,000 * 1.50 = 37,500
    expect(maxResult.projected.operatingExpenses.value).toBe(37500)
  })

  // 13. Invalid and non-finite input validation
  it("13. rejects out-of-range deltas, non-finite inputs, and invalid negative quantities with clear errors", () => {
    // Delta > 0.50
    expect(() =>
      calculateScenario(standardBaseline, { priceDelta: 0.51 })
    ).toThrow(RangeError)

    // Delta < -0.50
    expect(() =>
      calculateScenario(standardBaseline, { volumeDelta: -0.51 })
    ).toThrow(RangeError)

    // Non-finite delta
    expect(() =>
      calculateScenario(standardBaseline, { priceDelta: NaN })
    ).toThrow(TypeError)
    expect(() =>
      calculateScenario(standardBaseline, { priceDelta: Infinity })
    ).toThrow(TypeError)

    // Negative baseline gross sales
    expect(() =>
      calculateScenario({ ...standardBaseline, grossSales: -100 })
    ).toThrow(RangeError)

    // Negative baseline returns
    expect(() =>
      calculateScenario({ ...standardBaseline, returns: -50 })
    ).toThrow(RangeError)

    // Negative unit cost
    expect(() =>
      calculateScenario({
        ...standardBaseline,
        products: [
          {
            productId: "p1",
            productName: "Alpha",
            baselineUnitsSold: 100,
            currentProductUnitCost: -15,
          },
        ],
      })
    ).toThrow(RangeError)
  })

  // 14. Product-level inventory shortfalls
  it("14. evaluates product inventory feasibility, flags stockout risks, and calculates shortfall units", () => {
    const result = calculateScenario(standardBaseline, {
      volumeDelta: 0.20, // +20% volume: Alpha demand = 1200 * 1.2 = 1440; Beta demand = 800 * 1.2 = 960
    })

    const feasibility = result.inventoryFeasibility
    expect(feasibility.status).toBe("available")

    if (feasibility.status === "available") {
      expect(feasibility.products).toHaveLength(2)

      // Product Alpha: stock = 1500, demand = 1440 -> No shortfall
      const alpha = feasibility.products.find((p) => p.productId === "p1")!
      expect(alpha.projectedDemand).toBe(1440)
      expect(alpha.currentStock).toBe(1500)
      expect(alpha.potentialShortfall).toEqual({ status: "available", value: 0 })
      expect(alpha.hasStockoutRisk).toBe(false)

      // Product Beta: stock = 700, demand = 960 -> Shortfall = 260
      const beta = feasibility.products.find((p) => p.productId === "p2")!
      expect(beta.projectedDemand).toBe(960)
      expect(beta.currentStock).toBe(700)
      expect(beta.potentialShortfall).toEqual({ status: "available", value: 260 })
      expect(beta.hasStockoutRisk).toBe(true)

      // Aggregate feasibility metrics
      expect(feasibility.coverage).toBe("complete")
      expect(feasibility.untrackedProductCount).toBe(0)
      expect(feasibility.totalPotentialShortfallUnits).toBe(260)
      expect(feasibility.productsAtRiskCount).toBe(1)
    }
  })

  // 17. Baseline availability contract & explicit null handling
  it("17. distinguishes genuine zero from null/undefined/unavailable baseline metrics", () => {
    // When grossSales and returns are null, sales are unavailable, but engine does not coerce to zero
    const unavailableSalesBaseline: ScenarioBaselineInput = {
      grossSales: null,
      returns: null,
      unitsSold: 500,
      operatingExpenses: 5000,
      products: [
        {
          productId: "p1",
          productName: "Alpha",
          baselineUnitsSold: 500,
          currentProductUnitCost: 10,
        },
      ],
    }

    const res = calculateScenario(unavailableSalesBaseline, { priceDelta: 0.1, volumeDelta: 0 })
    expect(res.baseline.grossSales.status).toBe("unavailable")
    expect(res.baseline.returns.status).toBe("unavailable")
    expect(res.baseline.netSales.status).toBe("unavailable")
    expect(res.projected.grossSales.status).toBe("unavailable")
    expect(res.projected.netSales.status).toBe("unavailable")
    expect(res.deltas.grossSales.status).toBe("unavailable")
    expect(res.deltas.netSales.status).toBe("unavailable")

    // But COGS and units are valid and available
    expect(res.baseline.unitsSold).toEqual({ status: "available", value: 500 })
    expect(res.baseline.estimatedCOGS).toEqual({ status: "available", value: 5000 })
    expect(res.projected.unitsSold).toEqual({ status: "available", value: 500 })
    expect(res.projected.estimatedCOGS).toEqual({ status: "available", value: 5000 })
  })

  // 18. Product units reconciliation tolerance & over/under coverage
  it("18. enforces product sales reconciliation tolerance and rejects duplicate product IDs", () => {
    // Exactly within tolerance (0.0005 discrepancy)
    const withinToleranceBaseline: ScenarioBaselineInput = {
      grossSales: 10000,
      returns: 0,
      unitsSold: 100,
      products: [
        {
          productId: "p1",
          productName: "A",
          baselineUnitsSold: 99.9995,
          currentProductUnitCost: 10,
        },
      ],
    }
    const tolRes = calculateScenario(withinToleranceBaseline)
    expect(tolRes.baseline.estimatedCOGS.status).toBe("available")

    // Exceeding aggregate units sold by more than tolerance
    const overCoveredBaseline: ScenarioBaselineInput = {
      grossSales: 10000,
      returns: 0,
      unitsSold: 100,
      products: [
        {
          productId: "p1",
          productName: "A",
          baselineUnitsSold: 105,
          currentProductUnitCost: 10,
        },
      ],
    }
    const overRes = calculateScenario(overCoveredBaseline)
    expect(overRes.baseline.estimatedCOGS.status).toBe("insufficient_evidence")
    expect(overRes.baseline.estimatedCOGS.reason).toContain("exceeds aggregate units sold (100) by 5 units")

    // Duplicate product IDs rejected at validation
    const duplicateIdBaseline: ScenarioBaselineInput = {
      grossSales: 10000,
      returns: 0,
      unitsSold: 100,
      products: [
        {
          productId: "p1",
          productName: "A",
          baselineUnitsSold: 50,
          currentProductUnitCost: 10,
        },
        {
          productId: "p1", // Duplicate ID!
          productName: "A clone",
          baselineUnitsSold: 50,
          currentProductUnitCost: 10,
        },
      ],
    }
    expect(() => calculateScenario(duplicateIdBaseline)).toThrow(Error)
    expect(() => calculateScenario(duplicateIdBaseline)).toThrow(/Duplicate productId 'p1'/)
  })

  // 19. Inventory feasibility coverage discrimination: complete vs partial vs none
  it("19. discriminates complete, partial, and unavailable inventory feasibility coverage without exposing partial shortfall as total", () => {
    // Partial inventory coverage: one product has currentStock tracked, one does not
    const partialStockBaseline: ScenarioBaselineInput = {
      grossSales: 20000,
      returns: 0,
      unitsSold: 200,
      products: [
        {
          productId: "p1",
          productName: "Alpha",
          baselineUnitsSold: 100,
          currentProductUnitCost: 20,
          currentStock: 80, // shortfall = 20
        },
        {
          productId: "p2",
          productName: "Beta",
          baselineUnitsSold: 100,
          currentProductUnitCost: 25,
          currentStock: null, // Untracked stock!
        },
      ],
    }

    const res = calculateScenario(partialStockBaseline, { volumeDelta: 0 })
    const feasibility = res.inventoryFeasibility

    expect(feasibility.status).toBe("insufficient_evidence")
    expect(feasibility.coverage).toBe("partial")
    if (feasibility.coverage === "partial") {
      expect(feasibility.untrackedProductCount).toBe(1)
      expect(feasibility.trackedShortfallUnits).toBe(20)
      expect(feasibility.productsAtRiskCount).toBe(1)
      // totalPotentialShortfallUnits is not present on partial coverage to prevent presenting incomplete sum as total
      expect((feasibility as Record<string, unknown>).totalPotentialShortfallUnits).toBeUndefined()
    }

    // Completely untracked products (empty list or null)
    const noneStockBaseline: ScenarioBaselineInput = {
      grossSales: 20000,
      returns: 0,
      unitsSold: 200,
      products: null,
    }
    const resNone = calculateScenario(noneStockBaseline)
    expect(resNone.inventoryFeasibility.status).toBe("unavailable")
    expect(resNone.inventoryFeasibility.coverage).toBe("none")
  })

  // 20. Mathematical identity reconciliation across the entire chain
  it("20. strictly obeys fundamental accounting identities across baseline, projected, and deltas", () => {
    const assumptions: ScenarioAssumptions = {
      priceDelta: 0.08,
      volumeDelta: 0.15,
      unitCostDelta: -0.04,
      expenseDelta: 0.05,
    }

    const res = calculateScenario(standardBaseline, assumptions)

    // Identity 1: Net Sales = Gross Sales - Returns
    expect(res.baseline.netSales.value).toBe(
      roundCurrency(res.baseline.grossSales.value! - res.baseline.returns.value!)
    )
    expect(res.projected.netSales.value).toBe(
      roundCurrency(res.projected.grossSales.value! - res.projected.returns.value!)
    )

    // Identity 2: Gross Profit = Net Sales - COGS
    expect(res.baseline.grossProfit.value).toBe(
      roundCurrency(res.baseline.netSales.value! - res.baseline.estimatedCOGS.value!)
    )
    expect(res.projected.grossProfit.value).toBe(
      roundCurrency(res.projected.netSales.value! - res.projected.estimatedCOGS.value!)
    )

    // Identity 3: Operating Profit = Gross Profit - Operating Expenses
    expect(res.baseline.operatingProfit.value).toBe(
      roundCurrency(res.baseline.grossProfit.value! - res.baseline.operatingExpenses.value!)
    )
    expect(res.projected.operatingProfit.value).toBe(
      roundCurrency(res.projected.grossProfit.value! - res.projected.operatingExpenses.value!)
    )

    // Identity 4: Delta = Projected - Baseline
    expect(res.deltas.grossSales.value).toBe(
      roundCurrency(res.projected.grossSales.value! - res.baseline.grossSales.value!)
    )
    expect(res.deltas.netSales.value).toBe(
      roundCurrency(res.projected.netSales.value! - res.baseline.netSales.value!)
    )
    expect(res.deltas.unitsSold.value).toBe(
      roundUnits(res.projected.unitsSold.value! - res.baseline.unitsSold.value!)
    )
    expect(res.deltas.estimatedCOGS.value).toBe(
      roundCurrency(res.projected.estimatedCOGS.value! - res.baseline.estimatedCOGS.value!)
    )
    expect(res.deltas.operatingProfit.value).toBe(
      roundCurrency(res.projected.operatingProfit.value! - res.baseline.operatingProfit.value!)
    )

    // Identity 5: Product line-item COGS sum equals aggregate COGS
    if (res.inventoryFeasibility.status === "available") {
      const sumBaselineProductCogs = res.inventoryFeasibility.products.reduce((acc, p) => {
        return acc + (p.baselineEstimatedCOGS.status === "available" ? p.baselineEstimatedCOGS.value : 0)
      }, 0)
      expect(roundCurrency(sumBaselineProductCogs)).toBe(res.baseline.estimatedCOGS.value)

      const sumProjectedProductCogs = res.inventoryFeasibility.products.reduce((acc, p) => {
        return acc + (p.projectedEstimatedCOGS.status === "available" ? p.projectedEstimatedCOGS.value : 0)
      }, 0)
      expect(roundCurrency(sumProjectedProductCogs)).toBe(res.projected.estimatedCOGS.value)
    }
  })

  // 15. No mutation of input data
  it("15. does not mutate input baseline or assumption objects (strictly pure and immutable)", () => {
    // Deep freeze baseline and assumptions
    const frozenBaseline: ScenarioBaselineInput = Object.freeze({
      grossSales: 80000,
      returns: 2000,
      unitsSold: 1000,
      operatingExpenses: 15000,
      products: Object.freeze([
        Object.freeze({
          productId: "p1",
          productName: "Item 1",
          baselineUnitsSold: 1000,
          currentProductUnitCost: 25,
          currentStock: 1200,
        }),
      ]),
    })

    const frozenAssumptions: ScenarioAssumptions = Object.freeze({
      priceDelta: 0.10,
      volumeDelta: -0.05,
      unitCostDelta: 0.05,
      expenseDelta: -0.05,
    })

    // Calling calculateScenario with frozen objects should not throw mutation errors
    expect(() => calculateScenario(frozenBaseline, frozenAssumptions)).not.toThrow()
  })

  // 16. Deterministic results for identical inputs
  it("16. produces 100% deterministic, byte-for-byte identical results for identical inputs", () => {
    const assumptions: ScenarioAssumptions = {
      priceDelta: 0.12,
      volumeDelta: -0.08,
      unitCostDelta: 0.04,
      expenseDelta: -0.02,
    }

    const run1 = calculateScenario(standardBaseline, assumptions)
    const run2 = calculateScenario(standardBaseline, assumptions)

    expect(run1).toEqual(run2)
  })
})
