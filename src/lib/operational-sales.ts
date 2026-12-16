import { parseDate } from "@/lib/data-utils"

type SaleItem = {
  id?: string
  quantity?: number
  total_amount?: number
  product_name_snapshot?: string
}

type SaleOrder = {
  id: string
  order_number: string
  order_date: string
  total_amount: number
  status: string
  customer?: unknown
  items?: SaleItem[] | null
}

/** Normalize posted ledger entries for analytics, retaining their original order state.
 * Both the original sale and its signed refund must survive status-based dataset filters.
 * Allocate the authoritative order total (including tax/discount) across recorded lines;
 * cumulative rounding keeps their sum exact to the cent. No historical values are written.
 */
export function operationalSalesRows(order: SaleOrder, options: { validateSource?: boolean } = {}) {
  if (!["confirmed", "completed", "returned"].includes(order.status)) return []
  if (options.validateSource && (order.total_amount === null || order.total_amount === undefined || String(order.total_amount).trim() === "")) {
    throw new Error("Operational order amount was unusable.")
  }
  const total = Number(order.total_amount)
  if (!Number.isFinite(total)) throw new Error(`Invalid recorded order amount: ${order.id}`)
  const common = {
    order_id: order.order_number,
    order_date: order.order_date,
    date: order.order_date,
    status: "posted",
    order_status: order.status,
    transaction_type: total < 0 ? "refund" : "sale",
    customer_name: (order.customer as { name?: string } | null)?.name || "Walk-in",
    source: "operational-ledger",
  }
  if (options.validateSource && !parseDate(order.order_date)) {
    throw new Error("Operational order date was unusable.")
  }
  const items = [...(order.items ?? [])].sort((a, b) => (a.id ?? "").localeCompare(b.id ?? ""))
  if (options.validateSource && items.some((item) => item.quantity === null || item.quantity === undefined || !Number.isFinite(Number(item.quantity)))) {
    throw new Error("Operational order quantity was unusable.")
  }
  const weights = items.map(item => Number(item.total_amount))
  const sum = weights.reduce((a, b) => a + b, 0)
  // Missing/unusable detail cannot justify fabricated product revenue. Retain the
  // recorded header amount with explicit absence of a line allocation instead.
  if (!items.length || !Number.isFinite(sum) || sum === 0 || weights.some(n => Math.sign(n) !== Math.sign(sum) && n !== 0)) {
    return [{ ...common, revenue: total, quantity: 0, product: "Unallocated order total", allocation_basis: "order_header" }]
  }
  let cumulative = 0
  let previousCents = 0
  const totalCents = Math.round(total * 100)
  return items.map((item, index) => {
    cumulative += weights[index]
    const cents = index === items.length - 1 ? totalCents : Math.round(totalCents * cumulative / sum)
    const revenue = (cents - previousCents) / 100
    previousCents = cents
    return {
      ...common, revenue, quantity: Number(item.quantity) || 0,
      product: item.product_name_snapshot || "Unknown Product",
      allocation_basis: "allocated_order_total",
    }
  })
}
