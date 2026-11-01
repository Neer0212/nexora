/**
 * Nexora — What Changed Calculation Contract (Phase 3F)
 *
 * Deterministic mathematical contracts, comparison window alignment,
 * and zero/null-safe delta computations.
 */

import type {
  ComparisonDateWindow,
  ChangeDirection,
} from "./what-changed-types"

/**
 * Safely parse a date string into YYYY-MM-DD.
 */
export function normalizeDate(input: unknown): string | null {
  if (!input) return null
  if (typeof input === "string") {
    // Check YYYY-MM-DD prefix
    const match = input.match(/^(\d{4}-\d{2}-\d{2})/)
    if (match) return match[1]
    const d = new Date(input)
    if (!isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10)
    }
  }
  if (input instanceof Date && !isNaN(input.getTime())) {
    return input.toISOString().slice(0, 10)
  }
  return null
}

/**
 * Add calendar days to a YYYY-MM-DD string.
 */
export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00Z")
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/**
 * Compute contiguous, non-overlapping 30-day comparison windows.
 *
 * Current window: [latestDate - 29 days, latestDate] (30 complete days)
 * Previous window: [latestDate - 59 days, latestDate - 30 days] (30 complete days)
 */
export function computeComparisonWindows(
  referenceLatestDate?: string | null
): { currentWindow: ComparisonDateWindow; previousWindow: ComparisonDateWindow } {
  const todayUtc = new Date().toISOString().slice(0, 10)
  const latest = normalizeDate(referenceLatestDate) || todayUtc

  const currentEnd = latest
  const currentStart = addDays(currentEnd, -29)

  const previousEnd = addDays(currentStart, -1)
  const previousStart = addDays(previousEnd, -29)

  return {
    currentWindow: {
      start: currentStart,
      end: currentEnd,
      days: 30,
    },
    previousWindow: {
      start: previousStart,
      end: previousEnd,
      days: 30,
    },
  }
}

export interface DeltaComputationResult {
  delta: number | null
  percentage: number | null
  direction: ChangeDirection
  isComparable: boolean
  notes?: string
}

/**
 * Computes deterministic difference and percentage change between two values.
 *
 * Explicit Invariants:
 * 1. Missing/null/non-finite inputs -> isComparable: false, delta: null, percentage: null, direction: 'unavailable'.
 *    NEVER converts null or unavailable into zero.
 * 2. previous === 0 and current === 0 -> delta: 0, percentage: 0, direction: 'unchanged'.
 * 3. previous === 0 and current > 0 -> delta: current, percentage: null, direction: 'new' (division by zero avoided).
 * 4. previous === 0 and current < 0 -> delta: current, percentage: null, direction: 'decreased'.
 * 5. previous !== 0 -> percentage = ((current - previous) / abs(previous)) * 100.
 * 6. Preserves raw numerical precision internally.
 */
export function calculateDelta(
  current: number | null | undefined,
  previous: number | null | undefined
): DeltaComputationResult {
  // Reject missing, null, undefined, NaN, or non-finite numbers
  if (
    current === null ||
    current === undefined ||
    previous === null ||
    previous === undefined ||
    typeof current !== "number" ||
    typeof previous !== "number" ||
    !isFinite(current) ||
    !isFinite(previous)
  ) {
    return {
      delta: null,
      percentage: null,
      direction: "unavailable",
      isComparable: false,
      notes: "Baseline or current period data is unavailable for comparison.",
    }
  }

  const delta = current - previous

  // Edge case: Both zero
  if (previous === 0 && current === 0) {
    return {
      delta: 0,
      percentage: 0,
      direction: "unchanged",
      isComparable: true,
      notes: "Metric remained at 0 across both comparison windows.",
    }
  }

  // Edge case: Genuine zero baseline
  if (previous === 0) {
    return {
      delta,
      percentage: null, // Mathematically undefined (x / 0)
      direction: current > 0 ? "new" : "decreased",
      isComparable: true,
      notes:
        current > 0
          ? "New activity observed in current window from zero baseline."
          : "Negative activity from zero baseline.",
    }
  }

  // Standard percentage change formula
  const percentage = (delta / Math.abs(previous)) * 100

  let direction: ChangeDirection = "unchanged"
  if (delta > 0.000001) {
    direction = "increased"
  } else if (delta < -0.000001) {
    direction = "decreased"
  }

  return {
    delta,
    percentage,
    direction,
    isComparable: true,
  }
}

/**
 * Format date window for human-readable display.
 */
export function formatWindowLabel(window: ComparisonDateWindow): string {
  return `${window.start} to ${window.end}`
}
