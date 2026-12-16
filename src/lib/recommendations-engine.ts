/**
 * Nexora — Pure Deterministic Recommendations Engine (Phase 3E)
 *
 * Implements rule evaluation, transparent prioritization scoring, evidence linking,
 * and stable deduplication across operational revenue, inventory, supplier, expense,
 * and customer patterns.
 *
 * INVARIANTS:
 * 1. Pure TypeScript: Zero React, Next.js, or database dependencies.
 * 2. Deterministic: Given identical context, produces identical recommendations and scores.
 * 3. Evidence-Backed: Never generates recommendations on empty or insufficient evidence.
 * 4. Separate Confidence & Priority: High priority never masquerades as certainty.
 * 5. Idempotent Deduplication: Stable dedupe keys prevent duplicate recommendation sprawl.
 */

import type {
  RecommendationRecord,
  RecommendationPriority,
  RecommendationEffort,
  RecommendationStatus,
  RecommendationEvidenceItem,
  RecommendationEvaluationContext,
} from "./recommendations-types"

export const RECOMMENDATIONS_ENGINE_VERSION = "1.0.0" as const

// ---------------------------------------------------------------------------
// Prioritization Scoring Model
// ---------------------------------------------------------------------------

/**
 * Transparent 4-dimensional prioritization model:
 * Score = (Impact × 0.35) + (Urgency × 0.30) + (Confidence × 0.25) + (Effort Suitability × 0.10)
 *
 * - Higher effort reduces priority suitability (low = 100, medium = 60, high = 25).
 * - Priority levels:
 *   - Critical: Score >= 70 AND Urgency >= 60
 *   - High: Score >= 50
 *   - Medium: Score >= 30
 *   - Low: Score < 30
 */
export function calculatePriorityScore(
  impact: number, // 0 - 100
  urgency: number, // 0 - 100
  confidence: number, // 0 - 100
  effort: RecommendationEffort
): { score: number; priority: RecommendationPriority } {
  const clampedImpact = Math.max(0, Math.min(100, impact))
  const clampedUrgency = Math.max(0, Math.min(100, urgency))
  const clampedConfidence = Math.max(0, Math.min(100, confidence))

  const effortSuitability =
    effort === "low" ? 100 : effort === "medium" ? 60 : 25

  const score = Math.round(
    clampedImpact * 0.35 +
      clampedUrgency * 0.3 +
      clampedConfidence * 0.25 +
      effortSuitability * 0.1
  )

  let priority: RecommendationPriority
  if (score >= 70 && clampedUrgency >= 60) {
    priority = "critical"
  } else if (score >= 50) {
    priority = "high"
  } else if (score >= 30) {
    priority = "medium"
  } else {
    priority = "low"
  }

  return { score, priority }
}

/**
 * Generate a deterministic stable ID for a recommendation.
 */
export function generateRecommendationId(
  businessId: string,
  dedupeKey: string
): string {
  // Simple deterministic UUID-v4-like format based on djb2 hash of businessId and dedupeKey
  const str = `${businessId}:${dedupeKey}`
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)

  const hex1 = (h1 >>> 0).toString(16).padStart(8, "0")
  const hex2 = (h2 >>> 0).toString(16).padStart(8, "0")
  return `rec-${hex1.slice(0, 8)}-${hex2.slice(0, 8)}`
}

