/**
 * Tests for Nexora Pure Recommendations Engine (Phase 3E)
 */

import { describe, it, expect } from "vitest"
import {
  calculatePriorityScore,
  generateRecommendationId,
  evaluateStockoutRiskRule,
  evaluateDeadStockRule,
  evaluateRevenueContractionRule,
  evaluateSupplierRiskRule,
  evaluateHighReturnRateRule,
  evaluateExpenseSurgeRule,
  evaluateCustomerConcentrationRule,
  evaluateAllRecommendations,
  reconcileRecommendations,
  isValidStatusTransition,
} from "@/lib/recommendations-engine"
import type {
  RecommendationEvaluationContext,
  RecommendationRecord,
} from "@/lib/recommendations-types"

describe("Phase 3E — Recommendations Pure Engine", () => {
  const baseContext: RecommendationEvaluationContext = {
    businessId: "biz-101",
    businessName: "Acme Coffee Co",
    currencyCode: "USD",
    evaluationDate: "2026-10-31",
    observationWindowStart: "2026-10-01",
    observationWindowEnd: "2026-10-30",
    currentRevenue: 100000,
    previousRevenue: 100000,
    revenueChangePercent: 0,
    currentOrdersCount: 1000,
    previousOrdersCount: 1000,
    averageOrderValue: 100,
    returnsAmount: 2000,
    products: [],
    suppliers: [],
    expenses: [],
    customers: [],
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 1. Prioritization Scoring & Formula
  // ───────────────────────────────────────────────────────────────────────────
  describe("Prioritization Scoring Model", () => {
    it("computes weighted score accurately according to formula", () => {
      // (Impact * 0.35) + (Urgency * 0.30) + (Confidence * 0.25) + (EffortSuitability * 0.10)
      // Impact: 80, Urgency: 80, Confidence: 90, Effort: low (100)
      // 80*0.35 (28) + 80*0.30 (24) + 90*0.25 (22.5) + 100*0.10 (10) = 84.5 -> 85
      const { score, priority } = calculatePriorityScore(80, 80, 90, "low")
      expect(score).toBe(85)
      expect(priority).toBe("critical")
    })

    it("penalizes high implementation effort in suitability score", () => {
      const lowEffort = calculatePriorityScore(60, 60, 80, "low") // 100 effort suitability
      const highEffort = calculatePriorityScore(60, 60, 80, "high") // 25 effort suitability
      expect(lowEffort.score).toBeGreaterThan(highEffort.score)
    })

    it("generates deterministic recommendation ID from business and dedupe key", () => {
      const id1 = generateRecommendationId("biz-1", "key-1")
      const id2 = generateRecommendationId("biz-1", "key-1")
      const id3 = generateRecommendationId("biz-1", "key-2")
      expect(id1).toBe(id2)
      expect(id1).not.toBe(id3)
    })

    it("evaluates correct priority tier thresholds", () => {
      // Critical requires score >= 70 AND urgency >= 60
      expect(calculatePriorityScore(90, 80, 90, "low").priority).toBe("critical")
      // High requires score >= 50
      expect(calculatePriorityScore(60, 50, 70, "medium").priority).toBe("high")
      // Medium requires score >= 30
      expect(calculatePriorityScore(40, 30, 50, "medium").priority).toBe("medium")
      // Low score < 30
      expect(calculatePriorityScore(10, 10, 30, "high").priority).toBe("low")
    })

    it("verifies exact boundary condition: score 70 with urgency 60 becomes critical", () => {
      // 70*0.35 (24.5) + 60*0.30 (18) + 70*0.25 (17.5) + 100*0.10 (10) = 70
      const res = calculatePriorityScore(70, 60, 70, "low")
      expect(res.score).toBe(70)
      expect(res.priority).toBe("critical")
    })

    it("verifies exact boundary condition: score 70 with urgency 59 does NOT become critical", () => {
      // 71*0.35 (24.85) + 59*0.30 (17.7) + 70*0.25 (17.5) + 100*0.10 (10) = 70.05 -> 70
      const res = calculatePriorityScore(71, 59, 70, "low")
      expect(res.score).toBe(70)
      expect(res.priority).toBe("high")
    })

    it("verifies score below 70 with maximum urgency does not become critical", () => {
      // 60*0.35 (21) + 100*0.30 (30) + 62*0.25 (15.5) + 25*0.10 (2.5) = 69
      const res = calculatePriorityScore(60, 100, 62, "high")
      expect(res.score).toBe(69)
      expect(res.priority).toBe("high")
    })

    it("verifies exact boundaries for high (50 vs 49) and medium (30 vs 29)", () => {
      // Score 50 -> high
      const at50 = calculatePriorityScore(47, 50, 50, "medium")
      expect(at50.score).toBe(50)
      expect(at50.priority).toBe("high")

      // Score 49 -> medium
      const at49 = calculatePriorityScore(44, 50, 50, "medium")
      expect(at49.score).toBe(49)
      expect(at49.priority).toBe("medium")

      // Score 30 -> medium
      const at30 = calculatePriorityScore(35, 25, 31, "high")
      expect(at30.score).toBe(30)
      expect(at30.priority).toBe("medium")

      // Score 29 -> low
      const at29 = calculatePriorityScore(32, 25, 31, "high")
      expect(at29.score).toBe(29)
      expect(at29.priority).toBe("low")
    })

    it("clamps negative and out-of-bound inputs deterministically", () => {
      // Negative inputs clamped to 0; effort suitability = 25 -> 2.5 rounded to 3
      const under = calculatePriorityScore(-50, -100, -20, "high")
      expect(under.score).toBe(3)
      expect(under.priority).toBe("low")

      // Over 100 clamped to 100; total = 35 + 30 + 25 + 10 = 100
      const over = calculatePriorityScore(200, 300, 500, "low")
      expect(over.score).toBe(100)
      expect(over.priority).toBe("critical")
    })

    it("maintains strict separation between confidence and priority", () => {
      // High urgency and impact with low confidence does not inflate confidence
      const lowConfCritical = calculatePriorityScore(90, 90, 30, "low")
      expect(lowConfCritical.score).toBe(76)
      expect(lowConfCritical.priority).toBe("critical")

      // 100% confidence on low urgency and impact does not masquerade as high priority
      const highConfLowPriority = calculatePriorityScore(10, 10, 100, "high")
      expect(highConfLowPriority.score).toBe(34)
      expect(highConfLowPriority.priority).toBe("medium")
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Rule 1: Stockout Risk
  // ───────────────────────────────────────────────────────────────────────────
  describe("Rule: Inventory Stockout Risk", () => {
    it("triggers when stock is 0 and 30d demand is positive", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        products: [
          {
            id: "p1",
            name: "Espresso Beans",
            currentStock: 0,
            unitsSold30d: 300,
            unitCost: 15,
            sellingPrice: 25,
            reorderLevel: 50,
          },
        ],
      }

      const recs = evaluateStockoutRiskRule(context)
      expect(recs).toHaveLength(1)
      expect(recs[0].title).toContain("Restock Out-of-Stock Product: Espresso Beans")
      expect(recs[0].priority).toBe("critical")
      expect(recs[0].category).toBe("inventory")
      expect(recs[0].evidence).toHaveLength(3)
    })

    it("triggers when stock is low with under 7 days runway", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        products: [
          {
            id: "p2",
            name: "Oat Milk 1L",
            currentStock: 10,
            unitsSold30d: 90, // 3 units/day -> 10 stock / 3 = 3.3 days runway < 7
            unitCost: 2,
            sellingPrice: 4,
            reorderLevel: 15,
          },
        ],
      }

      const recs = evaluateStockoutRiskRule(context)
      expect(recs).toHaveLength(1)
      expect(recs[0].title).toContain("Urgent Reorder Required: Oat Milk 1L")
      expect(recs[0].evidence.find((e) => e.label === "Estimated Stock Runway")?.value).toContain("3.3 days")
    })

    it("does not trigger when stock is healthy", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        products: [
          {
            id: "p3",
            name: "Ceramic Mugs",
            currentStock: 200,
            unitsSold30d: 30, // 1 unit/day -> 200 days runway
            unitCost: 5,
            sellingPrice: 15,
            reorderLevel: 20,
          },
        ],
      }

      const recs = evaluateStockoutRiskRule(context)
      expect(recs).toHaveLength(0)
    })

    it("suppresses rule when stock tracking is missing (null)", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        products: [
          {
            id: "p4",
            name: "Untracked Coffee",
            currentStock: null,
            unitsSold30d: 100,
            reorderLevel: 10,
            unitCost: 10,
          },
        ],
      }

      const recs = evaluateStockoutRiskRule(context)
      expect(recs).toHaveLength(0)
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Rule 2: Dead Stock
  // ───────────────────────────────────────────────────────────────────────────
  describe("Rule: Dead Stock Trapped Capital", () => {
    it("triggers when holding value >= 2,000 with zero sales velocity", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        products: [
          {
            id: "p-dead",
            name: "Slow Grinder Model X",
            currentStock: 25,
            unitsSold30d: 0,
            unitCost: 120, // 25 * 120 = 3,000 holding value
          },
        ],
      }

      const recs = evaluateDeadStockRule(context)
      expect(recs).toHaveLength(1)
      expect(recs[0].title).toContain("Slow Grinder Model X")
      expect(recs[0].category).toBe("inventory")
      expect(recs[0].impactValue).toBe(3000)
    })

    it("does not trigger if holding value is negligible", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        products: [
          {
            id: "p-small",
            name: "Cheap Stirrers",
            currentStock: 20,
            unitsSold30d: 0,
            unitCost: 1, // 20 * 1 = 20 holding value < 2000
          },
        ],
      }

      const recs = evaluateDeadStockRule(context)
      expect(recs).toHaveLength(0)
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Rule 3: Revenue Contraction
  // ───────────────────────────────────────────────────────────────────────────
  describe("Rule: Revenue Contraction", () => {
    it("triggers when revenue drop is 10% or more", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 85000,
        previousRevenue: 100000,
        revenueChangePercent: -15, // 15% decline
      }

      const recs = evaluateRevenueContractionRule(context)
      expect(recs).toHaveLength(1)
      expect(recs[0].title).toContain("Revenue Contraction of 15.0%")
      expect(recs[0].category).toBe("revenue")
      expect(recs[0].impactValue).toBe(15000)
    })

    it("does not trigger when revenue change is positive or mild decline (< 10%)", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 95000,
        previousRevenue: 100000,
        revenueChangePercent: -5,
      }

      const recs = evaluateRevenueContractionRule(context)
      expect(recs).toHaveLength(0)
    })

    it("suppresses when previous revenue baseline is unavailable (null)", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 80000,
        previousRevenue: null,
        revenueChangePercent: null,
      }

      const recs = evaluateRevenueContractionRule(context)
      expect(recs).toHaveLength(0)
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Rule 4: Supplier Reliability Risk
  // ───────────────────────────────────────────────────────────────────────────
  describe("Rule: Supplier Reliability Risk", () => {
    it("triggers when supplier reliability is below 75%", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        suppliers: [
          {
            id: "sup-1",
            name: "Dairy Express Logistics",
            reliability: 62,
            lateDeliveryCount: 3,
            leadTime: 12,
            procurementSharePercent: 25,
          },
        ],
      }

      const recs = evaluateSupplierRiskRule(context)
      expect(recs).toHaveLength(1)
      expect(recs[0].title).toContain("Dairy Express Logistics")
      expect(recs[0].category).toBe("supplier")
    })

    it("does not trigger for highly reliable supplier", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        suppliers: [
          {
            id: "sup-good",
            name: "Prime Roast Importers",
            reliability: 98,
            lateDeliveryCount: 0,
            leadTime: 4,
          },
        ],
      }

      const recs = evaluateSupplierRiskRule(context)
      expect(recs).toHaveLength(0)
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 6. Rule 5: High Returns Rate
  // ───────────────────────────────────────────────────────────────────────────
  describe("Rule: High Sales Returns Rate", () => {
    it("handles positive sales with negative return transactions correctly", () => {
      // Net revenue: 90,000, Negative return transaction: -10,000
      // grossSales = 90,000 + 10,000 = 100,000 -> returnRate: 10%
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 90000,
        returnsAmount: -10000,
      }

      const recs = evaluateHighReturnRateRule(context)
      expect(recs).toHaveLength(1)
      expect(recs[0].title).toContain("High Customer Return Rate (10.0%)")
      expect(recs[0].shortDescription).toContain("10.0% of gross sales")
      expect(recs[0].category).toBe("revenue")
      expect(recs[0].evidence.find((e) => e.label === "Total Refunds Issued")?.value).toContain("10,000")
    })

    it("triggers at exactly the 8.0% return rate threshold", () => {
      // Gross sales = 100,000. Returns = 8,000. Net sales = 92,000.
      // returnRate = 8,000 / 100,000 * 100 = 8.0%
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 92000,
        returnsAmount: 8000,
      }

      const recs = evaluateHighReturnRateRule(context)
      expect(recs).toHaveLength(1)
      expect(recs[0].title).toContain("8.0%")
    })

    it("does not trigger when return rate is strictly below 8% threshold", () => {
      // Gross sales = 100,000. Returns = 7,990. Net sales = 92,010.
      // returnRate = 7,990 / 100,000 * 100 = 7.99% < 8%
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 92010,
        returnsAmount: 7990,
      }

      const recs = evaluateHighReturnRateRule(context)
      expect(recs).toHaveLength(0)
    })

    it("triggers when return rate is well above 8%", () => {
      // Gross sales = 50,000. Returns = 6,000. Net sales = 44,000.
      // returnRate = 6,000 / 50,000 * 100 = 12%
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 44000,
        returnsAmount: -6000,
      }

      const recs = evaluateHighReturnRateRule(context)
      expect(recs).toHaveLength(1)
      expect(recs[0].title).toContain("12.0%")
      expect(recs[0].impactValue).toBe(3000) // 50% of 6,000
    })

    it("does not trigger when there are no returns", () => {
      const zeroReturns: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 100000,
        returnsAmount: 0,
      }
      expect(evaluateHighReturnRateRule(zeroReturns)).toHaveLength(0)

      const nullReturns: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 100000,
        returnsAmount: null,
      }
      expect(evaluateHighReturnRateRule(nullReturns)).toHaveLength(0)
    })

    it("does not trigger when gross sales is zero or negative", () => {
      const zeroRev: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 0,
        returnsAmount: 0,
      }
      expect(evaluateHighReturnRateRule(zeroRev)).toHaveLength(0)

      const negativeRev: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: -5000,
        returnsAmount: 1000,
      }
      expect(evaluateHighReturnRateRule(negativeRev)).toHaveLength(0)
    })

    it("does not trigger on insufficient or unavailable transaction data", () => {
      const missingRev: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: null,
        returnsAmount: 5000,
      }
      expect(evaluateHighReturnRateRule(missingRev)).toHaveLength(0)

      const missingReturns: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 50000,
        returnsAmount: null,
      }
      expect(evaluateHighReturnRateRule(missingReturns)).toHaveLength(0)
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 7. Rule 6: Expense Category Surge
  // ───────────────────────────────────────────────────────────────────────────
  describe("Rule: Expense Category Surge", () => {
    it("triggers when an expense category surges by 20% or more", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        expenses: [
          {
            category: "Cloud Software & SaaS",
            currentAmount: 4800,
            previousAmount: 3500,
            changePercent: 37.1,
          },
        ],
      }

      const recs = evaluateExpenseSurgeRule(context)
      expect(recs).toHaveLength(1)
      expect(recs[0].title).toContain("Cloud Software & SaaS")
      expect(recs[0].category).toBe("expense")
    })

    it("does not trigger for stable expenses", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        expenses: [
          {
            category: "Office Supplies",
            currentAmount: 1200,
            previousAmount: 1150,
            changePercent: 4.3,
          },
        ],
      }

      const recs = evaluateExpenseSurgeRule(context)
      expect(recs).toHaveLength(0)
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 8. Rule 7: Customer Concentration
  // ───────────────────────────────────────────────────────────────────────────
  describe("Rule: Customer Concentration", () => {
    it("triggers when top customer represents 35% or more of sales", () => {
      const context: RecommendationEvaluationContext = {
        ...baseContext,
        currentRevenue: 100000,
        customers: [
          {
            id: "cust-big",
            name: "Mega Corp Cafe",
            totalOrders: 40,
            totalSpend: 42000, // 42%
            percentOfRevenue: 42,
          },
          { id: "cust-2", name: "Client B", totalOrders: 10, totalSpend: 15000 },
          { id: "cust-3", name: "Client C", totalOrders: 8, totalSpend: 12000 },
        ],
      }

      const recs = evaluateCustomerConcentrationRule(context)
      expect(recs).toHaveLength(1)
      expect(recs[0].shortDescription).toContain("Mega Corp Cafe")
      expect(recs[0].category).toBe("customer")
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 9. Reconcile & Deduplication
  // ───────────────────────────────────────────────────────────────────────────
  describe("Reconciliation & Status Preservation", () => {
    it("preserves accepted, in-progress, and dismissed states across evaluation refreshes", () => {
      const freshEvaluations = evaluateAllRecommendations({
        ...baseContext,
        currentRevenue: 85000,
        previousRevenue: 100000,
        revenueChangePercent: -15,
      })

      expect(freshEvaluations.length).toBeGreaterThan(0)
      const freshItem = freshEvaluations[0]

      // Existing record in DB was accepted with notes
      const existingAccepted: RecommendationRecord = {
        ...freshItem,
        id: "existing-uuid-1234",
        status: "accepted",
        completedNotes: null,
        dismissedReason: null,
      }

      const reconciled = reconcileRecommendations([existingAccepted], freshEvaluations)
      const found = reconciled.find((r) => r.dedupeKey === freshItem.dedupeKey)

      expect(found).toBeDefined()
      expect(found?.id).toBe("existing-uuid-1234") // Preserved DB UUID
      expect(found?.status).toBe("accepted") // Preserved accepted status!
    })

    it("preserves historical completed recommendations that are no longer triggered", () => {
      const historicalCompleted: RecommendationRecord = {
        id: "hist-1",
        businessId: "biz-101",
        ruleId: "RULE_INVENTORY_STOCKOUT_RISK_V1",
        ruleVersion: "1.0.0",
        dedupeKey: "RULE_INVENTORY_STOCKOUT_RISK_V1:prod:resolved",
        title: "Resolved Stockout",
        shortDescription: "Resolved",
        category: "inventory",
        recommendedAction: "Ordered",
        reasoning: "Done",
        priority: "high",
        priorityScore: 70,
        confidence: 90,
        potentialImpact: "Protected sales",
        impactValue: 1000,
        estimatedEffort: "low",
        affectedEntities: [],
        evidence: [],
        status: "completed",
        completedNotes: "Replenished 50 units",
        createdAt: "2026-10-01T00:00:00Z",
        updatedAt: "2026-10-05T00:00:00Z",
        lastEvaluatedAt: "2026-10-05T00:00:00Z",
      }

      // Empty fresh evaluations (no active alerts)
      const reconciled = reconcileRecommendations([historicalCompleted], [])
      expect(reconciled).toHaveLength(1)
      expect(reconciled[0].id).toBe("hist-1")
      expect(reconciled[0].status).toBe("completed")
    })
  })

  // ───────────────────────────────────────────────────────────────────────────
  // 10. Status Transitions
  // ───────────────────────────────────────────────────────────────────────────
  describe("Status Transition Validation", () => {
    it("permits valid workflow transitions", () => {
      expect(isValidStatusTransition("pending", "accepted")).toBe(true)
      expect(isValidStatusTransition("accepted", "in_progress")).toBe(true)
      expect(isValidStatusTransition("in_progress", "completed")).toBe(true)
      expect(isValidStatusTransition("pending", "dismissed")).toBe(true)
      expect(isValidStatusTransition("dismissed", "pending")).toBe(true) // Un-dismiss
    })

    it("rejects invalid workflow transitions", () => {
      expect(isValidStatusTransition("pending", "completed")).toBe(false) // Must be accepted or in_progress first
      expect(isValidStatusTransition("dismissed", "completed")).toBe(false)
    })
  })
})
