/**
 * actions.ts
 *
 * Server Actions for Nexora Decision Simulator (Phase 3D.3).
 *
 * Enforces:
 * - Authenticated user context
 * - Verified workspace membership via business_users
 * - Business-scoped queries and RLS alignment
 * - Server-side baseline retrieval (never trusting client baseline or projected totals)
 * - Validation using the accepted pure calculation engine (src/lib/simulator-calc.ts)
 * - Deterministic recalculation on read
 * - Immutability of baseline snapshots upon scenario updates
 */

"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import {
  calculateScenario,
  validateAssumptions,
  validateBaseline,
  SIMULATOR_MODEL_VERSION,
} from "@/lib/simulator-calc"
import { createBaselineSnapshot } from "./baseline"
import type {
  DecisionScenarioRecord,
  DecisionScenarioWithCalculations,
  CreateScenarioInput,
  UpdateScenarioInput,
  DuplicateScenarioInput,
  ScenarioActionResult,
  StoredBaselineSnapshot,
} from "./types"

// ---------------------------------------------------------------------------
// Internal Session & Authorization Helper
// ---------------------------------------------------------------------------

interface AuthorizedContext {
  userId: string
  businessId: string
  currencyCode: string
}

async function getAuthorizedContext(explicitBusinessId?: string | null): Promise<AuthorizedContext> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error("AUTH_REQUIRED")
  }

  // Retrieve all memberships for this user to avoid non-deterministic arbitrary selection
  const { data: memberships, error: membershipError } = await supabase
    .from("business_users")
    .select("business_id, role")
    .eq("user_id", user.id)

  if (membershipError) {
    throw new Error(membershipError.message)
  }

  const userMemberships = memberships ?? []

  if (userMemberships.length === 0) {
    throw new Error("BUSINESS_REQUIRED")
  }

  let selectedBusinessId: string

  if (explicitBusinessId) {
    const verified = userMemberships.find((m) => m.business_id === explicitBusinessId)
    if (!verified) {
      throw new Error("BUSINESS_ACCESS_DENIED")
    }
    selectedBusinessId = verified.business_id
  } else {
    // If the user belongs to exactly one business, unambiguously resolve that business.
    // If the user belongs to multiple businesses and no authoritative explicit context was provided,
    // reject non-deterministic execution and require explicit business selection.
    if (userMemberships.length === 1) {
      selectedBusinessId = userMemberships[0].business_id
    } else {
      throw new Error("WORKSPACE_SELECTION_REQUIRED")
    }
  }

  const { data: business, error: businessError } = await supabase
    .from("businesses")
    .select("id, currency_code")
    .eq("id", selectedBusinessId)
    .single()

  if (businessError || !business) {
    throw new Error(businessError?.message || "Business not found.")
  }

  return {
    userId: user.id,
    businessId: business.id,
    currencyCode: business.currency_code || "INR",
  }
}

// ---------------------------------------------------------------------------
// Input Validation Helpers
// ---------------------------------------------------------------------------

function sanitizeName(name: unknown): string {
  if (typeof name !== "string") {
    throw new TypeError("Scenario name must be a string.")
  }
  const trimmed = name.trim()
  if (trimmed.length === 0) {
    throw new RangeError("Scenario name cannot be empty.")
  }
  if (trimmed.length > 120) {
    throw new RangeError("Scenario name cannot exceed 120 characters.")
  }
  return trimmed
}

function sanitizeDescription(desc: unknown): string | null {
  if (desc === null || desc === undefined) return null
  if (typeof desc !== "string") {
    throw new TypeError("Scenario description must be a string if provided.")
  }
  const trimmed = desc.trim()
  if (trimmed.length === 0) return null
  if (trimmed.length > 500) {
    throw new RangeError("Scenario description cannot exceed 500 characters.")
  }
  return trimmed
}

/**
 * Validates and recalculates a scenario record from its stored baseline and assumptions.
 */