// ---------------------------------------------------------------------------
// Rule 1: Imminent Stockout on Top-Demand Products
// ---------------------------------------------------------------------------
export function evaluateStockoutRiskRule(
  context: RecommendationEvaluationContext
): RecommendationRecord[] {
  const recommendations: RecommendationRecord[] = []
  const ruleId = "RULE_INVENTORY_STOCKOUT_RISK_V1"

  for (const product of context.products) {
    const unitsSold = product.unitsSold30d ?? 0
    const stock = product.currentStock

    // Minimum evidence check: product must have stock tracking and positive demand
    if (stock === null || stock === undefined || unitsSold <= 0) {
      continue
    }

    const dailyRunRate = unitsSold / 30
    const runwayDays = dailyRunRate > 0 ? stock / dailyRunRate : 999
    const reorderLevel = product.reorderLevel ?? Math.ceil(dailyRunRate * 7)

    // Trigger: Stock is 0, or runway is less than 7 days, or stock is below reorder level
    if (stock <= 0 || runwayDays < 7 || stock <= reorderLevel) {
      const isStockout = stock <= 0
      const isImminent = runwayDays <= 3

      const urgency = isStockout ? 100 : isImminent ? 85 : 65
      const revenueAtRisk = (product.sellingPrice ?? (product.unitCost ? product.unitCost * 1.4 : 50)) * dailyRunRate * 14
      const impactScore = Math.min(100, Math.max(30, Math.round((revenueAtRisk / (context.currentRevenue || 10000)) * 200)))
      const confidence = 95 // Grounded in verified inventory counts & POS orders

      const effort: RecommendationEffort = "low"
      const { score, priority } = calculatePriorityScore(impactScore, urgency, confidence, effort)

      const dedupeKey = `${ruleId}:prod:${product.id}`
      const recId = generateRecommendationId(context.businessId, dedupeKey)

      const evidence: RecommendationEvidenceItem[] = [
        {
          id: `ev-stock-${product.id}`,
          source: "inventory",
          type: "operational_record",
          label: "Current On-Hand Stock",
          value: `${stock} units`,
          availability: "available",
          detail: `On-hand inventory recorded in warehouse catalog.`,
        },
        {
          id: `ev-demand-${product.id}`,
          source: "order_items",
          type: "historical_aggregate",
          label: "Trailing 30-Day Sales Demand",
          value: `${unitsSold} units`,
          timeWindow: `${context.observationWindowStart} to ${context.observationWindowEnd}`,
          availability: "available",
          detail: `Daily sales velocity of ${dailyRunRate.toFixed(1)} units/day.`,
        },
        {
          id: `ev-runway-${product.id}`,
          source: "inventory_metrics",
          type: "calculated_metric",
          label: "Estimated Stock Runway",
          value: isStockout ? "0 days (Stockout)" : `${runwayDays.toFixed(1)} days`,
          availability: "available",
          detail: `Days until stock exhaustion at current sales velocity.`,
        },
      ]

      recommendations.push({
        id: recId,
        businessId: context.businessId,
        ruleId,
        ruleVersion: RECOMMENDATIONS_ENGINE_VERSION,
        dedupeKey,
        title: isStockout
          ? `Restock Out-of-Stock Product: ${product.name}`
          : `Urgent Reorder Required: ${product.name}`,
        shortDescription: isStockout
          ? `${product.name} is completely out of stock with active 30-day customer demand.`
          : `${product.name} has only ${runwayDays.toFixed(1)} days of inventory remaining at current sales velocity.`,
        category: "inventory",
        recommendedAction: `Create a purchase order for at least ${Math.ceil(dailyRunRate * 30)} units to maintain a 30-day operating buffer.`,
        reasoning: `${product.name} demonstrated consistent customer demand (${unitsSold} units in 30 days). Maintaining stock avoids unrecoverable lost sales.`,
        priority,
        priorityScore: score,
        confidence,
        potentialImpact: `Protects approximately ${context.currencyCode} ${revenueAtRisk.toLocaleString("en-US", { maximumFractionDigits: 0 })} in projected 14-day sales.`,
        impactValue: Math.round(revenueAtRisk),
        estimatedEffort: effort,
        affectedEntities: [
          {
            id: product.id,
            name: product.name,
            type: "product",
            detail: product.sku ? `SKU: ${product.sku}` : undefined,
          },
        ],
        evidence,
        status: "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastEvaluatedAt: new Date().toISOString(),
      })
    }
  }

  return recommendations
}

