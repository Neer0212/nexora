/**
 * Nexora — Unified authenticated workspace data fetcher.
 *
 * Eliminates the repeated auth → membership → business → datasets → rows
 * pattern from every server-side page.
 */

import { createClient } from "@/lib/supabase/server"
import { type IndustryId, type IndustryConfig, getIndustryConfig } from "@/lib/industries"
import {
  type DatasetInfo,
  type ClassifiedRow,
  classifyRows,
} from "./dataset-utils"
import type { OperationalDataSource } from "./pos-integration"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type WorkspaceContext = {
  userId: string
  userEmail: string
  businessId: string
  businessName: string
  currencyCode: string
  role: string
  industry: IndustryId
  businessType: string | null
  industryConfig: IndustryConfig
}

export type WorkspaceData = {
  context: WorkspaceContext
  datasets: DatasetInfo[]
  rows: ClassifiedRow[]
}

type RawStoredRow = {
  dataset_id: string
  row_number: number
  row_data: unknown
}

// ---------------------------------------------------------------------------
// Context Resolution
// ---------------------------------------------------------------------------

/**
 * Resolve the authenticated workspace context.
 *
 * Throws structured errors:
 * - `AUTH_REQUIRED` — no authenticated user
 * - `BUSINESS_REQUIRED` — user has no business membership
 * - Other errors from Supabase propagate as-is
 */
export async function getWorkspaceContext(): Promise<WorkspaceContext> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error("AUTH_REQUIRED")
  }

  const { data: membership, error: membershipError } = await supabase
    .from("business_users")
    .select("business_id, role")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle()

  if (membershipError) throw new Error(membershipError.message)
  if (!membership) throw new Error("BUSINESS_REQUIRED")

  const { data: business, error: businessError } = await supabase
    .from("businesses")
    .select("id, name, currency_code, industry, business_type")
    .eq("id", membership.business_id)
    .single()

  if (businessError || !business) {
    throw new Error(businessError?.message || "Business could not be loaded.")
  }

  const industryConfig = getIndustryConfig(business.industry)

  return {
    userId: user.id,
    userEmail: user.email ?? "",
    businessId: business.id,
    businessName: business.name,
    currencyCode: business.currency_code || "INR",
    role: membership.role,
    industry: industryConfig.id,
    businessType: business.business_type ?? null,
    industryConfig,
  }
}

// ---------------------------------------------------------------------------
// Dataset Fetching
// ---------------------------------------------------------------------------

/**
 * Fetch all ready datasets for a business.
 */
export async function getWorkspaceDatasets(
  businessId: string,
  validateResponse = false
): Promise<DatasetInfo[]> {
  const supabase = await createClient()

  const { data: datasets, error } = await supabase
    .from("datasets")
    .select("id, name, file_name, row_count, status, created_at")
    .eq("business_id", businessId)
    .eq("status", "ready")
    .order("created_at", { ascending: false })
    .limit(50)

  if (error) throw new Error(error.message)

  if (validateResponse && !Array.isArray(datasets)) {
    throw new Error("Workspace datasets response was unusable.")
  }

  return (datasets ?? []).map((d) => ({
    id: d.id,
    name: d.name,
    fileName: d.file_name,
    rowCount: d.row_count,
    status: d.status,
    createdAt: d.created_at,
  }))
}

/**
 * Fetch all dataset rows for a business, classified by domain.
 *
 * This is the main data loading function that combines:
 * 1. Fetch all ready datasets
 * 2. Fetch all rows for those datasets
 * 3. Append operational data (POS sales, expenses, products, suppliers, projects)
 * 4. Classify each row by its dataset's domain
 *
 * `operationalSources` is an opt-in narrow selection. Omitting it preserves the
 * complete operational dataset contract used by existing workspace consumers.
 */
