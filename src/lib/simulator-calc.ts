/**
 * Nexora — Deterministic Scenario Calculation Engine (Phase 3D.2)
 *
 * Pure, deterministic TypeScript calculation engine for the Nexora Decision Simulator.
 * Models operational and financial what-if assumptions against a verified operational baseline.
 *
 * INVARIANTS:
 * 1. Pure TypeScript: Independent of React, Next.js, and database/network access.
 * 2. Immutable: Never mutates input baseline or assumption objects.
 * 3. Type-Safe Availability: Explicitly distinguishes genuine zero from unavailable,
 *    insufficient evidence, and undefined calculations (e.g. division by zero).
 * 4. Deterministic: Given identical baseline and assumptions, outputs are strictly identical.
 */

// ---------------------------------------------------------------------------
// Constants & Metadata
// ---------------------------------------------------------------------------

export const SIMULATOR_MODEL_VERSION = "1.0.0" as const
export const SIMULATOR_MODEL_NAME = "Nexora Deterministic Scenario Engine" as const

export const ASSUMPTION_BOUNDS = {
  MIN_DELTA: -0.50, // -50%
  MAX_DELTA: 0.50,  // +50%
} as const

/** Allowed floating-point tolerance for product units vs aggregate units reconciliation. */
export const RECONCILIATION_TOLERANCE = 0.001 as const

// ---------------------------------------------------------------------------
// Discriminated Result Types
// ---------------------------------------------------------------------------

export type CalculationStatus =
  | "available"
  | "unavailable"
  | "insufficient_evidence"
  | "undefined"

export type MetricResult<T = number> =
  | {
      status: "available"
      value: T
      reason?: never
    }
  | {
      status: "unavailable"
      value?: never
      reason: string
    }
  | {
      status: "insufficient_evidence"
      value?: never
      reason: string
    }
  | {
      status: "undefined"
      value?: never
      reason: string
    }

export const available = <T>(value: T): MetricResult<T> => ({
  status: "available",
  value,
})

export const unavailable = <T = number>(reason: string): MetricResult<T> => ({
  status: "unavailable",
  reason,
})

export const insufficientEvidence = <T = number>(reason: string): MetricResult<T> => ({
  status: "insufficient_evidence",
  reason,
})

export const undefinedCalculation = <T = number>(reason: string): MetricResult<T> => ({
  status: "undefined",
  reason,
})

// ---------------------------------------------------------------------------
// Input Types
// ---------------------------------------------------------------------------

export interface ScenarioAssumptions {
  /** Selling price adjustment: -0.50 to +0.50 (-50% to +50%), default 0 */
  priceDelta: number
  /** Sales volume adjustment: -0.50 to +0.50 (-50% to +50%), default 0 */
  volumeDelta: number
  /** Product unit cost adjustment: -0.50 to +0.50 (-50% to +50%), default 0 */
  unitCostDelta: number
  /** Operating expense adjustment: -0.50 to +0.50 (-50% to +50%), default 0 */
  expenseDelta: number
}

export interface ProductBaselineInput {
  productId: string
  productName: string
  baselineUnitsSold: number
  currentProductUnitCost?: number | null
  currentStock?: number | null
}

export interface ScenarioBaselineInput {
  grossSales?: number | null
  returns?: number | null
  unitsSold?: number | null
  operatingExpenses?: number | null
  products?: readonly ProductBaselineInput[] | null
  currencyCode?: string
}

// ---------------------------------------------------------------------------
// Output Types
// ---------------------------------------------------------------------------

export interface ProductFeasibilityResult {
  productId: string
  productName: string
  baselineUnitsSold: number
  projectedDemand: number
  currentProductUnitCost: number | null
  baselineEstimatedCOGS: MetricResult<number>
  projectedEstimatedCOGS: MetricResult<number>
  currentStock: number | null
  potentialShortfall: MetricResult<number>
  hasStockoutRisk: boolean
}

export type InventoryCoverageStatus = "complete" | "partial" | "none"