// ---------------------------------------------------------------------------
// Rule 2: Trapped Capital in Dead Stock
// ---------------------------------------------------------------------------
export function evaluateDeadStockRule(
  context: RecommendationEvaluationContext
): RecommendationRecord[] {
  const recommendations: RecommendationRecord[] = []
  const ruleId = "RULE_INVENTORY_DEAD_STOCK_V1"

  for (const product of context.products) {
    const unitsSold = product.unitsSold30d ?? 0
    const stock = product.currentStock ?? 0
    const unitCost = product.unitCost ?? 0
    const holdingValue = stock * unitCost

    // Minimum evidence check: positive stock, non-zero unit cost, zero 30d sales, holding value >= 2,000
    if (stock >= 10 && unitsSold === 0 && unitCost > 0 && holdingValue >= 2000) {
      const urgency = 45 // Moderate urgency; working capital is trapped
      const impactScore = Math.min(100, Math.max(20, Math.round((holdingValue / (context.currentRevenue || 20000)) * 100)))
      const confidence = 90
      const effort: RecommendationEffort = "low"

      const { score, priority } = calculatePriorityScore(impactScore, urgency, confidence, effort)
      const dedupeKey = `${ruleId}:prod:${product.id}`
      const recId = generateRecommendationId(context.businessId, dedupeKey)

      const evidence: RecommendationEvidenceItem[] = [
        {
          id: `ev-dead-val-${product.id}`,
          source: "inventory",
          type: "calculated_metric",
          label: "Trapped Holding Value",
          value: `${context.currencyCode} ${holdingValue.toLocaleString("en-US", { maximumFractionDigits: 0 })}`,
          availability: "available",
          detail: `${stock} units held at unit cost of ${context.currencyCode} ${unitCost.toFixed(2)}.`,
        },
        {
          id: `ev-dead-vel-${product.id}`,
          source: "orders",
          type: "historical_aggregate",
          label: "30-Day Sales Velocity",
          value: "0 units sold",
          timeWindow: `${context.observationWindowStart} to ${context.observationWindowEnd}`,
          availability: "available",
          detail: "Zero recorded sales transactions across the observation window.",
        },
      ]

      recommendations.push({
        id: recId,
        businessId: context.businessId,
        ruleId,
        ruleVersion: RECOMMENDATIONS_ENGINE_VERSION,
        dedupeKey,
        title: `Liquidate or Bundle Stagnant Inventory: ${product.name}`,
        shortDescription: `${stock} units of ${product.name} have zero sales in 30 days, locking up ${context.currencyCode} ${holdingValue.toLocaleString("en-US", { maximumFractionDigits: 0 })}.`,
        category: "inventory",
        recommendedAction: `Run a promotional bundle with complementary high-demand products or offer a 20% discount to unlock trapped cash.`,
        reasoning: `Zero inventory velocity over 30 days indicates stagnation. Converting non-moving units into cash recovers working capital.`,
        priority,
        priorityScore: score,
        confidence,
        potentialImpact: `Recover up to ${context.currencyCode} ${holdingValue.toLocaleString("en-US", { maximumFractionDigits: 0 })} in frozen working capital.`,
        impactValue: holdingValue,
        estimatedEffort: effort,
        affectedEntities: [
          {
            id: product.id,
            name: product.name,
            type: "product",
            detail: `${stock} units in stock`,
          },
        ],
        evidence,
        status: "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastEvaluatedAt: new Date().toISOString(),
      })
    }
  }

  return recommendations
}