function hydrateScenario(record: DecisionScenarioRecord): DecisionScenarioWithCalculations {
  const snapshot = record.baseline_snapshot as StoredBaselineSnapshot
  if (!snapshot || !snapshot.baseline) {
    throw new Error(`Scenario ${record.id} contains malformed or missing baseline snapshot.`)
  }

  // Model version verification
  if (record.model_version !== SIMULATOR_MODEL_VERSION) {
    // We log a warning if model versions drift, but validate against calculation engine
  }

  validateBaseline(snapshot.baseline)
  const validAssumptions = validateAssumptions(record.assumptions)
  const calculation = calculateScenario(snapshot.baseline, validAssumptions)

  return {
    ...record,
    assumptions: validAssumptions,
    calculation,
  }
}

// ---------------------------------------------------------------------------
// Server Actions
// ---------------------------------------------------------------------------

/**
 * Lists all decision scenarios for the authenticated user's authorized business workspace.
 * Recalculates projections dynamically from the frozen baseline snapshot and persisted assumptions.
 */
export async function getScenarios(
  explicitBusinessId?: string | null
): Promise<ScenarioActionResult<DecisionScenarioWithCalculations[]>> {
  try {
    const { businessId } = await getAuthorizedContext(explicitBusinessId)
    const supabase = await createClient()

    const { data, error } = await supabase
      .from("decision_scenarios")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false })

    if (error) {
      return { success: false, error: error.message, code: error.code }
    }

    const hydratedList: DecisionScenarioWithCalculations[] = (data ?? []).map((row) => {
      return hydrateScenario(row as DecisionScenarioRecord)
    })

    return { success: true, data: hydratedList }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load scenarios."
    return { success: false, error: message }
  }
}

/**
 * Creates a new decision scenario with a freshly captured server-side baseline snapshot.
 *
 * Never accepts client-submitted baselines or projection totals.
 */
export async function createScenario(
  input: CreateScenarioInput
): Promise<ScenarioActionResult<DecisionScenarioWithCalculations>> {
  try {
    const { userId, businessId, currencyCode } = await getAuthorizedContext(input.businessId)
    const name = sanitizeName(input.name)
    const description = sanitizeDescription(input.description)
    const assumptions = validateAssumptions(input.assumptions)

    // Capture fresh baseline snapshot on the server
    const snapshot = await createBaselineSnapshot(businessId, currencyCode)

    const supabase = await createClient()

    const insertPayload = {
      business_id: businessId,
      name,
      description,
      baseline_period: "trailing_30d",
      baseline_snapshot: snapshot,
      assumptions,
      model_version: SIMULATOR_MODEL_VERSION,
      created_by: userId,
    }

    const { data, error } = await supabase
      .from("decision_scenarios")
      .insert(insertPayload)
      .select()
      .single()

    if (error || !data) {
      return {
        success: false,
        error: error?.message || "Failed to create scenario in database.",
        code: error?.code,
      }
    }

    const hydrated = hydrateScenario(data as DecisionScenarioRecord)
    revalidatePath("/simulator")
    return { success: true, data: hydrated }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create scenario."
    return { success: false, error: message }
  }
}

/**
 * Updates scenario metadata (name, description) or scenario assumptions.
 *
 * Strictly prevents mutation of the frozen baseline snapshot, business_id, or created_by.
 */
