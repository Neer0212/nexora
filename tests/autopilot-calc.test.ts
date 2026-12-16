import { describe, it, expect } from "vitest"
import {
  isValidAutopilotTransition,
  calculateSimulatedInventoryReorder,
  calculateSimulatedSupplierAdjustment,
  calculateSimulatedExpenseBudgetCap,
  calculateSimulatedPricingAdjustment,
} from "@/lib/autopilot-calc"
import type {
  AutopilotActionStatus,
  AutopilotInventorySimulationParams,
  AutopilotSupplierSimulationParams,
  AutopilotExpenseSimulationParams,
  AutopilotPricingSimulationParams,
} from "@/lib/autopilot-types"

describe("Autopilot State Machine & Calculation Engine (Phase 3G)", () => {
  describe("isValidAutopilotTransition", () => {
    it("permits pending_approval -> approved", () => {
      expect(isValidAutopilotTransition("pending_approval", "approved")).toBe(true)
    })

    it("permits pending_approval -> rejected", () => {
      expect(isValidAutopilotTransition("pending_approval", "rejected")).toBe(true)
    })

    it("strictly forbids pending_approval -> simulated (unapproved action cannot simulate)", () => {
      expect(isValidAutopilotTransition("pending_approval", "simulated")).toBe(false)
    })

    it("permits approved -> simulated", () => {
      expect(isValidAutopilotTransition("approved", "simulated")).toBe(true)
    })

    it("permits approved -> cancelled", () => {
      expect(isValidAutopilotTransition("approved", "cancelled")).toBe(true)
    })

    it("permits simulated -> cancelled", () => {
      expect(isValidAutopilotTransition("simulated", "cancelled")).toBe(true)
    })

    it("permits rejected -> pending_approval (reopen)", () => {
      expect(isValidAutopilotTransition("rejected", "pending_approval")).toBe(true)
    })

    it("strictly rejects identical status transitions", () => {
      const statuses: AutopilotActionStatus[] = [
        "pending_approval",
        "approved",
        "simulated",
        "rejected",
        "cancelled",
      ]
      for (const s of statuses) {
        expect(isValidAutopilotTransition(s, s)).toBe(false)
      }
    })
  })

  describe("calculateSimulatedInventoryReorder", () => {
    const params: AutopilotInventorySimulationParams = {
      type: "inventory_reorder",
      reorderQuantity: 50,
      unitCost: 20,
      retailPrice: 40,
      supplierName: "Vendor Inc",
      targetLeadDays: 7,
    }

    it("deterministically computes projected inventory metrics without mutating input", () => {
      const result = calculateSimulatedInventoryReorder(params, 10, 2.5, "2026-11-01T12:00:00Z")

      expect(result.isSimulated).toBe(true)
      expect(result.disclaimer).toBe("Simulated Projection — No Actual Business Data Modified")
      expect(result.financialImpact.estimatedCapitalOutlay).toBe(1000) // 50 * 20
      expect(result.financialImpact.projectedSavingsOrRevenuePreserved).toBe(2000) // 50 * 40

      const unitsMetric = result.projectedMetrics.find((m) => m.metricName === "Available Units")
      expect(unitsMetric?.baselineValue).toBe(10)
      expect(unitsMetric?.simulatedValue).toBe(60)
      expect(unitsMetric?.delta).toBe("+50 units")

      const daysMetric = result.projectedMetrics.find((m) => m.metricName === "Days of Inventory Buffer")
      expect(daysMetric?.baselineValue).toBe("4 days") // 10 / 2.5
      expect(daysMetric?.simulatedValue).toBe("24 days") // 60 / 2.5
      expect(daysMetric?.delta).toBe("+20 days")
    })

    it("handles zero current stock and single-unit reorders safely", () => {
      const result = calculateSimulatedInventoryReorder(
        { ...params, reorderQuantity: 1 },
        0,
        1,
        "2026-11-01T12:00:00Z"
      )

      expect(result.financialImpact.estimatedCapitalOutlay).toBe(20)
      const unitsMetric = result.projectedMetrics.find((m) => m.metricName === "Available Units")
      expect(unitsMetric?.simulatedValue).toBe(1)
    })

    it("handles zero historical demand without NaN or division by zero", () => {
      const result = calculateSimulatedInventoryReorder(params, 10, 0, "2026-11-01T12:00:00Z")

      expect(result.isSimulated).toBe(true)
      const daysMetric = result.projectedMetrics.find((m) => m.metricName === "Days of Inventory Buffer")
      expect(daysMetric?.baselineValue).toBe("No recorded demand")
      expect(daysMetric?.simulatedValue).toBe("No recorded demand")
      expect(daysMetric?.delta).toBe("0 days")

      const potentialMetric = result.projectedMetrics.find((m) => m.metricName === "Potential Retail Value")
      expect(potentialMetric?.simulatedValue).toBe("$2,000.00")
    })

    it("clamps negative stock and reorder inputs to zero", () => {
      const result = calculateSimulatedInventoryReorder(
        { ...params, reorderQuantity: -20 },
        -5,
        2,
        "2026-11-01T12:00:00Z"
      )

      const unitsMetric = result.projectedMetrics.find((m) => m.metricName === "Available Units")
      expect(unitsMetric?.baselineValue).toBe(0)
      expect(unitsMetric?.simulatedValue).toBe(0)
      expect(result.financialImpact.estimatedCapitalOutlay).toBe(0)
    })
  })

  describe("calculateSimulatedSupplierAdjustment", () => {
    const params: AutopilotSupplierSimulationParams = {
      type: "supplier_terms_adjustment",
      supplierName: "Global Beans",
      currentOnTimeRate: 70,
      targetOnTimeRate: 90,
      reorderBufferDays: 7,
    }

    it("projects on-time delivery improvements and protected order value with percentage point (pp) delta", () => {
      const result = calculateSimulatedSupplierAdjustment(params, 50, 1000, "2026-11-01T12:00:00Z")

      expect(result.isSimulated).toBe(true)
      expect(result.disclaimer).toBe("Simulated Projection — No Actual Business Data Modified")
      // 50 deliveries * (90 - 70)% = 10 avoided late deliveries * $1000 = $10,000
      expect(result.financialImpact.projectedSavingsOrRevenuePreserved).toBe(10000)

      const targetMetric = result.projectedMetrics.find((m) => m.metricName === "On-Time Delivery Target")
      expect(targetMetric?.baselineValue).toBe("70.0%")
      expect(targetMetric?.simulatedValue).toBe("90.0%")
      expect(targetMetric?.delta).toBe("+20.0 pp")

      const protectedMetric = result.projectedMetrics.find((m) => m.metricName === "Estimated Protected Order Value")
      expect(protectedMetric?.simulatedValue).toBe("$10,000.00")
    })

    it("prevents negative avoided delays when target rate is below current rate", () => {
      const degradedParams: AutopilotSupplierSimulationParams = {
        ...params,
        currentOnTimeRate: 85,
        targetOnTimeRate: 75, // Lower than current
      }

      const result = calculateSimulatedSupplierAdjustment(degradedParams, 40, 500, "2026-11-01T12:00:00Z")
      expect(result.financialImpact.projectedSavingsOrRevenuePreserved).toBe(0)
      const ordersMetric = result.projectedMetrics.find((m) => m.metricName === "Estimated Late Deliveries Prevented")
      expect(ordersMetric?.simulatedValue).toBe("0 orders")
    })

    it("handles zero historical deliveries safely", () => {
      const result = calculateSimulatedSupplierAdjustment(params, 0, 1000, "2026-11-01T12:00:00Z")
      expect(result.financialImpact.projectedSavingsOrRevenuePreserved).toBe(0)
    })
  })

  describe("calculateSimulatedExpenseBudgetCap", () => {
    const params: AutopilotExpenseSimulationParams = {
      type: "expense_budget_cap",
      category: "Software Subscriptions",
      currentMonthlyRunRate: 5000,
      monthlyCap: 4000,
      targetReductionPct: 20,
    }

    it("projects annualized expenditure reductions cleanly", () => {
      const result = calculateSimulatedExpenseBudgetCap(params, "2026-11-01T12:00:00Z")

      expect(result.isSimulated).toBe(true)
      // Monthly savings = $1,000; Annual savings = $12,000
      expect(result.financialImpact.projectedSavingsOrRevenuePreserved).toBe(12000)

      const runRateMetric = result.projectedMetrics.find((m) => m.metricName === "Monthly Run Rate")
      expect(runRateMetric?.baselineValue).toBe("$5000.00")
      expect(runRateMetric?.simulatedValue).toBe("$4000.00")
      expect(runRateMetric?.delta).toBe("-$1000.00 / mo")

      const savingsMetric = result.projectedMetrics.find((m) => m.metricName === "Estimated Modeled Annual Savings")
      expect(savingsMetric?.simulatedValue).toBe("$12,000.00")
    })

    it("prevents negative savings if proposed cap exceeds current run rate", () => {
      const excessCapParams: AutopilotExpenseSimulationParams = {
        ...params,
        currentMonthlyRunRate: 3000,
        monthlyCap: 4500, // Higher than spend
      }

      const result = calculateSimulatedExpenseBudgetCap(excessCapParams, "2026-11-01T12:00:00Z")
      expect(result.financialImpact.projectedSavingsOrRevenuePreserved).toBe(0)
      const runRateMetric = result.projectedMetrics.find((m) => m.metricName === "Monthly Run Rate")
      expect(runRateMetric?.delta).toBe("-$0.00 / mo")
    })
  })

  describe("calculateSimulatedPricingAdjustment", () => {
    const params: AutopilotPricingSimulationParams = {
      type: "pricing_adjustment",
      product: "Espresso Beans",
      priceChangePct: 10,
      currentPrice: 20,
      proposedPrice: 22,
      estimatedElasticity: -0.5,
    }

    it("models price elasticity and projected monthly revenue impact", () => {
      // Baseline: 100 units * $20 = $2000
      // 10% price increase * -0.5 elasticity = -5% units = 95 units
      // Projected: 95 units * $22 = $2090 (+$90 monthly variance)
      const result = calculateSimulatedPricingAdjustment(params, 100, "2026-11-01T12:00:00Z")

      expect(result.isSimulated).toBe(true)
      const priceMetric = result.projectedMetrics.find((m) => m.metricName === "Unit Price")
      expect(priceMetric?.baselineValue).toBe("$20.00")
      expect(priceMetric?.simulatedValue).toBe("$22.00")

      const revMetric = result.projectedMetrics.find((m) => m.metricName === "Estimated Modeled Monthly Revenue")
      expect(revMetric?.baselineValue).toBe("$2000.00")
      expect(revMetric?.simulatedValue).toBe("$2090.00")
      expect(revMetric?.delta).toBe("+$90.00")
    })

    it("strictly enforces standard negative elasticity convention when positive elasticity is input", () => {
      const positiveElasticityParams: AutopilotPricingSimulationParams = {
        ...params,
        estimatedElasticity: 0.5, // Mistakenly positive
      }

      const result = calculateSimulatedPricingAdjustment(positiveElasticityParams, 100, "2026-11-01T12:00:00Z")
      const volumeMetric = result.projectedMetrics.find((m) => m.metricName === "Projected Sales Volume")
      // Should still model reduction in units from 100 to 95
      expect(volumeMetric?.simulatedValue).toBe("95 units")
      expect(volumeMetric?.delta).toBe("-5 units")
    })

    it("clamps projected sales volume to >= 0 on extreme price hikes", () => {
      const extremePriceParams: AutopilotPricingSimulationParams = {
        ...params,
        currentPrice: 10,
        proposedPrice: 100, // +900% price increase
        estimatedElasticity: -2.0, // High elasticity
      }

      const result = calculateSimulatedPricingAdjustment(extremePriceParams, 50, "2026-11-01T12:00:00Z")
      const volumeMetric = result.projectedMetrics.find((m) => m.metricName === "Projected Sales Volume")
      expect(volumeMetric?.simulatedValue).toBe("0 units")
    })
  })
})