// ---------------------------------------------------------------------------
// Rule 3: Revenue Contraction Compared to Previous Period
// ---------------------------------------------------------------------------
export function evaluateRevenueContractionRule(
  context: RecommendationEvaluationContext
): RecommendationRecord[] {
  const ruleId = "RULE_REVENUE_CONTRACTION_V1"

  // Minimum evidence check: both periods must be available with historical baseline
  if (
    context.currentRevenue === null ||
    context.previousRevenue === null ||
    context.previousRevenue <= 0
  ) {
    return []
  }

  const change = context.revenueChangePercent ?? 0
  // Trigger: Revenue drop of 10% or more
  if (change <= -10) {
    const absDrop = Math.abs(change)
    const revenueLoss = Math.max(0, context.previousRevenue - context.currentRevenue)

    const urgency = absDrop >= 25 ? 90 : 70
    const impactScore = Math.min(100, Math.max(40, Math.round(absDrop * 2)))
    const confidence = 95 // Backed by full ledger order transactions
    const effort: RecommendationEffort = "medium"

    const { score, priority } = calculatePriorityScore(impactScore, urgency, confidence, effort)
    const dedupeKey = `${ruleId}:global`
    const recId = generateRecommendationId(context.businessId, dedupeKey)

    const evidence: RecommendationEvidenceItem[] = [
      {
        id: "ev-rev-curr",
        source: "orders",
        type: "calculated_metric",
        label: "Current Period Net Sales",
        value: `${context.currencyCode} ${context.currentRevenue.toLocaleString("en-US", { maximumFractionDigits: 0 })}`,
        timeWindow: `${context.observationWindowStart} to ${context.observationWindowEnd}`,
        availability: "available",
        detail: "Confirmed net sales realized in trailing 30 days.",
      },
      {
        id: "ev-rev-prev",
        source: "orders",
        type: "historical_aggregate",
        label: "Previous Period Net Sales",
        value: `${context.currencyCode} ${context.previousRevenue.toLocaleString("en-US", { maximumFractionDigits: 0 })}`,
        timeWindow: "Prior 30-Day Window",
        availability: "available",
        detail: "Net sales realized in comparable prior period.",
      },
      {
        id: "ev-rev-change",
        source: "business_metrics",
        type: "calculated_metric",
        label: "Period-over-Period Variance",
        value: `${change.toFixed(1)}%`,
        availability: "available",
        detail: `Contraction of ${context.currencyCode} ${revenueLoss.toLocaleString("en-US", { maximumFractionDigits: 0 })} vs previous 30 days.`,
      },
    ]

    return [
      {
        id: recId,
        businessId: context.businessId,
        ruleId,
        ruleVersion: RECOMMENDATIONS_ENGINE_VERSION,
        dedupeKey,
        title: `Investigate Revenue Contraction of ${absDrop.toFixed(1)}%`,
        shortDescription: `Net sales fell by ${absDrop.toFixed(1)}% (${context.currencyCode} ${revenueLoss.toLocaleString("en-US", { maximumFractionDigits: 0 })}) compared to the prior 30-day window.`,
        category: "revenue",
        recommendedAction: `Inspect the Business Autopsy breakdown to identify whether the contraction stems from order volume decline, lower AOV, or stockouts on key products.`,
        reasoning: `Consecutive revenue contraction of 10%+ suggests systematic operational or demand friction rather than normal daily volatility.`,
        priority,
        priorityScore: score,
        confidence,
        potentialImpact: `Stabilize operations and reverse an ongoing ${context.currencyCode} ${revenueLoss.toLocaleString("en-US", { maximumFractionDigits: 0 })} monthly sales gap.`,
        impactValue: revenueLoss,
        estimatedEffort: effort,
        affectedEntities: [
          {
            id: "all-sales",
            name: "Overall Sales Ledger",
            type: "general",
            detail: `Variance: ${change.toFixed(1)}%`,
          },
        ],
        evidence,
        status: "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastEvaluatedAt: new Date().toISOString(),
      },
    ]
  }

  return []
}

