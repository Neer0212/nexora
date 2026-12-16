import { keyOf, parseDate, text } from "@/lib/data-utils"
import type { ClassifiedRow, DatasetKind } from "@/lib/dataset-utils"
import type { OperationalDataSource } from "@/lib/pos-integration"
import type { WorkspaceData } from "@/lib/workspace-data"

type Row = Record<string, unknown>

/** POS reads that feed Autopsy's sales, expense, inventory, and supplier evidence. */
export const AUTOPSY_OPERATIONAL_SOURCES: readonly OperationalDataSource[] = [
  "orders",
  "expenses",
  "products",
  "suppliers",
  "purchases",
]

/** Safe, user-independent marker for a source that cannot support an Autopsy. */
export class AutopsyDataUnavailableError extends Error {
  constructor() {
    super("AUTOPSY_DATA_UNAVAILABLE")
    this.name = "AutopsyDataUnavailableError"
  }
}

function isRecord(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function requiredNumber(row: Row, aliases: string[]) {
  const key = keyOf(row, aliases)
  if (!key || row[key] === null || row[key] === undefined || text(row[key]) === "") return false
  const value = row[key]
  const parsed = typeof value === "number"
    ? value
    : Number(text(value).replace(/[₹$€£,%\s]/g, ""))
  return Number.isFinite(parsed)
}

function optionalNumber(row: Row, aliases: string[]) {
  const key = keyOf(row, aliases)
  if (!key || row[key] === null || row[key] === undefined || text(row[key]) === "") return true
  const value = row[key]
  const parsed = typeof value === "number"
    ? value
    : Number(text(value).replace(/[₹$€£,%\s]/g, ""))
  return Number.isFinite(parsed)
}

function isNumericValue(value: unknown) {
  if (typeof value === "number") return Number.isFinite(value)
  if (typeof value !== "string" || value.trim() === "") return false
  return Number.isFinite(Number(value.replace(/[₹$€£,%\s]/g, "")))
}

function validDate(value: unknown) {
  const raw = text(value)
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?=$|[Tt\s])/)
  if (iso) {
    const normalized = `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`
    const parsed = new Date(`${normalized}T00:00:00Z`)
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === normalized
  }
  return Boolean(parseDate(raw))
}

function optionalDate(row: Row, aliases: string[]) {
  const key = keyOf(row, aliases)
  return !key || row[key] === null || row[key] === undefined || text(row[key]) === "" || validDate(row[key])
}

function validRow(kind: DatasetKind, row: Row) {
  switch (kind) {
    case "sales":
      return requiredNumber(row, ["revenue", "sales", "amount", "total", "total_amount", "net_sales", "gross_revenue"])
        && requiredNumber(row, ["quantity", "qty", "units", "unit_quantity", "items"])
        && (() => {
          const dateKey = keyOf(row, ["order_date", "transaction_date", "date", "created_at", "invoice_date"])
          return Boolean(dateKey && validDate(row[dateKey]))
        })()
    case "inventory":
      // Inventory valuation is optional; stock balance is required to describe risk.
      return Boolean(keyOf(row, ["product_id", "product_name", "product", "item", "description", "sku", "product_code", "item_code", "barcode"]))
        && requiredNumber(row, ["stock_qty", "stock_quantity", "stock", "quantity_in_stock", "inventory", "quantity", "available_qty", "on_hand", "current_stock"])
        && optionalNumber(row, ["reorder_level", "reorder_point", "minimum_stock", "min_stock"])
        && optionalNumber(row, ["unit_cost", "cost", "cost_price", "purchase_price", "cost_per_unit"])
    case "suppliers": {
      const nameKey = keyOf(row, ["supplier", "supplier_name", "vendor", "vendor_name", "supplier_id"])
      const leadTimeKey = keyOf(row, ["lead_time", "lead_time_days", "delivery_days", "days_to_deliver", "average_lead_time"])
      const reliabilityKey = keyOf(row, ["reliability", "reliability_score", "on_time_rate", "reliability_pct"])
      const isPurchase = Boolean(row.purchase_id || row.purchase_number || row.transaction_type === "purchase")
      return Boolean(nameKey && text(row[nameKey]))
        && (!leadTimeKey || row[leadTimeKey] == null || text(row[leadTimeKey]) === "" || isNumericValue(row[leadTimeKey]))
        && (!reliabilityKey || row[reliabilityKey] == null || text(row[reliabilityKey]) === "" || isNumericValue(row[reliabilityKey]))
        && (!isPurchase || requiredNumber(row, ["total_amount", "amount"]))
        && (!isPurchase || optionalDate(row, ["order_date", "date"]))
        && (!isPurchase || optionalDate(row, ["expected_date"]))
        && (!isPurchase || optionalDate(row, ["received_date"]))
    }
    case "finance":
      return requiredNumber(row, ["amount", "expense"])
    default:
      return true
  }
}

/**
 * Reject malformed source rows before metrics can coerce them into zeros.
 * Empty domains remain valid: these checks only apply to records actually read.
 */
export function assertAutopsyDataUsable(data: WorkspaceData): void {
  if (!data || !data.context || typeof data.context.businessId !== "string" || !data.context.businessId
    || typeof data.context.businessName !== "string" || !data.context.businessName.trim()
    || typeof data.context.currencyCode !== "string" || !data.context.currencyCode
    || !data.context.industryConfig || typeof data.context.industryConfig !== "object"
    || !Array.isArray(data.datasets) || !Array.isArray(data.rows)) {
    throw new AutopsyDataUnavailableError()
  }

  if (data.datasets.some((dataset) => !dataset || typeof dataset.id !== "string" || !dataset.id
    || typeof dataset.name !== "string" || !dataset.name)) {
    throw new AutopsyDataUnavailableError()
  }

  const requiredKinds = new Set<DatasetKind>(["sales", "inventory", "suppliers", "finance"])
  for (const item of data.rows as ClassifiedRow[]) {
    if (!isRecord(item) || typeof item.datasetKind !== "string" || !isRecord(item.row)) {
      throw new AutopsyDataUnavailableError()
    }
    const orderLikeOtherRow = item.datasetKind === "other"
      && Boolean(keyOf(item.row, ["order_id", "orderid", "order", "order_number"]))
      && Boolean(keyOf(item.row, ["revenue", "sales", "amount", "total"]))
    if (!requiredKinds.has(item.datasetKind) && !orderLikeOtherRow) continue
    const kind = orderLikeOtherRow ? "sales" : item.datasetKind
    if (!validRow(kind, item.row)) {
      throw new AutopsyDataUnavailableError()
    }
  }
}