describe("Workspace currency in financial simulations", () => {
  it("labels every monetary projection with the actual workspace currency", () => {
    const time = "2026-11-15T00:00:00Z"
    const results = [
      calculateSimulatedInventoryReorder({ type: "inventory_reorder", reorderQuantity: 10, unitCost: 5, retailPrice: 10 }, 2, 1, time, "INR"),
      calculateSimulatedSupplierAdjustment({ type: "supplier_terms_adjustment", supplierName: "Test", currentOnTimeRate: 50, targetOnTimeRate: 90, reorderBufferDays: 2 }, 10, 100, time, "INR"),
      calculateSimulatedExpenseBudgetCap({ type: "expense_budget_cap", category: "Rent", currentMonthlyRunRate: 1000, monthlyCap: 900, targetReductionPct: 10 }, time, "INR"),
      calculateSimulatedPricingAdjustment({ type: "pricing_adjustment", product: "Test", priceChangePct: 10, currentPrice: 10, proposedPrice: 11, estimatedElasticity: -0.5 }, 100, time, "INR"),
    ]
    for (const result of results) {
      expect(result.currencyCode).toBe("INR")
      const money = result.projectedMetrics.filter((metric) => metric.unit === "currency")
      expect(money.length).toBeGreaterThan(0)
      for (const metric of money) {
        expect(String(metric.baselineValue)).toContain("₹")
        expect(String(metric.simulatedValue)).toContain("₹")
        expect(JSON.stringify(metric)).not.toContain("$")
      }
    }
  })
})