// ---------------------------------------------------------------------------
// Rule 4: Supplier Reliability & Lead Time Risk
// ---------------------------------------------------------------------------
export function evaluateSupplierRiskRule(
  context: RecommendationEvaluationContext
): RecommendationRecord[] {
  const recommendations: RecommendationRecord[] = []
  const ruleId = "RULE_SUPPLIER_RELIABILITY_RISK_V1"

  for (const supplier of context.suppliers) {
    const reliability = supplier.reliability
    const lateDeliveries = supplier.lateDeliveryCount ?? 0
    const leadTime = supplier.leadTime ?? 0

    // Minimum evidence check: reliability score or delivery count available
    if (reliability === null && lateDeliveries === 0) {
      continue
    }

    const isLowReliability = reliability !== null && reliability < 75
    const hasMultipleLate = lateDeliveries >= 2

    if (isLowReliability || hasMultipleLate) {
      const urgency = isLowReliability && hasMultipleLate ? 80 : 60
      const impactScore = Math.min(100, Math.max(30, (supplier.procurementSharePercent ?? 15) * 2))
      const confidence = 85 // Based on supplier performance data
      const effort: RecommendationEffort = "medium"

      const { score, priority } = calculatePriorityScore(impactScore, urgency, confidence, effort)
      const dedupeKey = `${ruleId}:supp:${supplier.id}`
      const recId = generateRecommendationId(context.businessId, dedupeKey)

      const evidence: RecommendationEvidenceItem[] = [
        {
          id: `ev-supp-rel-${supplier.id}`,
          source: "suppliers",
          type: "operational_record",
          label: "Reliability Rating",
          value: reliability !== null ? `${reliability}%` : "Unrated",
          availability: "available",
          detail: `On-time delivery and fulfillment compliance score.`,
        },
        {
          id: `ev-supp-late-${supplier.id}`,
          source: "purchases",
          type: "historical_aggregate",
          label: "Late Deliveries Recorded",
          value: `${lateDeliveries} late shipments`,
          availability: "available",
          detail: `Average recorded lead time: ${leadTime} days.`,
        },
      ]

      recommendations.push({
        id: recId,
        businessId: context.businessId,
        ruleId,
        ruleVersion: RECOMMENDATIONS_ENGINE_VERSION,
        dedupeKey,
        title: `Mitigate Delivery Delays with Supplier: ${supplier.name}`,
        shortDescription: `${supplier.name} exhibits low fulfillment reliability (${reliability !== null ? `${reliability}%` : `${lateDeliveries} late deliveries`}), creating upstream stockout risks.`,
        category: "supplier",
        recommendedAction: `Establish formalized fulfillment SLAs with penalty clauses or qualify a secondary backup supplier for critical items.`,
        reasoning: `Unreliable suppliers cause cascading inventory stockouts and customer delivery delays, hurting customer retention.`,
        priority,
        priorityScore: score,
        confidence,
        potentialImpact: `Eliminate recurring delivery delays across active replenishment cycles.`,
        impactValue: null,
        estimatedEffort: effort,
        affectedEntities: [
          {
            id: supplier.id,
            name: supplier.name,
            type: "supplier",
            detail: `Lead time: ${leadTime} days`,
          },
        ],
        evidence,
        status: "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastEvaluatedAt: new Date().toISOString(),
      })
    }
  }

  return recommendations
}

// ---------------------------------------------------------------------------
// Rule 5: High Sales Return Rate
// ---------------------------------------------------------------------------
export function evaluateHighReturnRateRule(
  context: RecommendationEvaluationContext
): RecommendationRecord[] {
  const ruleId = "RULE_REVENUE_HIGH_RETURNS_V1"

  // Denominator and evidence validation:
  if (
    context.currentRevenue === null ||
    context.currentRevenue === undefined ||
    context.currentRevenue <= 0 ||
    context.returnsAmount === null ||
    context.returnsAmount === undefined
  ) {
    return []
  }

  const absReturns = Math.abs(context.returnsAmount)
  if (absReturns <= 0) {
    return []
  }

  // Exact sign convention:
  // currentRevenue represents net sales.
  // grossSales = netSales + Math.abs(returnsAmount)
  const grossSales = context.currentRevenue + absReturns
  if (!Number.isFinite(grossSales) || grossSales <= 0) {
    return []
  }

  // returnRate = Math.abs(returnsAmount) / grossSales * 100
  const returnRatePercent = (absReturns / grossSales) * 100

  // Trigger: Return rate >= 8% of gross sales and returns exceed 1,000
  if (returnRatePercent >= 8 && absReturns >= 1000) {
    const urgency = returnRatePercent >= 15 ? 85 : 65
    const impactScore = Math.min(100, Math.max(35, Math.round(returnRatePercent * 3)))
    const confidence = 95
    const effort: RecommendationEffort = "low"

    const { score, priority } = calculatePriorityScore(impactScore, urgency, confidence, effort)
    const dedupeKey = `${ruleId}:global`
    const recId = generateRecommendationId(context.businessId, dedupeKey)

    const evidence: RecommendationEvidenceItem[] = [
      {
        id: "ev-ret-rate",
        source: "orders",
        type: "calculated_metric",
        label: "Return Rate (% of Gross Sales)",
        value: `${returnRatePercent.toFixed(1)}%`,
        availability: "available",
        detail: `Industry retail benchmark threshold is typically below 5%.`,
      },
      {
        id: "ev-ret-amt",
        source: "orders",
        type: "historical_aggregate",
        label: "Total Refunds Issued",
        value: `${context.currencyCode} ${absReturns.toLocaleString("en-US", { maximumFractionDigits: 0 })}`,
        timeWindow: `${context.observationWindowStart} to ${context.observationWindowEnd}`,
        availability: "available",
        detail: "Negative total_amount mirror transactions in sales ledger.",
      },
    ]

    return [
      {
        id: recId,
        businessId: context.businessId,
        ruleId,
        ruleVersion: RECOMMENDATIONS_ENGINE_VERSION,
        dedupeKey,
        title: `Audit High Customer Return Rate (${returnRatePercent.toFixed(1)}%)`,
        shortDescription: `Returns represent ${returnRatePercent.toFixed(1)}% of gross sales, eroding ${context.currencyCode} ${absReturns.toLocaleString("en-US", { maximumFractionDigits: 0 })} in topline revenue.`,
        category: "revenue",
        recommendedAction: `Inspect line-item return reasons in POS records to isolate whether defects, sizing issues, or damaged goods are driving refunds.`,
        reasoning: `An 8%+ return rate severely compresses net operating margin and increases restocking labor overhead.`,
        priority,
        priorityScore: score,
        confidence,
        potentialImpact: `Recover up to ${context.currencyCode} ${(absReturns * 0.5).toLocaleString("en-US", { maximumFractionDigits: 0 })} by resolving top return defect causes.`,
        impactValue: Math.round(absReturns * 0.5),
        estimatedEffort: effort,
        affectedEntities: [
          {
            id: "returns-ledger",
            name: "Customer Returns Ledger",
            type: "general",
            detail: `Total refunds: ${context.currencyCode} ${absReturns.toLocaleString("en-US")}`,
          },
        ],
        evidence,
        status: "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastEvaluatedAt: new Date().toISOString(),
      },
    ]
  }

  return []
}

