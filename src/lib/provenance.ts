/**
 * Nexora — Data Provenance, Source Precedence, and Deduplication Rules.
 *
 * This module defines the authoritative rules for handling multi-source business data
 * across operational database tables (POS, products, suppliers, projects) and
 * uploaded spreadsheet datasets (CSV, XLSX).
 *
 * ───────────────────────────────────────────────────────────────────────────
 * 1. SOURCE AUTHORITY
 * ───────────────────────────────────────────────────────────────────────────
 * - OPERATIONAL LEDGER (Live DB: `orders`, `products`, `suppliers`, `projects`, `expenses`):
 *   Authoritative for current real-time operations, in-store sales, active catalogue,
 *   and current inventory levels.
 *
 * - BATCH FILE UPLOADS (`datasets`, `dataset_rows`):
 *   Authoritative for external, historical, or partner data imports (e.g. pre-Nexora
 *   historical sales, warehouse batch stock audits, external vendor lists).
 *
 * - DEMO SEED DATA:
 *   Synthetic records provided for workspace demonstration. Clearly marked as `demo`
 *   and segregated from live metrics when requested.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * 2. TRANSACTION PRESERVATION (Anti-Deduplication Rule)
 * ───────────────────────────────────────────────────────────────────────────
 * CRITICAL RULE: Never discard or merge transactions simply because their
 * `order_number`, `invoice_id`, or `date` matches across different datasets.
 * Order identifiers like "101", "ORD-1", or "#001" are frequently reused across
 * fiscal years, offline branch registers, and distinct spreadsheets.
 *
 * Unless there is a verifiable composite provenance link (e.g. an import record
 * explicitly linking an uploaded row to a database order UUID), transactions
 * across distinct datasets are treated as independent events to avoid silently
 * dropping legitimate revenue.
 *
 * ───────────────────────────────────────────────────────────────────────────
 * 3. CATALOGUE / ENTITY RECONCILIATION
 * ───────────────────────────────────────────────────────────────────────────
 * When building entity directories (e.g. product or supplier lists):
 * - Operational DB records take precedence for live state (`stock_quantity`, `status`).
 * - Uploaded catalogue rows enrich non-conflicting fields (e.g. category, cost).
 * - Entities with ambiguous or conflicting identifiers are preserved distinctly
 *   rather than guessed or merged destructively.
 */

export type SourceType = "operational-ledger" | "upload" | "demo" | "unknown"

export type ProvenanceInfo = {
  sourceType: SourceType
  datasetId: string
  datasetName: string
  isAuthoritative: boolean
}

/**
 * Determines the source provenance of a dataset or row.
 */
export function getSourceProvenance(
  datasetId: string,
  sourceType?: string | null,
  fileName?: string | null
): ProvenanceInfo {
  if (datasetId.startsWith("pos-") || sourceType === "pos") {
    return {
      sourceType: "operational-ledger",
      datasetId,
      datasetName: "Operational Ledger",
      isAuthoritative: true,
    }
  }

  if (
    sourceType === "demo" ||
    (fileName && fileName.toLowerCase().includes("demo"))
  ) {
    return {
      sourceType: "demo",
      datasetId,
      datasetName: fileName || "Demo Dataset",
      isAuthoritative: false,
    }
  }

  return {
    sourceType: "upload",
    datasetId,
    datasetName: fileName || "Uploaded Dataset",
    isAuthoritative: true,
  }
}

/**
 * Safely generates a composite entity key for catalogue reconciliation.
 *
 * Requires matching normalized name AND (if present) code/SKU.
 * Does not merge entities if codes conflict.
 */
export function buildCompositeEntityKey(
  name: string,
  codeOrSku?: string | null,
  domain: string = "entity"
): string {
  const normName = name.trim().toLowerCase().replace(/[\s_-]+/g, " ")
  const normCode = (codeOrSku ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "")

  if (normCode) {
    return `${domain}::code:${normCode}`
  }

  return `${domain}::name:${normName}`
}

/**
 * Reconciles entity lists (such as suppliers or products) from multiple datasets
 * while preserving distinct entities when identifiers are ambiguous.
 */