export type InventoryFeasibilityResult =
  | {
      status: "available"
      coverage: "complete"
      products: ProductFeasibilityResult[]
      totalPotentialShortfallUnits: number
      productsAtRiskCount: number
      untrackedProductCount: 0
    }
  | {
      status: "insufficient_evidence"
      coverage: "partial"
      reason: string
      products: ProductFeasibilityResult[]
      trackedShortfallUnits: number
      productsAtRiskCount: number
      untrackedProductCount: number
      totalPotentialShortfallUnits?: never
    }
  | {
      status: "unavailable"
      coverage: "none"
      reason: string
      products?: never
      totalPotentialShortfallUnits?: never
      trackedShortfallUnits?: never
      productsAtRiskCount?: never
      untrackedProductCount?: never
    }

export interface ScenarioFinancialBlock {
  grossSales: MetricResult<number>
  returns: MetricResult<number>
  netSales: MetricResult<number>
  unitsSold: MetricResult<number>
  estimatedCOGS: MetricResult<number>
  grossProfit: MetricResult<number>
  operatingExpenses: MetricResult<number>
  operatingProfit: MetricResult<number>
  grossMarginPercent: MetricResult<number>
  operatingMarginPercent: MetricResult<number>
}

export interface ScenarioDeltas {
  grossSales: MetricResult<number>
  returns: MetricResult<number>
  netSales: MetricResult<number>
  unitsSold: MetricResult<number>
  estimatedCOGS: MetricResult<number>
  grossProfit: MetricResult<number>
  operatingExpenses: MetricResult<number>
  operatingProfit: MetricResult<number>
  grossMarginPercentagePoints: MetricResult<number>
  operatingMarginPercentagePoints: MetricResult<number>
}

export interface ScenarioResult {
  metadata: {
    modelVersion: string
    modelName: string
    currencyCode: string
  }
  baseline: ScenarioFinancialBlock
  assumptions: ScenarioAssumptions
  projected: ScenarioFinancialBlock
  deltas: ScenarioDeltas
  inventoryFeasibility: InventoryFeasibilityResult
}

// ---------------------------------------------------------------------------
// Rounding Helpers
// ---------------------------------------------------------------------------

/** Round currency amounts to 2 decimal places (standard financial cents precision). */
export function roundCurrency(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100
}

/** Round percentages / percentage points to 2 decimal places. */
export function roundPercent(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100
}