// ---------------------------------------------------------------------------
// Rule 6: Expense Category Surge
// ---------------------------------------------------------------------------
export function evaluateExpenseSurgeRule(
  context: RecommendationEvaluationContext
): RecommendationRecord[] {
  const recommendations: RecommendationRecord[] = []
  const ruleId = "RULE_EXPENSE_SURGE_V1"

  for (const exp of context.expenses) {
    const change = exp.changePercent
    const amount = exp.currentAmount

    // Minimum evidence check: category has positive expenditure and variance data
    if (change === null || change === undefined || amount <= 1000) {
      continue
    }

    // Trigger: Expense increased by 20% or more compared to previous window
    if (change >= 20) {
      const urgency = change >= 40 ? 75 : 55
      const impactScore = Math.min(100, Math.max(25, Math.round(change)))
      const confidence = 90
      const effort: RecommendationEffort = "low"

      const { score, priority } = calculatePriorityScore(impactScore, urgency, confidence, effort)
      const dedupeKey = `${ruleId}:exp:${exp.category}`
      const recId = generateRecommendationId(context.businessId, dedupeKey)

      const evidence: RecommendationEvidenceItem[] = [
        {
          id: `ev-exp-change-${exp.category}`,
          source: "expenses",
          type: "calculated_metric",
          label: "Period Expenditure Growth",
          value: `+${change.toFixed(1)}%`,
          availability: "available",
          detail: `Compared to prior 30-day baseline period.`,
        },
        {
          id: `ev-exp-curr-${exp.category}`,
          source: "expenses",
          type: "operational_record",
          label: "Current Period Spend",
          value: `${context.currencyCode} ${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })}`,
          timeWindow: `${context.observationWindowStart} to ${context.observationWindowEnd}`,
          availability: "available",
          detail: `Recorded expenditures in category "${exp.category}".`,
        },
      ]

      recommendations.push({
        id: recId,
        businessId: context.businessId,
        ruleId,
        ruleVersion: RECOMMENDATIONS_ENGINE_VERSION,
        dedupeKey,
        title: `Audit Expense Surge in "${exp.category}" (+${change.toFixed(1)}%)`,
        shortDescription: `Expenditures in "${exp.category}" surged by ${change.toFixed(1)}% to ${context.currencyCode} ${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })}.`,
        category: "expense",
        recommendedAction: `Review recent invoice entries for "${exp.category}" to determine whether cost increases are recurring overhead or one-time items.`,
        reasoning: `Uncontrolled expense category expansion compresses net operating margins and reduces operational cash flow.`,
        priority,
        priorityScore: score,
        confidence,
        potentialImpact: `Cap recurring expense escalation and save up to ${context.currencyCode} ${(amount * 0.15).toLocaleString("en-US", { maximumFractionDigits: 0 })}.`,
        impactValue: Math.round(amount * 0.15),
        estimatedEffort: effort,
        affectedEntities: [
          {
            id: exp.category,
            name: exp.category,
            type: "expense_category",
            detail: `Current spend: ${context.currencyCode} ${amount.toLocaleString("en-US")}`,
          },
        ],
        evidence,
        status: "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastEvaluatedAt: new Date().toISOString(),
      })
    }
  }

  return recommendations
}

