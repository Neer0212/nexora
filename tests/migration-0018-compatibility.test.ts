/**
 * Tests for Nexora Migration 0018 Compatibility & Data Preservation (Phase 2.1 / Phase 2.1B)
 *
 * Verifies that supabase/migrations/0018_recommendations.sql safely evolves
 * the historical 0001_nexora_foundation schema without data loss, table recreation,
 * confidence fabrication, or evidence masking.
 */

import { describe, it, expect } from "vitest"
import fs from "fs"
import path from "path"
import React from "react"
import { renderToString } from "react-dom/server"
import { isValidStatusTransition } from "@/lib/recommendations-engine"
import type { RecommendationRecord } from "@/lib/recommendations-types"
import { RecommendationCard } from "@/components/recommendations/RecommendationCard"
import { RecommendationDetailDrawer } from "@/components/recommendations/RecommendationDetailDrawer"

describe("Phase 2.1B — Migration 0018 Data Integrity & Compatibility", () => {
  const migrationPath = path.resolve(process.cwd(), "supabase/migrations/0018_recommendations.sql")
  const migrationSql = fs.readFileSync(migrationPath, "utf-8")

  describe("Correction C — Prerequisite Assertion & Non-Destructive DDL", () => {
    it("never creates, drops, or replaces the base public.recommendations table", () => {
      // Must not create table (must not have CREATE TABLE IF NOT EXISTS public.recommendations)
      expect(migrationSql).not.toMatch(/CREATE\s+TABLE\s+(IF\s+NOT\s+EXISTS\s+)?public\.recommendations\s*\(/i)
      // Must not drop table
      expect(migrationSql).not.toMatch(/DROP\s+TABLE\s+(IF\s+EXISTS\s+)?public\.recommendations/i)
      expect(migrationSql).not.toMatch(/DROP\s+TABLE.*CASCADE/i)
    })

    it("enforces explicit prerequisite check for public.recommendations from 0001", () => {
      expect(migrationSql).toContain("Prerequisite table public.recommendations from 0001_nexora_foundation.sql does not exist.")
      expect(migrationSql).toMatch(/information_schema\.tables/i)
    })

    it("uses additive ALTER TABLE ... ADD COLUMN IF NOT EXISTS for all new lifecycle fields", () => {
      const expectedColumns = [
        "rule_id",
        "rule_version",
        "dedupe_key",
        "short_description",
        "category",
        "recommended_action",
        "reasoning",
        "priority",
        "priority_score",
        "potential_impact",
        "impact_value",
        "estimated_effort",
        "affected_entities",
        "dismissed_reason",
        "completed_notes",
        "last_evaluated_at",
        "expires_at",
        "impact_level",
        "effort",
      ]

      for (const col of expectedColumns) {
        const regex = new RegExp(`ADD\\s+COLUMN\\s+(IF\\s+NOT\\s+EXISTS\\s+)?${col}\\b`, "i")
        expect(migrationSql).toMatch(regex)
      }
    })

    it("preserves historical Phase A columns without column drops or renames", () => {
      const historicalColumns = ["reason", "evidence", "impact", "confidence", "entity_type", "entity_id"]
      for (const col of historicalColumns) {
        const dropRegex = new RegExp(`DROP\\s+COLUMN.*${col}`, "i")
        expect(migrationSql).not.toMatch(dropRegex)
      }
    })

    it("migrates historical Phase A 'reason' into 'reasoning' without data loss", () => {
      expect(migrationSql).toMatch(/UPDATE\s+public\.recommendations\s+SET\s+reasoning\s*=\s*reason/i)
    })

    it("deterministically backfills dedupe_key for pre-existing records to satisfy uniqueness", () => {
      expect(migrationSql).toMatch(/UPDATE\s+public\.recommendations\s+SET\s+dedupe_key\s*=\s*'legacy:'\s*\|\|\s*id::text/i)
    })

    it("backfills rule_id for legacy records", () => {
      expect(migrationSql).toMatch(/UPDATE\s+public\.recommendations\s+SET\s+rule_id\s*=\s*'RULE_LEGACY_RECORD'/i)
    })
  })

  describe("Correction A — Preserve NULL Confidence & Prevent Fabrication", () => {
    it("does not contain arbitrary 80.00 confidence backfill", () => {
      expect(migrationSql).not.toContain("80.00")
      expect(migrationSql).not.toMatch(/SET\s+confidence\s*=\s*80/i)
    })

    it("does not force NOT NULL on confidence in migration", () => {
      expect(migrationSql).not.toMatch(/ALTER\s+TABLE\s+public\.recommendations\s+ALTER\s+COLUMN\s+confidence\s+SET\s+NOT\s+NULL/i)
    })

    it("preserves nullable confidence from 0001_nexora_foundation.sql", () => {
      expect(migrationSql).toContain("Confidence column remains nullable numeric(5,2)")
    })
  })

  describe("Correction B — Backward-Compatible JSONB Evidence", () => {
    it("sets default for new rows to array format without mutating historical evidence objects", () => {
      expect(migrationSql).toMatch(/ALTER\s+COLUMN\s+evidence\s+SET\s+DEFAULT\s+'\[\]'::jsonb/i)
      // Must not update or fabricate evidence records in SQL
      expect(migrationSql).not.toMatch(/UPDATE\s+public\.recommendations\s+SET\s+evidence\s*=/i)
    })
  })

  describe("Status Evolution & Semantic Compatibility", () => {
    it("safely handles conversion of status from 0001 enum to text without data corruption", () => {
      expect(migrationSql).toMatch(/ALTER\s+COLUMN\s+status\s+TYPE\s+text\s+USING\s+status::text/i)
    })

    it("maps historical 'new' status to 'pending' to align with active lifecycle architecture", () => {
      expect(migrationSql).toMatch(/UPDATE\s+public\.recommendations\s+SET\s+status\s*=\s*'pending'\s+WHERE\s+status\s*=\s*'new'/i)
    })

    it("accommodates both active lifecycle statuses and historical statuses in CHECK constraint", () => {
      const statuses = ["pending", "accepted", "in_progress", "completed", "dismissed", "expired", "new", "reviewed"]
      for (const s of statuses) {
        expect(migrationSql).toContain(`'${s}'`)
      }
    })

    it("accommodates both Phase 3E categories and spec categories in category CHECK constraint", () => {
      const categories = [
        "revenue", "inventory", "supplier", "expense", "operations", "customer",
        "pricing", "marketing", "staffing"
      ]
      for (const cat of categories) {
        expect(migrationSql).toContain(`'${cat}'`)
      }
    })
  })

  describe("Referential Integrity & Constraint Safety", () => {
    it("establishes composite uniqueness (id, business_id) on recommendations before referencing it", () => {
      const uniqueConstraintPos = migrationSql.indexOf("recommendations_id_business_id_unique")
      const foreignKeyPos = migrationSql.indexOf("recommendation_lifecycle_events_rec_biz_fkey")

      expect(uniqueConstraintPos).toBeGreaterThan(0)
      expect(foreignKeyPos).toBeGreaterThan(0)
      expect(uniqueConstraintPos).toBeLessThan(foreignKeyPos)
    })

    it("lifecycle events table enforces composite foreign key (recommendation_id, business_id)", () => {
      expect(migrationSql).toMatch(
        /FOREIGN\s+KEY\s*\(\s*recommendation_id\s*,\s*business_id\s*\)\s*REFERENCES\s+public\.recommendations\s*\(\s*id\s*,\s*business_id\s*\)/i
      )
    })

    it("creates unique dedupe_key per business constraint", () => {
      expect(migrationSql).toMatch(/UNIQUE\s*\(\s*business_id\s*,\s*dedupe_key\s*\)/i)
    })
  })

  describe("RLS & Trigger Collision Prevention", () => {
    it("safely drops old 0001 'members can access recommendations' policy before adding granular policies", () => {
      expect(migrationSql).toMatch(/DROP\s+POLICY\s+IF\s+EXISTS\s+"members can access recommendations"\s+ON\s+public\.recommendations/i)
    })

    it("uses DROP TRIGGER IF EXISTS to avoid duplicate trigger errors", () => {
      expect(migrationSql).toMatch(/DROP\s+TRIGGER\s+IF\s+EXISTS\s+recommendations_set_updated_at/i)
      expect(migrationSql).toMatch(/DROP\s+TRIGGER\s+IF\s+EXISTS\s+recommendations_enforce_immutability/i)
      expect(migrationSql).toMatch(/DROP\s+TRIGGER\s+IF\s+EXISTS\s+recommendation_lifecycle_events_no_update_delete/i)
    })

    it("locks search_path to pg_catalog, public, pg_temp in all functions", () => {
      const searchPathCount = (migrationSql.match(/SET\s+search_path\s*=\s*pg_catalog,\s*public,\s*pg_temp/gi) || []).length
      expect(searchPathCount).toBeGreaterThanOrEqual(4)
    })

    it("locks function ownership to postgres", () => {
      expect(migrationSql).toMatch(/ALTER\s+FUNCTION\s+public\.transition_recommendation_status.*OWNER\s+TO\s+postgres/i)
      expect(migrationSql).toMatch(/ALTER\s+FUNCTION\s+public\.is_valid_recommendation_transition.*OWNER\s+TO\s+postgres/i)
      expect(migrationSql).toMatch(/ALTER\s+FUNCTION\s+public\.enforce_recommendation_immutability.*OWNER\s+TO\s+postgres/i)
      expect(migrationSql).toMatch(/ALTER\s+FUNCTION\s+public\.enforce_lifecycle_event_append_only.*OWNER\s+TO\s+postgres/i)
    })
  })

  describe("Application Compatibility — UI Rendering of Confidence & Evidence", () => {
    const mockRecord: RecommendationRecord = {
      id: "rec-test-1",
      businessId: "biz-1",
      ruleId: "RULE_TEST",
      ruleVersion: "1.0.0",
      dedupeKey: "RULE_TEST:p1",
      title: "Test Recommendation",
      shortDescription: "Short test description",
      category: "inventory",
      recommendedAction: "Order 50 units",
      reasoning: "Stock is low",
      priority: "high",
      priorityScore: 75,
      confidence: null, // Historical NULL confidence
      potentialImpact: "Save $500",
      impactValue: 500,
      estimatedEffort: "low",
      affectedEntities: [],
      evidence: [], // No structured indicators
      legacyEvidence: {
        warehouse_code: "WH-NORTH",
        last_counted_qty: 3,
        threshold: 10,
      },
      status: "pending",
      createdAt: "2026-11-01T00:00:00Z",
      updatedAt: "2026-11-01T00:00:00Z",
      lastEvaluatedAt: "2026-11-01T00:00:00Z",
    }

    it("RecommendationCard displays 'Uncalculated' when confidence is null (does not fabricate 0% or 80%)", () => {
      const html = renderToString(
        React.createElement(RecommendationCard, {
          recommendation: mockRecord,
          isSelected: false,
          onSelect: () => {},
          currencyCode: "INR",
        })
      )
      expect(html).toContain("Uncalculated")
      expect(html).not.toContain("0% Conf.")
      expect(html).not.toContain("80% Conf.")
    })

    it("RecommendationCard displays '{confidence}% Conf.' when confidence is measured", () => {
      const measuredRecord: RecommendationRecord = {
        ...mockRecord,
        confidence: 95,
      }
      const html = renderToString(
        React.createElement(RecommendationCard, {
          recommendation: measuredRecord,
          isSelected: false,
          onSelect: () => {},
          currencyCode: "INR",
        })
      )
      expect(html).toContain("95% Conf.")
    })

    it("RecommendationDetailDrawer renders Legacy / Unstructured Evidence section for object evidence", () => {
      const html = renderToString(
        React.createElement(RecommendationDetailDrawer, {
          recommendation: mockRecord,
          onClose: () => {},
          onUpdateStatus: async () => true,
          onFetchHistory: async () => [],
          isUpdating: false,
        })
      )
      const cleanHtml = html.replace(/<!--.*?-->/g, "")

      // Verified indicators count must remain 0
      expect(cleanHtml).toContain("0 verified indicators")
      // Legacy evidence section must be rendered
      expect(cleanHtml).toContain("Legacy / Unstructured Evidence")
      expect(cleanHtml).toContain("Phase A Context")
      expect(cleanHtml).toContain("WH-NORTH")
      expect(cleanHtml).toContain("last_counted_qty")
      expect(cleanHtml).toContain("Confidence: Uncalculated")
    })

    it("RecommendationDetailDrawer does not render Legacy Evidence section when legacyEvidence is empty or null", () => {
      const noLegacyRecord: RecommendationRecord = {
        ...mockRecord,
        confidence: 90,
        legacyEvidence: null,
        evidence: [
          {
            id: "ev-1",
            source: "inventory",
            type: "operational_record",
            label: "Current On-Hand",
            value: "10 units",
            availability: "available",
            detail: "Warehouse physical count",
          },
        ],
      }

      const html = renderToString(
        React.createElement(RecommendationDetailDrawer, {
          recommendation: noLegacyRecord,
          onClose: () => {},
          onUpdateStatus: async () => true,
          onFetchHistory: async () => [],
          isUpdating: false,
        })
      )
      const cleanHtml = html.replace(/<!--.*?-->/g, "")

      expect(cleanHtml).toContain("1 verified indicator")
      expect(cleanHtml).not.toContain("Legacy / Unstructured Evidence")
      expect(cleanHtml).toContain("Confidence: 90%")
    })
  })

  describe("State Machine Compatibility (Engine & SQL)", () => {
    it("validates standard transitions identically to TypeScript engine", () => {
      expect(isValidStatusTransition("pending", "accepted")).toBe(true)
      expect(isValidStatusTransition("pending", "in_progress")).toBe(true)
      expect(isValidStatusTransition("pending", "dismissed")).toBe(true)
      expect(isValidStatusTransition("pending", "expired")).toBe(true)
      expect(isValidStatusTransition("pending", "completed")).toBe(false)

      expect(isValidStatusTransition("accepted", "in_progress")).toBe(true)
      expect(isValidStatusTransition("accepted", "completed")).toBe(true)
      expect(isValidStatusTransition("accepted", "pending")).toBe(true)

      expect(isValidStatusTransition("in_progress", "completed")).toBe(true)
      expect(isValidStatusTransition("in_progress", "dismissed")).toBe(true)

      expect(isValidStatusTransition("completed", "pending")).toBe(true)
      expect(isValidStatusTransition("dismissed", "pending")).toBe(true)
    })

    it("verifies SQL state machine helper handles historical statuses safely", () => {
      expect(migrationSql).toMatch(/WHEN\s+p_from\s*=\s*'new'\s+AND\s+p_to\s+IN/i)
      expect(migrationSql).toMatch(/WHEN\s+p_from\s*=\s*'reviewed'\s+AND\s+p_to\s+IN/i)
    })
  })
})