/** Round units sold / demand to 3 decimal places (allowing fractional quantities). */
export function roundUnits(val: number): number {
  return Math.round((val + Number.EPSILON) * 1000) / 1000
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Validates and normalizes scenario assumptions.
 * Rejects non-finite values and values outside [-0.50, +0.50].
 * Defaults omitted assumptions to 0.
 */
export function validateAssumptions(input?: Partial<ScenarioAssumptions> | null): ScenarioAssumptions {
  const assumptions: ScenarioAssumptions = {
    priceDelta: input?.priceDelta ?? 0,
    volumeDelta: input?.volumeDelta ?? 0,
    unitCostDelta: input?.unitCostDelta ?? 0,
    expenseDelta: input?.expenseDelta ?? 0,
  }

  const keys: Array<keyof ScenarioAssumptions> = [
    "priceDelta",
    "volumeDelta",
    "unitCostDelta",
    "expenseDelta",
  ]

  for (const key of keys) {
    const val = assumptions[key]
    if (typeof val !== "number" || !Number.isFinite(val)) {
      throw new TypeError(`Assumption '${key}' must be a finite number. Received: ${String(val)}`)
    }
    if (val < ASSUMPTION_BOUNDS.MIN_DELTA || val > ASSUMPTION_BOUNDS.MAX_DELTA) {
      throw new RangeError(
        `Assumption '${key}' must be between ${ASSUMPTION_BOUNDS.MIN_DELTA} (-50%) and ${ASSUMPTION_BOUNDS.MAX_DELTA} (+50%). Received: ${val}`
      )
    }
  }

  return assumptions
}

/**
 * Validates baseline input structure and numeric constraints.
 * Rejects negative values, non-finite quantities, duplicate product IDs, and malformed product objects.
 * Allows null/undefined for uncollected or disconnected operational metrics without coercing them to zero.
 */
export function validateBaseline(input: ScenarioBaselineInput): void {
  if (!input || typeof input !== "object") {
    throw new TypeError("Scenario baseline input must be a valid object.")
  }

  if (input.grossSales !== null && input.grossSales !== undefined) {
    if (typeof input.grossSales !== "number" || !Number.isFinite(input.grossSales) || input.grossSales < 0) {
      throw new RangeError(`baseline.grossSales must be a finite number >= 0 when provided. Received: ${String(input.grossSales)}`)
    }
  }

  if (input.returns !== null && input.returns !== undefined) {
    if (typeof input.returns !== "number" || !Number.isFinite(input.returns) || input.returns < 0) {
      throw new RangeError(`baseline.returns must be a finite number >= 0 when provided. Received: ${String(input.returns)}`)
    }
  }

  if (input.unitsSold !== null && input.unitsSold !== undefined) {
    if (typeof input.unitsSold !== "number" || !Number.isFinite(input.unitsSold) || input.unitsSold < 0) {
      throw new RangeError(`baseline.unitsSold must be a finite number >= 0 when provided. Received: ${String(input.unitsSold)}`)
    }
  }

  if (input.operatingExpenses !== null && input.operatingExpenses !== undefined) {
    if (typeof input.operatingExpenses !== "number" || !Number.isFinite(input.operatingExpenses) || input.operatingExpenses < 0) {
      throw new RangeError(
        `baseline.operatingExpenses must be a finite number >= 0 when provided. Received: ${String(input.operatingExpenses)}`
      )
    }
  }

  if (input.products !== null && input.products !== undefined) {
    if (!Array.isArray(input.products)) {
      throw new TypeError("baseline.products must be an array when provided.")
    }

    const seenProductIds = new Set<string>()

    for (const [index, p] of input.products.entries()) {
      if (!p || typeof p !== "object") {
        throw new TypeError(`Product at index ${index} must be a valid object.`)
      }
      if (typeof p.productId !== "string" || !p.productId.trim()) {
        throw new TypeError(`Product at index ${index} must have a non-empty string productId.`)
      }
      if (seenProductIds.has(p.productId)) {
        throw new Error(`Duplicate productId '${p.productId}' detected in baseline.products. Product IDs must be unique.`)
      }
      seenProductIds.add(p.productId)

      if (typeof p.baselineUnitsSold !== "number" || !Number.isFinite(p.baselineUnitsSold) || p.baselineUnitsSold < 0) {
        throw new RangeError(`Product '${p.productId}' baselineUnitsSold must be a finite number >= 0.`)
      }
      if (p.currentProductUnitCost !== null && p.currentProductUnitCost !== undefined) {
        if (typeof p.currentProductUnitCost !== "number" || !Number.isFinite(p.currentProductUnitCost) || p.currentProductUnitCost < 0) {
          throw new RangeError(`Product '${p.productId}' currentProductUnitCost must be a finite number >= 0 when provided.`)
        }
      }
      if (p.currentStock !== null && p.currentStock !== undefined) {
        if (typeof p.currentStock !== "number" || !Number.isFinite(p.currentStock) || p.currentStock < 0) {
          throw new RangeError(`Product '${p.productId}' currentStock must be a finite number >= 0 when provided.`)
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Baseline Estimated COGS Computation
// ---------------------------------------------------------------------------

/**
 * Computes baseline estimated COGS from product-level sold quantities and current unit costs.
 *
 * Strict completeness rules:
 * - If unitsSold === 0: returns available(0).
 * - If products are missing or empty while unitsSold > 0: returns unavailable.
 * - If any product with baselineUnitsSold > 0 lacks unit cost: returns insufficient_evidence.
 * - If product unit quantities do not reconcile with aggregate units sold within RECONCILIATION_TOLERANCE
 *   (either total is below OR exceeds aggregate): returns insufficient_evidence.
 */
function computeBaselineEstimatedCOGS(
  unitsSold: number,
  products?: readonly ProductBaselineInput[] | null
): MetricResult<number> {
  if (unitsSold === 0) {
    // Zero units sold deterministically incurs zero cost of goods sold
    return available(0)
  }

  if (!products || products.length === 0) {
    return unavailable("Product catalog and unit cost records are not connected.")
  }

  let totalCoveredUnits = 0
  let totalCogs = 0
  const missingCostProducts: string[] = []

  for (const p of products) {
    if (p.baselineUnitsSold > 0) {
      if (p.currentProductUnitCost === null || p.currentProductUnitCost === undefined) {
        missingCostProducts.push(p.productName || p.productId)
      } else {
        totalCoveredUnits += p.baselineUnitsSold
        totalCogs += p.baselineUnitsSold * p.currentProductUnitCost
      }
    }
  }

  if (missingCostProducts.length > 0) {
    return insufficientEvidence(
      `Product unit costs are missing for sold products: ${missingCostProducts.join(", ")}. Cannot estimate COGS accurately.`
    )
  }

  const discrepancy = Math.abs(totalCoveredUnits - unitsSold)
  if (discrepancy > RECONCILIATION_TOLERANCE) {
    if (totalCoveredUnits < unitsSold) {
      return insufficientEvidence(
        `Product records account for ${roundUnits(totalCoveredUnits)} units, which does not fully cover aggregate units sold (${unitsSold}) by ${roundUnits(unitsSold - totalCoveredUnits)} units.`
      )
    } else {
      return insufficientEvidence(
        `Product records account for ${roundUnits(totalCoveredUnits)} units, which exceeds aggregate units sold (${unitsSold}) by ${roundUnits(totalCoveredUnits - unitsSold)} units.`
      )
    }
  }

  return available(roundCurrency(totalCogs))
}

// ---------------------------------------------------------------------------
// Inventory Feasibility Computation
// ---------------------------------------------------------------------------

function computeInventoryFeasibility(
  products: readonly ProductBaselineInput[] | null | undefined,
  volumeDelta: number,
  unitCostDelta: number
): InventoryFeasibilityResult {
  if (!products || products.length === 0) {
    return {
      status: "unavailable",
      coverage: "none",
      reason: "Product-level sales and inventory records are not connected.",
    }
  }

  const results: ProductFeasibilityResult[] = []
  let totalTrackedShortfall = 0
  let atRiskCount = 0
  let untrackedStockCount = 0

  for (const p of products) {
    // Projected demand cannot be negative
    const projectedDemand = roundUnits(Math.max(0, p.baselineUnitsSold * (1 + volumeDelta)))

    // Line-item baseline and projected estimated COGS
    const hasCost = p.currentProductUnitCost !== null && p.currentProductUnitCost !== undefined
    const baselineEstimatedCOGS: MetricResult<number> = hasCost
      ? available(roundCurrency(p.baselineUnitsSold * p.currentProductUnitCost!))
      : unavailable("Product unit cost not tracked or unavailable.")

    const projectedEstimatedCOGS: MetricResult<number> = hasCost
      ? available(roundCurrency(p.baselineUnitsSold * (1 + volumeDelta) * p.currentProductUnitCost! * (1 + unitCostDelta)))
      : unavailable("Product unit cost not tracked or unavailable.")

    if (p.currentStock === null || p.currentStock === undefined) {
      untrackedStockCount++
      results.push({
        productId: p.productId,
        productName: p.productName,
        baselineUnitsSold: p.baselineUnitsSold,
        projectedDemand,
        currentProductUnitCost: p.currentProductUnitCost ?? null,
        baselineEstimatedCOGS,
        projectedEstimatedCOGS,
        currentStock: null,
        potentialShortfall: unavailable(`Current stock level is not tracked for product '${p.productName || p.productId}'.`),
        hasStockoutRisk: false,
      })
    } else {
      const shortfall = roundUnits(Math.max(0, projectedDemand - p.currentStock))
      const hasRisk = shortfall > 0

      if (hasRisk) {
        atRiskCount++
        totalTrackedShortfall += shortfall
      }

      results.push({
        productId: p.productId,
        productName: p.productName,
        baselineUnitsSold: p.baselineUnitsSold,
        projectedDemand,
        currentProductUnitCost: p.currentProductUnitCost ?? null,
        baselineEstimatedCOGS,
        projectedEstimatedCOGS,
        currentStock: p.currentStock,
        potentialShortfall: available(shortfall),
        hasStockoutRisk: hasRisk,
      })
    }
  }

  if (untrackedStockCount > 0) {
    return {
      status: "insufficient_evidence",
      coverage: "partial",
      reason: `Inventory feasibility is partially tracked (${untrackedStockCount} of ${products.length} products lack stock tracking). Tracked shortfall of ${roundUnits(totalTrackedShortfall)} units cannot be verified as a complete total.`,
      products: results,
      trackedShortfallUnits: roundUnits(totalTrackedShortfall),
      productsAtRiskCount: atRiskCount,
      untrackedProductCount: untrackedStockCount,
    }
  }

  return {
    status: "available",
    coverage: "complete",
    products: results,
    totalPotentialShortfallUnits: roundUnits(totalTrackedShortfall),
    productsAtRiskCount: atRiskCount,
    untrackedProductCount: 0,
  }
}

// ---------------------------------------------------------------------------
// Main Scenario Engine Calculation
// ---------------------------------------------------------------------------

/**
 * Pure, deterministic scenario calculation function.
 *
 * Computes baseline metrics, applies user assumptions according to approved
 * business formulas, and calculates simulated outputs and deltas.
 *
 * @param baseline - Frozen historical operational baseline input.
 * @param userAssumptions - Optional user assumption deltas (defaults to 0%).
 * @returns Complete ScenarioResult with baseline, projected, deltas, and inventory feasibility.
 */
export function calculateScenario(
  baseline: ScenarioBaselineInput,
  userAssumptions?: Partial<ScenarioAssumptions> | null
): ScenarioResult {
  // 1. Validation & normalization (pure, immutable)
  validateBaseline(baseline)
  const assumptions = validateAssumptions(userAssumptions)

  const currencyCode = baseline.currencyCode || "USD"

  // ── Baseline Block ───────────────────────────────────────────────────────────
  const baseGrossSales: MetricResult<number> =
    baseline.grossSales !== null && baseline.grossSales !== undefined
      ? available(roundCurrency(baseline.grossSales))
      : unavailable("Baseline gross sales data is not connected or unavailable.")

  const baseReturns: MetricResult<number> =
    baseline.returns !== null && baseline.returns !== undefined
      ? available(roundCurrency(baseline.returns))
      : unavailable("Baseline returns data is not connected or unavailable.")

  const baseNetSales: MetricResult<number> =
    baseGrossSales.status === "available" && baseReturns.status === "available"
      ? available(roundCurrency(baseGrossSales.value - baseReturns.value))
      : unavailable("Baseline net sales requires both gross sales and returns data.")

  const baseUnitsSold: MetricResult<number> =
    baseline.unitsSold !== null && baseline.unitsSold !== undefined
      ? available(roundUnits(baseline.unitsSold))
      : unavailable("Baseline units sold data is not connected or unavailable.")

  const baseEstimatedCOGS: MetricResult<number> =
    baseUnitsSold.status === "available"
      ? computeBaselineEstimatedCOGS(baseUnitsSold.value, baseline.products)
      : unavailable("Baseline COGS requires available units sold.")

  const baseGrossProfit: MetricResult<number> =
    baseNetSales.status === "available" && baseEstimatedCOGS.status === "available"
      ? available(roundCurrency(baseNetSales.value - baseEstimatedCOGS.value))
      : unavailable("Gross profit requires both net sales and COGS to be available.")

  const baseOpEx: MetricResult<number> =
    baseline.operatingExpenses !== null && baseline.operatingExpenses !== undefined
      ? available(roundCurrency(baseline.operatingExpenses))
      : unavailable("Operating expense records not connected.")

  const baseOperatingProfit: MetricResult<number> =
    baseGrossProfit.status === "available" && baseOpEx.status === "available"
      ? available(roundCurrency(baseGrossProfit.value - baseOpEx.value))
      : unavailable("Operating profit requires both gross profit and operating expenses.")

  const baseGrossMarginPercent: MetricResult<number> =
    baseGrossProfit.status === "available" && baseNetSales.status === "available"
      ? baseNetSales.value === 0
        ? undefinedCalculation("Gross margin is undefined when net sales is zero.")
        : available(roundPercent((baseGrossProfit.value / baseNetSales.value) * 100))
      : unavailable("Gross margin requires available gross profit and net sales.")

  const baseOperatingMarginPercent: MetricResult<number> =
    baseOperatingProfit.status === "available" && baseNetSales.status === "available"
      ? baseNetSales.value === 0
        ? undefinedCalculation("Operating margin is undefined when net sales is zero.")
        : available(roundPercent((baseOperatingProfit.value / baseNetSales.value) * 100))
      : unavailable("Operating margin requires available operating profit and net sales.")

  const baselineBlock: ScenarioFinancialBlock = {
    grossSales: baseGrossSales,
    returns: baseReturns,
    netSales: baseNetSales,
    unitsSold: baseUnitsSold,
    estimatedCOGS: baseEstimatedCOGS,
    grossProfit: baseGrossProfit,
    operatingExpenses: baseOpEx,
    operatingProfit: baseOperatingProfit,
    grossMarginPercent: baseGrossMarginPercent,
    operatingMarginPercent: baseOperatingMarginPercent,
  }

  // ── Projected Block ──────────────────────────────────────────────────────────
  // Approved formula: projectedGrossSales = baselineGrossSales * (1 + priceDelta) * (1 + volumeDelta)
  const projGrossSales: MetricResult<number> =
    baseGrossSales.status === "available"
      ? available(roundCurrency(baseGrossSales.value * (1 + assumptions.priceDelta) * (1 + assumptions.volumeDelta)))
      : baseGrossSales

  // Approved formula: projectedReturns = baselineReturns * (1 + volumeDelta)
  const projReturns: MetricResult<number> =
    baseReturns.status === "available"
      ? available(roundCurrency(baseReturns.value * (1 + assumptions.volumeDelta)))
      : baseReturns

  // Approved formula: projectedNetSales = projectedGrossSales - projectedReturns
  const projNetSales: MetricResult<number> =
    projGrossSales.status === "available" && projReturns.status === "available"
      ? available(roundCurrency(projGrossSales.value - projReturns.value))
      : unavailable("Projected net sales requires both projected gross sales and projected returns.")

  // Approved formula: projectedUnits = baselineUnitsSold * (1 + volumeDelta)
  const projUnits: MetricResult<number> =
    baseUnitsSold.status === "available"
      ? available(roundUnits(Math.max(0, baseUnitsSold.value * (1 + assumptions.volumeDelta))))
      : baseUnitsSold

  // Approved formula: projectedEstimatedCOGS = baselineEstimatedCOGS * (1 + volumeDelta) * (1 + unitCostDelta)
  const projEstimatedCOGS: MetricResult<number> =
    baseEstimatedCOGS.status === "available"
      ? available(
          roundCurrency(
            baseEstimatedCOGS.value * (1 + assumptions.volumeDelta) * (1 + assumptions.unitCostDelta)
          )
        )
      : baseEstimatedCOGS

  // Approved formula: projectedGrossProfit = projectedNetSales - projectedEstimatedCOGS
  const projGrossProfit: MetricResult<number> =
    projNetSales.status === "available" && projEstimatedCOGS.status === "available"
      ? available(roundCurrency(projNetSales.value - projEstimatedCOGS.value))
      : unavailable("Projected gross profit requires both projected net sales and COGS.")

  // Approved formula: projectedOperatingExpenses = baselineOperatingExpenses * (1 + expenseDelta)
  const projOpEx: MetricResult<number> =
    baseOpEx.status === "available"
      ? available(roundCurrency(baseOpEx.value * (1 + assumptions.expenseDelta)))
      : baseOpEx

  // Approved formula: projectedOperatingProfit = projectedGrossProfit - projectedOperatingExpenses
  const projOperatingProfit: MetricResult<number> =
    projGrossProfit.status === "available" && projOpEx.status === "available"
      ? available(roundCurrency(projGrossProfit.value - projOpEx.value))
      : unavailable("Projected operating profit requires both gross profit and operating expenses.")

  // Approved formula: Gross margin = projectedGrossProfit / projectedNetSales * 100
  const projGrossMarginPercent: MetricResult<number> =
    projGrossProfit.status === "available" && projNetSales.status === "available"
      ? projNetSales.value === 0
        ? undefinedCalculation("Gross margin is undefined when projected net sales is zero.")
        : available(roundPercent((projGrossProfit.value / projNetSales.value) * 100))
      : unavailable("Projected gross margin requires available gross profit and net sales.")

  // Approved formula: Operating margin = projectedOperatingProfit / projectedNetSales * 100
  const projOperatingMarginPercent: MetricResult<number> =
    projOperatingProfit.status === "available" && projNetSales.status === "available"
      ? projNetSales.value === 0
        ? undefinedCalculation("Operating margin is undefined when projected net sales is zero.")
        : available(roundPercent((projOperatingProfit.value / projNetSales.value) * 100))
      : unavailable("Projected operating margin requires available operating profit and net sales.")

  const projectedBlock: ScenarioFinancialBlock = {
    grossSales: projGrossSales,
    returns: projReturns,
    netSales: projNetSales,
    unitsSold: projUnits,
    estimatedCOGS: projEstimatedCOGS,
    grossProfit: projGrossProfit,
    operatingExpenses: projOpEx,
    operatingProfit: projOperatingProfit,
    grossMarginPercent: projGrossMarginPercent,
    operatingMarginPercent: projOperatingMarginPercent,
  }

  // ── Deltas Block ─────────────────────────────────────────────────────────────
  function computeDelta(
    base: MetricResult<number>,
    proj: MetricResult<number>,
    roundFn: (v: number) => number = roundCurrency
  ): MetricResult<number> {
    if (base.status === "available" && proj.status === "available") {
      return available(roundFn(proj.value - base.value))
    }
    if (base.status === "undefined" || proj.status === "undefined") {
      return undefinedCalculation("Delta is undefined because baseline or projected value is undefined.")
    }
    return unavailable("Delta cannot be computed because baseline or projected value is unavailable.")
  }

  const deltas: ScenarioDeltas = {
    grossSales: computeDelta(baseGrossSales, projGrossSales),
    returns: computeDelta(baseReturns, projReturns),
    netSales: computeDelta(baseNetSales, projNetSales),
    unitsSold: computeDelta(baseUnitsSold, projUnits, roundUnits),
    estimatedCOGS: computeDelta(baseEstimatedCOGS, projEstimatedCOGS),
    grossProfit: computeDelta(baseGrossProfit, projGrossProfit),
    operatingExpenses: computeDelta(baseOpEx, projOpEx),
    operatingProfit: computeDelta(baseOperatingProfit, projOperatingProfit),
    grossMarginPercentagePoints: computeDelta(baseGrossMarginPercent, projGrossMarginPercent, roundPercent),
    operatingMarginPercentagePoints: computeDelta(baseOperatingMarginPercent, projOperatingMarginPercent, roundPercent),
  }

  // ── Inventory Feasibility ────────────────────────────────────────────────────
  const inventoryFeasibility = computeInventoryFeasibility(
    baseline.products,
    assumptions.volumeDelta,
    assumptions.unitCostDelta
  )

  return {
    metadata: {
      modelVersion: SIMULATOR_MODEL_VERSION,
      modelName: SIMULATOR_MODEL_NAME,
      currencyCode,
    },
    baseline: baselineBlock,
    assumptions,
    projected: projectedBlock,
    deltas,
    inventoryFeasibility,
  }
}
