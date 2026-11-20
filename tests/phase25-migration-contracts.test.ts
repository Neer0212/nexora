import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const sql = (name: string) => readFileSync(`supabase/migrations/${name}`, "utf8")
const boundaries = sql("0022_phase25_integrity_boundaries.sql")
const operations = sql("0023_phase25_atomic_operations.sql")
const decisions = sql("0024_phase25_governed_decisions.sql")

// Source contracts only: these checks DO NOT parse SQL, execute PostgreSQL, or prove RLS.
describe("Phase 2.5 migration source contracts (not database execution)", () => {
  it("keeps enum addition in a separate migration from return execution", () => {
    expect(sql("0020_add_returned_order_status.sql")).toContain("ADD VALUE IF NOT EXISTS 'returned'")
    expect(operations).not.toMatch(/ALTER TYPE/i)
    expect(boundaries).toContain("including committed returned enum value")
  })
  it("removes obsolete financial entry points without cascading dependants", () => {
    expect(operations).toContain("DROP FUNCTION public.process_pos_checkout(uuid,uuid,text,numeric,numeric,numeric,numeric,text,jsonb);")
    expect(operations).toContain("DROP FUNCTION public.process_pos_return(uuid,uuid,text,uuid);")
    expect(operations).not.toMatch(/DROP FUNCTION[^;]*\sCASCADE\s*;/i)
  })
  it("makes sensitive tables RPC-write-only including column grants", () => {
    expect(boundaries).toContain("REVOKE INSERT (%s), UPDATE (%s), REFERENCES (%s)")
    expect(boundaries).toContain("REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public")
    expect(boundaries).toContain("'orders','order_items','payments','purchases','purchase_items'")
    expect(boundaries).toContain("'products','inventory','inventory_transactions','recommendations','autopilot_actions'")
  })
  it("requires scoped idempotency and records cancellation history", () => {
    expect(boundaries).toContain("PRIMARY KEY (business_id,operation,idempotency_key)")
    expect(boundaries).toContain("r.request IS DISTINCT FROM p_request")
    expect(boundaries).toContain("pg_advisory_xact_lock")
    expect(operations).toContain("'purchase_cancel',p_purchase_id")
  })
  it("refuses ambiguous historical receiving and preserves observed inventory", () => {
    expect(operations).toContain("GROUP BY product_id HAVING count(*)>1")
    expect(operations).toContain("Historical purchase lines require review")
    expect(boundaries).toContain("observed_legacy_movement_total")
    expect(boundaries).toContain("t.ledger_version=25")
  })
  it("does not overwrite unknown confidence or object evidence on refresh", () => {
    expect(decisions).toContain("confidence=CASE WHEN recommendations.confidence IS NULL THEN NULL")
    expect(decisions).toContain("WHEN jsonb_typeof(recommendations.evidence)='object' THEN recommendations.evidence")
    expect(decisions).not.toContain("pg_catalog.coalesce")
  })
  it("does not give notification deletion the read permission", () => {
    expect(boundaries).toMatch(/phase25_notifications_read[^;]+FOR SELECT[^;]+,'read'/)
    expect(boundaries).toMatch(/phase25_notifications_write[^;]+FOR ALL[^;]+USING \(public.has_business_permission\(business_id,'workspace.manage'/)
  })
  it("gates proposals and records neutral evidence provenance", () => {
    expect(decisions).toContain("Proposal action type does not match recommendation")
    expect(decisions).toContain("evidence and assumptions require review.")
    expect(decisions).not.toContain("derived from verified operational evidence")
    expect(decisions).toContain("rule_version=excluded.rule_version")
  })
})
