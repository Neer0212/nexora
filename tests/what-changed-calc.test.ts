/**
 * Tests for Nexora What Changed Calculation Engine (Phase 3F)
 *
 * Verifies:
 * - Mathematical precision & delta calculations
 * - Percentage change formulas
 * - Zero-to-positive comparisons (new, not infinity)
 * - Zero-to-zero comparisons (unchanged)
 * - Missing current and missing previous data (unavailable, never converting null to zero)
 * - Negative metric semantics
 * - Non-finite input rejection
 * - Contiguous non-overlapping 30-day window boundaries
 */

import { describe, it, expect } from "vitest"
import {
  calculateDelta,
  computeComparisonWindows,
  normalizeDate,
  addDays,
} from "@/lib/what-changed-calc"

describe("Phase 3F — What Changed Calculation Contract", () => {
  describe("Mathematical Delta & Percentage Invariants", () => {
    it("computes verified positive and negative deltas with exact percentages", () => {
      // 10000 -> 12000 = +20%
      const pos = calculateDelta(12000, 10000)
      expect(pos.isComparable).toBe(true)
      expect(pos.delta).toBe(2000)
      expect(pos.percentage).toBeCloseTo(20.0, 5)
      expect(pos.direction).toBe("increased")

      // 10000 -> 7500 = -25%
      const neg = calculateDelta(7500, 10000)
      expect(neg.isComparable).toBe(true)
      expect(neg.delta).toBe(-2500)
      expect(neg.percentage).toBeCloseTo(-25.0, 5)
      expect(neg.direction).toBe("decreased")
    })

    it("handles genuine zero baseline (previous = 0, current > 0) without infinity", () => {
      const res = calculateDelta(450, 0)
      expect(res.isComparable).toBe(true)
      expect(res.delta).toBe(450)
      expect(res.percentage).toBeNull() // Undefined division by zero
      expect(res.direction).toBe("new")
      expect(res.notes).toContain("New activity")
    })

    it("handles zero-to-zero baseline (previous = 0, current = 0) as unchanged", () => {
      const res = calculateDelta(0, 0)
      expect(res.isComparable).toBe(true)
      expect(res.delta).toBe(0)
      expect(res.percentage).toBe(0)
      expect(res.direction).toBe("unchanged")
    })

    it("never converts missing or null baseline into zero; returns unavailable", () => {
      const missingPrev = calculateDelta(1000, null)
      expect(missingPrev.isComparable).toBe(false)
      expect(missingPrev.delta).toBeNull()
      expect(missingPrev.percentage).toBeNull()
      expect(missingPrev.direction).toBe("unavailable")

      const missingCur = calculateDelta(null, 1000)
      expect(missingCur.isComparable).toBe(false)
      expect(missingCur.delta).toBeNull()
      expect(missingCur.percentage).toBeNull()
      expect(missingCur.direction).toBe("unavailable")

      const bothNull = calculateDelta(null, null)
      expect(bothNull.isComparable).toBe(false)
      expect(bothNull.direction).toBe("unavailable")
    })

    it("rejects non-finite inputs (NaN, Infinity)", () => {
      const nanRes = calculateDelta(NaN, 100)
      expect(nanRes.isComparable).toBe(false)
      expect(nanRes.direction).toBe("unavailable")

      const infRes = calculateDelta(100, Infinity)
      expect(infRes.isComparable).toBe(false)
      expect(infRes.direction).toBe("unavailable")
    })

    it("handles negative metrics (e.g. net loss reduction)", () => {
      // previous was -1000, current is -500: delta is +500
      const res = calculateDelta(-500, -1000)
      expect(res.isComparable).toBe(true)
      expect(res.delta).toBe(500)
      // (( -500 - (-1000) ) / abs(-1000)) * 100 = (500 / 1000) * 100 = 50%
      expect(res.percentage).toBeCloseTo(50, 5)
      expect(res.direction).toBe("increased")
    })

    it("preserves raw precision internally without premature rounding", () => {
      const res = calculateDelta(10.12345678, 5.0)
      expect(res.delta).toBeCloseTo(5.12345678, 8)
      expect(res.percentage).toBeCloseTo(102.4691356, 6)
    })
  })

  describe("Comparison Window Boundaries", () => {
    it("computes exact, contiguous, non-overlapping 30-day windows", () => {
      const { currentWindow, previousWindow } = computeComparisonWindows("2026-10-31")

      // Current 30 days: 2026-10-02 to 2026-10-31
      expect(currentWindow.end).toBe("2026-10-31")
      expect(currentWindow.start).toBe("2026-10-02")
      expect(currentWindow.days).toBe(30)

      // Previous 30 days: 2026-09-02 to 2026-10-01
      expect(previousWindow.end).toBe("2026-10-01")
      expect(previousWindow.start).toBe("2026-09-02")
      expect(previousWindow.days).toBe(30)

      // Verify adjacency: currentStart is 1 day after previousEnd
      expect(addDays(previousWindow.end, 1)).toBe(currentWindow.start)
    })

    it("handles month/year boundary transitions correctly", () => {
      const { currentWindow, previousWindow } = computeComparisonWindows("2026-01-15")

      expect(currentWindow.end).toBe("2026-01-15")
      expect(currentWindow.start).toBe("2025-12-17")
      expect(previousWindow.end).toBe("2025-12-16")
      expect(previousWindow.start).toBe("2025-11-17")
    })

    it("falls back to current UTC date when latestDate is null", () => {
      const { currentWindow, previousWindow } = computeComparisonWindows(null)
      expect(currentWindow.days).toBe(30)
      expect(previousWindow.days).toBe(30)
      expect(normalizeDate(currentWindow.end)).not.toBeNull()
    })
  })
})