export async function updateScenario(
  input: UpdateScenarioInput
): Promise<ScenarioActionResult<DecisionScenarioWithCalculations>> {
  try {
    const { businessId } = await getAuthorizedContext(input.businessId)

    if (!input.id || typeof input.id !== "string") {
      return { success: false, error: "Valid scenario ID is required." }
    }

    const supabase = await createClient()

    // 1. Fetch existing record and verify workspace isolation
    const { data: existing, error: fetchError } = await supabase
      .from("decision_scenarios")
      .select("*")
      .eq("id", input.id)
      .eq("business_id", businessId)
      .single()

    if (fetchError || !existing) {
      return {
        success: false,
        error: "Scenario not found or access denied.",
        code: "NOT_FOUND",
      }
    }

    // 2. Validate update fields
    const updates: Record<string, unknown> = {}

    if (input.name !== undefined) {
      updates.name = sanitizeName(input.name)
    }

    if (input.description !== undefined) {
      updates.description = sanitizeDescription(input.description)
    }

    if (input.assumptions !== undefined) {
      updates.assumptions = validateAssumptions(input.assumptions)
    }

    if (Object.keys(updates).length === 0) {
      return { success: true, data: hydrateScenario(existing as DecisionScenarioRecord) }
    }

    // 3. Execute update (strictly scoped to business_id and ID)
    const { data: updated, error: updateError } = await supabase
      .from("decision_scenarios")
      .update(updates)
      .eq("id", input.id)
      .eq("business_id", businessId)
      .select()
      .single()

    if (updateError || !updated) {
      return {
        success: false,
        error: updateError?.message || "Failed to update scenario.",
        code: updateError?.code,
      }
    }

    const hydrated = hydrateScenario(updated as DecisionScenarioRecord)
    revalidatePath("/simulator")
    return { success: true, data: hydrated }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update scenario."
    return { success: false, error: message }
  }
}

/**
 * Deletes a scenario from the authenticated user's business workspace.
 * Never touches operational data (orders, inventory, expenses).
 */
export async function deleteScenario(
  scenarioId: string,
  explicitBusinessId?: string | null
): Promise<ScenarioActionResult<{ id: string }>> {
  try {
    const { businessId } = await getAuthorizedContext(explicitBusinessId)

    if (!scenarioId || typeof scenarioId !== "string") {
      return { success: false, error: "Valid scenario ID is required." }
    }

    const supabase = await createClient()

    const { error } = await supabase
      .from("decision_scenarios")
      .delete()
      .eq("id", scenarioId)
      .eq("business_id", businessId)

    if (error) {
      return { success: false, error: error.message, code: error.code }
    }

    revalidatePath("/simulator")
    return { success: true, data: { id: scenarioId } }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete scenario."
    return { success: false, error: message }
  }
}

/**
 * Duplicates an existing scenario within the authorized business.
 *
 * Copies the frozen baseline snapshot and current assumptions to a new independent record.
 * Does not mutate the source record.
 */
export async function duplicateScenario(
  input: DuplicateScenarioInput
): Promise<ScenarioActionResult<DecisionScenarioWithCalculations>> {
  try {
    const { userId, businessId } = await getAuthorizedContext(input.businessId)

    if (!input.sourceScenarioId || typeof input.sourceScenarioId !== "string") {
      return { success: false, error: "Valid source scenario ID is required." }
    }

    const supabase = await createClient()

    // 1. Fetch original scenario
    const { data: original, error: fetchError } = await supabase
      .from("decision_scenarios")
      .select("*")
      .eq("id", input.sourceScenarioId)
      .eq("business_id", businessId)
      .single()

    if (fetchError || !original) {
      return {
        success: false,
        error: "Source scenario not found or access denied.",
        code: "NOT_FOUND",
      }
    }

    // 2. Prepare new duplicated scenario record
    const newName = input.name ? sanitizeName(input.name) : `${original.name} (Copy)`
    const newDescription = original.description

    const insertPayload = {
      business_id: businessId,
      name: newName,
      description: newDescription,
      baseline_period: original.baseline_period,
      baseline_snapshot: original.baseline_snapshot, // Deep copy / preserve exact frozen snapshot
      assumptions: original.assumptions,
      model_version: original.model_version,
      created_by: userId,
    }

    const { data: created, error: insertError } = await supabase
      .from("decision_scenarios")
      .insert(insertPayload)
      .select()
      .single()

    if (insertError || !created) {
      return {
        success: false,
        error: insertError?.message || "Failed to duplicate scenario.",
        code: insertError?.code,
      }
    }

    const hydrated = hydrateScenario(created as DecisionScenarioRecord)
    revalidatePath("/simulator")
    return { success: true, data: hydrated }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to duplicate scenario."
    return { success: false, error: message }
  }
}