export async function getWorkspaceData(options: {
  strict?: boolean
  validateSources?: boolean
  operationalSources?: readonly OperationalDataSource[]
} = {}): Promise<WorkspaceData> {
  const context = await getWorkspaceContext()
  const datasets = await getWorkspaceDatasets(context.businessId, options.validateSources)
  const datasetIds = datasets.map((d) => d.id)

  let rawStoredRows: RawStoredRow[] = []
  if (datasetIds.length > 0) {
    const supabase = await createClient()

    const { data: stored, error } = await supabase
      .from("dataset_rows")
      .select("dataset_id, row_number, row_data")
      .eq("business_id", context.businessId)
      .in("dataset_id", datasetIds)
      .order("row_number", { ascending: true })

    if (error) throw new Error(error.message)
    if (options.validateSources && !Array.isArray(stored)) {
      throw new Error("Workspace rows response was unusable.")
    }
    rawStoredRows = (stored ?? []) as RawStoredRow[]
    if (options.validateSources && rawStoredRows.some((row) =>
      !row || typeof row.dataset_id !== "string" || !Number.isInteger(row.row_number)
      || !row.row_data || typeof row.row_data !== "object" || Array.isArray(row.row_data)
    )) {
      throw new Error("Workspace rows contained unusable records.")
    }
  }

  // Transform format to match what appendOperationalData expects
  let unifiedRows: { datasetId: string; rowNumber: number; row: Record<string, unknown> }[] = rawStoredRows.map((r, i) => ({
    datasetId: r.dataset_id,
    rowNumber: i,
    row: (r.row_data ?? {}) as Record<string, unknown>
  }))

  const { appendOperationalData } = await import("@/lib/pos-integration")
  unifiedRows = await appendOperationalData(context.businessId, unifiedRows, {
    strict: options.strict,
    validateSources: options.validateSources,
    sources: options.operationalSources,
  })

  // Map back to RawStoredRow shape for classification
  const rowsToClassify: RawStoredRow[] = unifiedRows.map((r, i) => ({
    dataset_id: r.datasetId,
    row_number: i,
    row_data: r.row,
  }))

  const salesCount = unifiedRows.filter((r) => r.datasetId === "pos-sales").length
  const expensesCount = unifiedRows.filter((r) => r.datasetId === "pos-expenses").length
  const inventoryCount = unifiedRows.filter((r) => r.datasetId === "pos-inventory").length
  const movementsCount = unifiedRows.filter((r) => r.datasetId === "pos-inventory-movements").length
  const suppliersCount = unifiedRows.filter((r) => r.datasetId === "pos-suppliers").length
  const purchasesCount = unifiedRows.filter((r) => r.datasetId === "pos-purchases").length
  const projectsCount = unifiedRows.filter((r) => r.datasetId === "pos-projects").length

  const allDatasets = [
    ...datasets,
    { id: "pos-sales", name: "POS Sales Data", fileName: "pos-system", rowCount: salesCount, status: "ready", createdAt: new Date().toISOString() },
    { id: "pos-expenses", name: "POS Expenses Data", fileName: "pos-system", rowCount: expensesCount, status: "ready", createdAt: new Date().toISOString() },
    { id: "pos-inventory", name: "POS Inventory Data", fileName: "pos-system", rowCount: inventoryCount, status: "ready", createdAt: new Date().toISOString() },
    { id: "pos-inventory-movements", name: "Operational Stock Movements", fileName: "operational-ledger", rowCount: movementsCount, status: "ready", createdAt: new Date().toISOString() },
    { id: "pos-suppliers", name: "Operational Suppliers", fileName: "operational-ledger", rowCount: suppliersCount, status: "ready", createdAt: new Date().toISOString() },
    { id: "pos-purchases", name: "Operational Purchases", fileName: "operational-ledger", rowCount: purchasesCount, status: "ready", createdAt: new Date().toISOString() },
    { id: "pos-projects", name: "Operational Projects", fileName: "operational-ledger", rowCount: projectsCount, status: "ready", createdAt: new Date().toISOString() },
  ]

  const rows = classifyRows(allDatasets, rowsToClassify)

  return { context, datasets: allDatasets, rows }
}

/**
 * Fetch all datasets for a business (all statuses, for Data Hub).
 */
export async function getAllDatasets(businessId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("datasets")
    .select("id, name, file_name, row_count, column_count, status, created_at, source_type, schema_definition, created_by")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(50)

  if (error) throw new Error(error.message)
  return data ?? []
}
