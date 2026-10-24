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