// ---------------------------------------------------------------------------
// Rule 7: Customer Revenue Concentration
// ---------------------------------------------------------------------------
export function evaluateCustomerConcentrationRule(
  context: RecommendationEvaluationContext
): RecommendationRecord[] {
  const ruleId = "RULE_CUSTOMER_CONCENTRATION_V1"

  if (!context.customers || context.customers.length < 3 || !context.currentRevenue || context.currentRevenue <= 0) {
    return []
  }

  const topCustomer = context.customers[0]
  const pct = topCustomer.percentOfRevenue ?? (topCustomer.totalSpend / context.currentRevenue) * 100

  // Trigger: Top customer accounts for 35% or more of total revenue
  if (pct >= 35 && topCustomer.totalSpend >= 5000) {
    const urgency = 55
    const impactScore = Math.min(100, Math.round(pct * 1.5))
    const confidence = 90
    const effort: RecommendationEffort = "medium"

    const { score, priority } = calculatePriorityScore(impactScore, urgency, confidence, effort)
    const dedupeKey = `${ruleId}:cust:${topCustomer.id}`
    const recId = generateRecommendationId(context.businessId, dedupeKey)

    const evidence: RecommendationEvidenceItem[] = [
      {
        id: `ev-cust-share-${topCustomer.id}`,
        source: "customers",
        type: "calculated_metric",
        label: "Revenue Share Percentage",
        value: `${pct.toFixed(1)}%`,
        availability: "available",
        detail: `Concentration of business revenue generated by a single customer.`,
      },
      {
        id: `ev-cust-spend-${topCustomer.id}`,
        source: "orders",
        type: "historical_aggregate",
        label: "Customer Total Spend",
        value: `${context.currencyCode} ${topCustomer.totalSpend.toLocaleString("en-US", { maximumFractionDigits: 0 })}`,
        timeWindow: `${context.observationWindowStart} to ${context.observationWindowEnd}`,
        availability: "available",
        detail: `Accumulated across ${topCustomer.totalOrders} confirmed orders.`,
      },
    ]

    return [
      {
        id: recId,
        businessId: context.businessId,
        ruleId,
        ruleVersion: RECOMMENDATIONS_ENGINE_VERSION,
        dedupeKey,
        title: `Diversify High Customer Revenue Concentration (${pct.toFixed(1)}%)`,
        shortDescription: `Top customer "${topCustomer.name}" generates ${pct.toFixed(1)}% of total business revenue, exposing operations to account churn risk.`,
        category: "customer",
        recommendedAction: `Focus sales and marketing efforts on mid-tier customer segments to expand the revenue base while offering retention incentives to ${topCustomer.name}.`,
        reasoning: `Over-reliance on a single key account poses existential cash flow risk if the client delays orders, renegotiates terms, or departs.`,
        priority,
        priorityScore: score,
        confidence,
        potentialImpact: `De-risk ${context.currencyCode} ${topCustomer.totalSpend.toLocaleString("en-US", { maximumFractionDigits: 0 })} in concentrated annual revenue exposure.`,
        impactValue: topCustomer.totalSpend,
        estimatedEffort: effort,
        affectedEntities: [
          {
            id: topCustomer.id,
            name: topCustomer.name,
            type: "customer",
            detail: `${topCustomer.totalOrders} orders, ${pct.toFixed(1)}% of sales`,
          },
        ],
        evidence,
        status: "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastEvaluatedAt: new Date().toISOString(),
      },
    ]
  }

  return []
}

