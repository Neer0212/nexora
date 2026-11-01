/**
 * Nexora — Dataset Metadata, Provenance, & Traceability Utilities.
 *
 * Provides metadata resolution, data quality formatting, demo dataset detection,
 * and downstream feature connection mapping.
 *
 * CRITICAL: Never fabricate metadata. If data is absent, state "Not assessed",
 * "Not specified", or "System / Demo Seed" honestly.
 */

export type DatasetMetadataInput = {
  id: string
  name: string
  file_name: string | null
  row_count: number | null
  column_count: number | null
  status: string
  created_at: string
  source_type?: string | null
  created_by?: string | null
  quality_metrics?: {
    validPercent?: string | number
    missingRows?: number
    warnings?: string[]
  } | null
  schema_definition?: Record<string, unknown> | null
  ownerDisplay?: string
}

export type ConnectedFeature = {
  name: string
  href: string
}

/**
 * Checks if a dataset is demo or sample data based on explicit markers.
 */
export function isDemoDataset(dataset: {
  source_type?: string | null
  name?: string | null
  file_name?: string | null
  schema_definition?: Record<string, unknown> | null
}): boolean {
  if (dataset.source_type === "demo") return true
  if (dataset.schema_definition?.is_demo === true) return true

  const name = (dataset.name ?? "").toLowerCase()
  const fileName = (dataset.file_name ?? "").toLowerCase()

  return (
    name.includes("demo") ||
    name.includes("sample") ||
    fileName.includes("demo") ||
    fileName.includes("sample")
  )
}

/**
 * Resolves the source and sheet description.
 */
export function resolveSourceAndSheet(dataset: {
  source_type?: string | null
  file_name?: string | null
  schema_definition?: Record<string, unknown> | null
}): { source: string; sheet: string | null; display: string } {
  const schema = dataset.schema_definition
  const sheetName =
    typeof schema?.sheet_name === "string" && schema.sheet_name.trim() !== ""
      ? schema.sheet_name.trim()
      : null

  let source = "Upload"
  if (dataset.source_type === "pos") {
    source = "POS Ledger"
  } else if (dataset.source_type === "demo") {
    source = "Demo Seed"
  } else if (dataset.source_type && dataset.source_type !== "upload") {
    source = dataset.source_type
  }

  const display = sheetName ? `${source} · Sheet: ${sheetName}` : source

  return { source, sheet: sheetName, display }
}

/**
 * Resolves the owner display text from user and membership context.
 */
export function resolveOwnerDisplay(
  createdById: string | null | undefined,
  currentUserId: string | null | undefined,
  currentUserRole?: string | null,
  memberRoleMap?: Map<string, string>
): string {
  if (!createdById) {
    return "System / Demo Seed"
  }

  if (currentUserId && createdById === currentUserId) {
    return currentUserRole ? `You (${currentUserRole})` : "You"
  }

  if (memberRoleMap && memberRoleMap.has(createdById)) {
    const role = memberRoleMap.get(createdById)
    return `Team Member (${role})`
  }

  return "Team Member"
}

/**
 * Formats data quality metrics honestly. Never fabricates.
 */
export function formatDataQuality(metrics?: {
  validPercent?: string | number
  missingRows?: number
  warnings?: string[]
} | null): {
  assessed: boolean
  validPercent: number | null
  missingRows: number
  summary: string
  statusColor: "emerald" | "amber" | "zinc"
} {
  if (!metrics || metrics.validPercent === undefined || metrics.validPercent === null) {
    return {
      assessed: false,
      validPercent: null,
      missingRows: 0,
      summary: "Not assessed",
      statusColor: "zinc",
    }
  }

  const valid = Number(metrics.validPercent)
  const missing = Number(metrics.missingRows ?? 0)

  if (Number.isNaN(valid)) {
    return {
      assessed: false,
      validPercent: null,
      missingRows: missing,
      summary: "Not assessed",
      statusColor: "zinc",
    }
  }

  const statusColor: "emerald" | "amber" | "zinc" =
    valid >= 95 ? "emerald" : valid >= 80 ? "amber" : "amber"

  const summary = missing > 0
    ? `${valid.toFixed(1)}% valid (${missing.toLocaleString()} rows incomplete)`
    : `${valid.toFixed(1)}% valid`

  return {
    assessed: true,
    validPercent: valid,
    missingRows: missing,
    summary,
    statusColor,
  }
}

/**
 * Maps a dataset classification type to the downstream Nexora features it powers.
 */
export function getConnectedFeatures(kindOrType?: string | null): ConnectedFeature[] {
  const normType = (kindOrType ?? "").toLowerCase().trim()

  switch (normType) {
    case "sales":
    case "orders":
      return [
        { name: "Overview Dashboard", href: "/dashboard" },
        { name: "Business Autopsy", href: "/autopsy" },
        { name: "What Changed", href: "/what-changed" },
        { name: "Ask Nexora", href: "/ask" },
      ]
    case "inventory":
    case "stock":
      return [
        { name: "Inventory Investigation", href: "/inventory" },
        { name: "Business Autopsy", href: "/autopsy" },
        { name: "Ask Nexora", href: "/ask" },
      ]
    case "suppliers":
    case "vendors":
      return [
        { name: "Suppliers Investigation", href: "/suppliers" },
        { name: "Business Autopsy", href: "/autopsy" },
        { name: "Ask Nexora", href: "/ask" },
      ]
    case "customers":
      return [
        { name: "Entity Intelligence", href: "/entities" },
        { name: "Customers", href: "/customers" },
        { name: "Ask Nexora", href: "/ask" },
      ]
    case "products":
      return [
        { name: "Entity Intelligence", href: "/entities" },
        { name: "Products Catalogue", href: "/products" },
        { name: "Ask Nexora", href: "/ask" },
      ]
    case "finance":
    case "expenses":
      return [
        { name: "Finance Overview", href: "/finance" },
        { name: "Business Autopsy", href: "/autopsy" },
      ]
    case "projects":
      return [
        { name: "Projects Investigation", href: "/projects" },
      ]
    default:
      return [{ name: "Data Hub", href: "/data-hub" }]
  }
}