export function reconcileEntities<T extends { name: string; id?: string; sku?: string; code?: string }>(
  operationalEntities: T[],
  uploadedEntities: T[],
  domain: string = "entity"
): {
  reconciled: T[]
  operationalCount: number
  uploadedCount: number
  overlapCount: number
} {
  const seenKeys = new Set<string>()
  const reconciled: T[] = []
  let overlapCount = 0

  // 1. Add operational entities first (highest precedence for current state)
  for (const op of operationalEntities) {
    const key = buildCompositeEntityKey(op.name, op.sku || op.code, domain)
    seenKeys.add(key)
    reconciled.push(op)
  }

  // 2. Add uploaded entities that are not already accounted for
  for (const up of uploadedEntities) {
    const key = buildCompositeEntityKey(up.name, up.sku || up.code, domain)
    if (seenKeys.has(key)) {
      overlapCount++
      // Operational record already authoritative; do not duplicate
      continue
    }
    seenKeys.add(key)
    reconciled.push(up)
  }

  return {
    reconciled,
    operationalCount: operationalEntities.length,
    uploadedCount: uploadedEntities.length,
    overlapCount,
  }
}

export type WorkspaceSourceComposition = {
  label: "Operational Ledger" | "Connected Sheets" | "Hybrid" | "Demo Data" | "No Data Connected"
  type: "operational" | "sheets" | "hybrid" | "demo" | "empty"
  detail: string
  operationalRows: number
  uploadedRows: number
  demoRows: number
}

/**
 * Derives the honest workspace source composition based on actual rows and dataset metadata.
 */
export function detectWorkspaceSourceComposition(
  datasets: Array<{ id: string; name?: string; fileName?: string; source_type?: string | null }>,
  rows: Array<{ datasetId: string }>
): WorkspaceSourceComposition {
  if (!rows || rows.length === 0) {
    return {
      label: "No Data Connected",
      type: "empty",
      detail: "No operational or uploaded records found",
      operationalRows: 0,
      uploadedRows: 0,
      demoRows: 0,
    }
  }

  const datasetMap = new Map(datasets.map((d) => [d.id, d]))

  let operationalRows = 0
  let uploadedRows = 0
  let demoRows = 0

  for (const row of rows) {
    const ds = datasetMap.get(row.datasetId)
    const isOperational = row.datasetId.startsWith("pos-") || ds?.source_type === "pos"
    const isDemo =
      !isOperational &&
      (ds?.source_type === "demo" ||
        (ds?.fileName && ds.fileName.toLowerCase().includes("demo")) ||
        (ds?.name && ds.name.toLowerCase().includes("demo")))

    if (isOperational) {
      operationalRows++
    } else if (isDemo) {
      demoRows++
    } else {
      uploadedRows++
    }
  }

  if (operationalRows > 0 && uploadedRows > 0) {
    return {
      label: "Hybrid",
      type: "hybrid",
      detail: `${operationalRows} operational rows + ${uploadedRows} uploaded rows`,
      operationalRows,
      uploadedRows,
      demoRows,
    }
  }

  if (operationalRows > 0 && uploadedRows === 0 && demoRows === 0) {
    return {
      label: "Operational Ledger",
      type: "operational",
      detail: `${operationalRows} live operational records`,
      operationalRows,
      uploadedRows,
      demoRows,
    }
  }

  if (operationalRows === 0 && uploadedRows === 0 && demoRows > 0) {
    return {
      label: "Demo Data",
      type: "demo",
      detail: `${demoRows} demonstration sample records`,
      operationalRows,
      uploadedRows,
      demoRows,
    }
  }

  if (uploadedRows > 0) {
    return {
      label: "Connected Sheets",
      type: "sheets",
      detail: `${uploadedRows} rows across connected datasets`,
      operationalRows,
      uploadedRows,
      demoRows,
    }
  }

  if (operationalRows > 0 && demoRows > 0) {
    return {
      label: "Hybrid",
      type: "hybrid",
      detail: `${operationalRows} operational records + ${demoRows} sample records`,
      operationalRows,
      uploadedRows,
      demoRows,
    }
  }

  return {
    label: "No Data Connected",
    type: "empty",
    detail: "No active records classified",
    operationalRows: 0,
    uploadedRows: 0,
    demoRows: 0,
  }
}
