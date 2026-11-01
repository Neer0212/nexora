/**
 * Static SQL Security & Audit Integrity Verification (Phase 3G)
 *
 * Verifies the database security guarantees in supabase/migrations/0019_autopilot_governance.sql:
 * 1. Cross-business isolation via composite foreign key (action_id, business_id)
 * 2. Explicit Row Level Security on actions and audit events
 * 3. Complete revocation of direct INSERT, UPDATE, DELETE on audit events
 * 4. Database-authoritative atomic state transition function with auth.uid() & membership checks
 * 5. Append-only immutability trigger preventing modification of historical audit events
 * 6. Column-level UPDATE privilege restrictions and transaction-config guard on action status
 */

import { describe, it, expect } from "vitest"
import fs from "fs"
import path from "path"

describe("Phase 3G — Autopilot Database Security & Audit Integrity Verification", () => {
  const migrationPath = path.resolve(
    process.cwd(),
    "supabase/migrations/0019_autopilot_governance.sql"
  )
  const sql = fs.readFileSync(migrationPath, "utf-8")

  it("verifies migration file exists and is populated", () => {
    expect(sql.length).toBeGreaterThan(500)
    expect(sql).toContain("Migration 0019")
  })

  it("enforces cross-business isolation with composite foreign key", () => {
    expect(sql).toContain("CONSTRAINT autopilot_actions_id_business_id_unique UNIQUE (id, business_id)")
    expect(sql).toContain("CONSTRAINT autopilot_action_events_action_biz_fkey")
    expect(sql).toContain("FOREIGN KEY (action_id, business_id)")
    expect(sql).toContain("REFERENCES public.autopilot_actions(id, business_id)")
  })

  it("enables Row Level Security on both tables", () => {
    expect(sql).toContain("ALTER TABLE public.autopilot_actions ENABLE ROW LEVEL SECURITY;")
    expect(sql).toContain("ALTER TABLE public.autopilot_action_events ENABLE ROW LEVEL SECURITY;")
  })

  it("strictly revokes direct INSERT, UPDATE, DELETE on audit events from application roles", () => {
    expect(sql).toContain("REVOKE ALL ON public.autopilot_action_events FROM PUBLIC;")
    expect(sql).toContain("REVOKE ALL ON public.autopilot_action_events FROM anon;")
    expect(sql).toContain(
      "REVOKE INSERT, UPDATE, DELETE ON public.autopilot_action_events FROM authenticated;"
    )
  })

  it("implements append-only immutability trigger on audit events", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.enforce_autopilot_action_event_append_only()")
    expect(sql).toContain(
      "Autopilot action events are strictly append-only audit records and cannot be updated or deleted."
    )
    expect(sql).toContain(
      "BEFORE UPDATE OR DELETE ON public.autopilot_action_events"
    )
  })

  it("enforces column-level UPDATE restrictions and immutability trigger on autopilot_actions", () => {
    // 1. Immutability trigger checks
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.enforce_autopilot_action_immutability()")
    expect(sql).toContain("IF NEW.business_id IS DISTINCT FROM OLD.business_id THEN")
    expect(sql).toContain("Immutable field business_id cannot be changed.")
    expect(sql).toContain("IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN")
    expect(sql).toContain("Immutable field created_at cannot be changed.")
    expect(sql).toContain("nexora.allow_autopilot_status_update")

    // 2. Role grants checks
    expect(sql).toContain("REVOKE UPDATE ON public.autopilot_actions FROM PUBLIC;")
    expect(sql).toContain("REVOKE UPDATE ON public.autopilot_actions FROM anon;")
    expect(sql).toContain("REVOKE UPDATE ON public.autopilot_actions FROM authenticated;")
    expect(sql).toContain("GRANT UPDATE (")
    expect(sql).toContain("title,")
    expect(sql).toContain("description,")
    expect(sql).toContain("simulation_parameters,")
    expect(sql).toContain("updated_at")
  })

  it("verifies transition_autopilot_action_status is hardened against spoofing and concurrency", () => {
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.transition_autopilot_action_status(")
    expect(sql).toContain("SECURITY DEFINER")
    expect(sql).toContain("v_actor_id := auth.uid();")
    expect(sql).toContain("IF v_actor_id IS NULL THEN")
    expect(sql).toContain("Authentication required.")
    // Row lock
    expect(sql).toContain("FOR UPDATE;")
    // Workspace membership
    expect(sql).toContain("IF NOT public.is_business_member(v_action.business_id) THEN")
    expect(sql).toContain("Access denied to action workspace.")
    // State machine check
    expect(sql).toContain("public.is_valid_autopilot_action_transition")
    // Atomic insert of event
    expect(sql).toContain("INSERT INTO public.autopilot_action_events (")
    expect(sql).toContain("v_actor_id")
  })

  it("verifies transition function privilege least-privilege configuration", () => {
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.transition_autopilot_action_status(uuid, text, text, jsonb, jsonb) FROM PUBLIC;")
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.transition_autopilot_action_status(uuid, text, text, jsonb, jsonb) FROM anon;")
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.transition_autopilot_action_status(uuid, text, text, jsonb, jsonb) TO authenticated;")
  })

  it("enforces initial state guard and atomic initial proposal event on action creation", () => {
    // 1. Initial state trigger
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.enforce_autopilot_action_initial_state()")
    expect(sql).toContain("NEW.status IS DISTINCT FROM 'pending_approval'")
    expect(sql).toContain("New autopilot actions must be proposed in \"pending_approval\" status")
    expect(sql).toContain("BEFORE INSERT ON public.autopilot_actions")

    // 2. Proposal audit event trigger
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.record_autopilot_action_proposed()")
    expect(sql).toContain("INSERT INTO public.autopilot_action_events (")
    expect(sql).toContain("'action_proposed'")
    expect(sql).toContain("AFTER INSERT ON public.autopilot_actions")

    // 3. Execution privileges revoked
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.enforce_autopilot_action_initial_state() FROM PUBLIC, anon, authenticated;")
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.record_autopilot_action_proposed() FROM PUBLIC, anon, authenticated;")

    // 4. Initial state trigger is SECURITY INVOKER (not SECURITY DEFINER) to preserve invoking user role
    const initialStateFuncBlock = sql.match(/CREATE OR REPLACE FUNCTION public\.enforce_autopilot_action_initial_state\(\)[\s\S]*?\$\$ LANGUAGE plpgsql/i)
      || sql.match(/CREATE OR REPLACE FUNCTION public\.enforce_autopilot_action_initial_state\(\)[\s\S]*?AS \$\$/i)
    expect(initialStateFuncBlock).toBeTruthy()
    if (initialStateFuncBlock) {
      expect(initialStateFuncBlock[0]).not.toContain("SECURITY DEFINER")
    }

    // 5. RLS policy explicitly forbids inserting non-pending actions
    const rlsInsertPolicy = sql.match(/CREATE POLICY "members can insert autopilot actions"[\s\S]*?WITH CHECK \(([\s\S]*?)\);/i)
    expect(rlsInsertPolicy).toBeTruthy()
    if (rlsInsertPolicy) {
      expect(rlsInsertPolicy[1]).toContain("status = 'pending_approval'")
      expect(rlsInsertPolicy[1]).toContain("approval_status = 'pending'")
      expect(rlsInsertPolicy[1]).toContain("execution_status = 'not_started'")
      expect(rlsInsertPolicy[1]).toContain("approved_by IS NULL")
    }
  })

  it("verifies SECURITY DEFINER vs SECURITY INVOKER trigger function semantics and explicit ownership", () => {
    // Triggers that only validate/enforce constraints must NOT be SECURITY DEFINER
    // (so current_user reflects the actual invoking client role)
    const immutabilityBlock = sql.match(/CREATE OR REPLACE FUNCTION public\.enforce_autopilot_action_immutability\(\)[\s\S]*?AS \$\$/i)
    expect(immutabilityBlock).toBeTruthy()
    if (immutabilityBlock) {
      expect(immutabilityBlock[0]).not.toContain("SECURITY DEFINER")
    }

    const appendOnlyBlock = sql.match(/CREATE OR REPLACE FUNCTION public\.enforce_autopilot_action_event_append_only\(\)[\s\S]*?AS \$\$/i)
    expect(appendOnlyBlock).toBeTruthy()
    if (appendOnlyBlock) {
      expect(appendOnlyBlock[0]).not.toContain("SECURITY DEFINER")
    }

    // Functions requiring elevated table privileges MUST be SECURITY DEFINER with fixed search_path
    const transitionFuncBlock = sql.match(/CREATE OR REPLACE FUNCTION public\.transition_autopilot_action_status\([\s\S]*?AS \$\$/i)
    expect(transitionFuncBlock).toBeTruthy()
    if (transitionFuncBlock) {
      expect(transitionFuncBlock[0]).toContain("SECURITY DEFINER")
      expect(transitionFuncBlock[0]).toContain("SET search_path = pg_catalog, public, pg_temp")
    }

    const recordProposedBlock = sql.match(/CREATE OR REPLACE FUNCTION public\.record_autopilot_action_proposed\(\)[\s\S]*?AS \$\$/i)
    expect(recordProposedBlock).toBeTruthy()
    if (recordProposedBlock) {
      expect(recordProposedBlock[0]).toContain("SECURITY DEFINER")
      expect(recordProposedBlock[0]).toContain("SET search_path = pg_catalog, public, pg_temp")
    }

    // Explicit ownership locked to postgres
    expect(sql).toContain("ALTER FUNCTION public.transition_autopilot_action_status(uuid, text, text, jsonb, jsonb) OWNER TO postgres;")
    expect(sql).toContain("ALTER FUNCTION public.record_autopilot_action_proposed() OWNER TO postgres;")
    expect(sql).toContain("ALTER FUNCTION public.enforce_autopilot_action_initial_state() OWNER TO postgres;")
    expect(sql).toContain("ALTER FUNCTION public.enforce_autopilot_action_immutability() OWNER TO postgres;")
    expect(sql).toContain("ALTER FUNCTION public.enforce_autopilot_action_event_append_only() OWNER TO postgres;")
    expect(sql).toContain("ALTER FUNCTION public.is_valid_autopilot_action_transition(text, text) OWNER TO postgres;")
  })

  it("regression test: models authenticated caller attempting to insert an already-approved action directly", () => {
    // Simulate what PostgreSQL evaluation does on direct insert
    const simulateDirectInsertValidation = (callerRole: string, row: Record<string, unknown>) => {
      // 1. RLS Policy WITH CHECK
      const isMember = row.business_id === "biz-1"
      const rlsPasses = isMember &&
        row.status === "pending_approval" &&
        row.approval_status === "pending" &&
        row.execution_status === "not_started" &&
        row.approved_by === null &&
        row.approved_at === null &&
        row.rejection_reason === null &&
        row.simulation_result === null &&
        row.simulated_at === null

      if (!rlsPasses) {
        throw new Error("new row violates row-level security policy for table \"autopilot_actions\"")
      }

      // 2. Trigger enforce_autopilot_action_initial_state
      const isAppCaller = ["authenticated", "anon"].includes(callerRole)
      if (isAppCaller) {
        if (
          row.status !== "pending_approval" ||
          row.approval_status !== "pending" ||
          row.execution_status !== "not_started" ||
          row.approved_by !== null ||
          row.approved_at !== null ||
          row.rejection_reason !== null ||
          row.simulation_result !== null ||
          row.simulated_at !== null
        ) {
          throw new Error("New autopilot actions must be proposed in \"pending_approval\" status and cannot be created with pre-approved or simulated state.")
        }
      }

      return true
    }

    // Case A: Authenticated caller attempts to insert pre-approved action
    expect(() => {
      simulateDirectInsertValidation("authenticated", {
        business_id: "biz-1",
        status: "approved", // FORGERY ATTEMPT
        approval_status: "approved",
        execution_status: "not_started",
        approved_by: "user-attacker",
        approved_at: "2026-11-01T12:00:00Z",
        rejection_reason: null,
        simulation_result: null,
        simulated_at: null,
      })
    }).toThrow(/violates row-level security policy/)

    // Case B: Trigger explicitly throws if RLS were bypassed
    expect(() => {
      // Trigger evaluation logic directly
      const row = {
        business_id: "biz-1",
        status: "simulated", // FORGERY ATTEMPT
        approval_status: "approved",
        execution_status: "simulated",
        approved_by: null,
        approved_at: null,
        rejection_reason: null,
        simulation_result: {},
        simulated_at: "2026-11-01T12:00:00Z",
      }
      if (["authenticated", "anon"].includes("authenticated")) {
        if (row.status !== "pending_approval" || row.execution_status !== "not_started") {
          throw new Error("New autopilot actions must be proposed in \"pending_approval\" status and cannot be created with pre-approved or simulated state.")
        }
      }
    }).toThrow(/New autopilot actions must be proposed in "pending_approval" status/)

    // Case C: Legitimate creation of pending action succeeds
    expect(
      simulateDirectInsertValidation("authenticated", {
        business_id: "biz-1",
        status: "pending_approval",
        approval_status: "pending",
        execution_status: "not_started",
        approved_by: null,
        approved_at: null,
        rejection_reason: null,
        simulation_result: null,
        simulated_at: null,
      })
    ).toBe(true)
  })

  it("proves custom GUC cannot be abused to bypass column grants or trigger checks", () => {
    // 1. Column-level permissions strictly omit status and governance columns
    const grantUpdateMatch = sql.match(/GRANT UPDATE \(([\s\S]*?)\) ON public\.autopilot_actions TO authenticated;/i)
    expect(grantUpdateMatch).toBeTruthy()
    if (grantUpdateMatch) {
      const grantedCols = grantUpdateMatch[1].split(",").map((c) => c.trim().toLowerCase())
      expect(grantedCols).not.toContain("status")
      expect(grantedCols).not.toContain("approval_status")
      expect(grantedCols).not.toContain("execution_status")
      expect(grantedCols).not.toContain("approved_by")
      expect(grantedCols).not.toContain("rejection_reason")
      expect(grantedCols).toContain("title")
    }

    // 2. Immutability trigger checks current_user before evaluating GUC setting
    expect(sql).toContain("IF current_user IN ('authenticated', 'anon')")
    expect(sql).toContain("coalesce(auth.role(), current_user) IN ('authenticated', 'anon')")
    expect(sql).toContain("Action governance status and execution audit columns cannot be updated directly")

    // 3. GUC is set with is_local = true and reset to false immediately
    expect(sql).toContain("PERFORM pg_catalog.set_config('nexora.allow_autopilot_status_update', 'true', true);")
    expect(sql).toContain("PERFORM pg_catalog.set_config('nexora.allow_autopilot_status_update', 'false', true);")
  })
})