// ---------------------------------------------------------------------------
// Master Engine Evaluator
// ---------------------------------------------------------------------------

/**
 * Runs all pure recommendation rules against the verified operational context.
 * Returns sorted recommendations ordered by priorityScore descending.
 */
export function evaluateAllRecommendations(
  context: RecommendationEvaluationContext
): RecommendationRecord[] {
  const generated: RecommendationRecord[] = [
    ...evaluateStockoutRiskRule(context),
    ...evaluateDeadStockRule(context),
    ...evaluateRevenueContractionRule(context),
    ...evaluateSupplierRiskRule(context),
    ...evaluateHighReturnRateRule(context),
    ...evaluateExpenseSurgeRule(context),
    ...evaluateCustomerConcentrationRule(context),
  ]

  // Sort deterministically by priorityScore DESC, then title ASC
  return generated.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore
    }
    return a.title.localeCompare(b.title)
  })
}

// ---------------------------------------------------------------------------
// Lifecycle Reconciler
// ---------------------------------------------------------------------------

/**
 * Reconciles newly generated recommendations against existing persisted recommendations:
 * - If an existing recommendation has status 'accepted', 'in_progress', 'completed', or 'dismissed':
 *   ITS STATUS AND USER NOTES ARE PRESERVED. Structured evidence is refreshed.
 * - Historical evidence objects and uncalculated confidence remain unchanged.
 * - Recommendations no longer generated remain available for review and history.
 * - If a recommendation is new, it is returned with status 'pending'.
 */
export function reconcileRecommendations(
  existingRecords: readonly RecommendationRecord[],
  freshEvaluations: readonly RecommendationRecord[]
): RecommendationRecord[] {
  const existingMap = new Map<string, RecommendationRecord>()
  for (const item of existingRecords) {
    existingMap.set(item.dedupeKey, item)
  }

  const result: RecommendationRecord[] = []

  for (const fresh of freshEvaluations) {
    const existing = existingMap.get(fresh.dedupeKey)

    if (existing) {
      // Preserve user decision and state
      result.push({
        ...fresh,
        id: existing.id, // Preserve persistent DB UUID
        status: existing.status,
        dismissedReason: existing.dismissedReason ?? null,
        completedNotes: existing.completedNotes ?? null,
        createdAt: existing.createdAt,
        confidence: existing.confidence === null ? null : fresh.confidence,
        legacyEvidence: existing.legacyEvidence ?? fresh.legacyEvidence,
        updatedAt: new Date().toISOString(),
        lastEvaluatedAt: new Date().toISOString(),
      })
      existingMap.delete(fresh.dedupeKey)
    } else {
      result.push(fresh)
    }
  }

  // Preserve existing recommendations that may no longer be triggered by current rules
  // (e.g. previously completed or dismissed tasks remain in history!)
  for (const leftover of existingMap.values()) {
    result.push(leftover)
  }

  return result.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore
    }
    return a.title.localeCompare(b.title)
  })
}

// ---------------------------------------------------------------------------
// Valid Status Transitions
// ---------------------------------------------------------------------------

const VALID_TRANSITIONS: Record<RecommendationStatus, RecommendationStatus[]> = {
  new: ["accepted", "in_progress", "dismissed", "expired", "pending"],
  reviewed: ["accepted", "in_progress", "dismissed", "pending"],
  pending: ["accepted", "in_progress", "dismissed", "expired"],
  accepted: ["in_progress", "completed", "dismissed", "pending"],
  in_progress: ["completed", "dismissed", "accepted", "pending"],
  completed: ["pending", "in_progress"], // Reopen if needed
  dismissed: ["pending"], // Un-dismiss
  expired: ["pending"],
}

export function isValidStatusTransition(
  from: RecommendationStatus,
  to: RecommendationStatus
): boolean {
  if (from === to) return false
  return VALID_TRANSITIONS[from]?.includes(to) ?? false
}
