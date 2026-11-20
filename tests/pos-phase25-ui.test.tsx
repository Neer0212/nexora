// @vitest-environment jsdom
import React, { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import OrdersClient, { type Order } from "@/app/pos/orders/OrdersClient"
import PurchasesClient, { type Purchase } from "@/app/pos/purchases/PurchasesClient"
import ProductModal from "@/app/pos/products/ProductModal"
import ProductsClient from "@/app/pos/products/ProductsClient"
import POSClient from "@/app/pos/POSClient"
import InventoryClient from "@/app/pos/inventory/InventoryClient"
import ExpensesClient from "@/app/pos/expenses/ExpensesClient"
import { processReturn } from "@/app/pos/orders/actions"
import { receivePurchase, createPurchase } from "@/app/pos/purchases/actions"
import { saveProduct, toggleProductActive } from "@/app/pos/products/actions"
import { processCheckout } from "@/app/pos/actions"
import { submitInventoryTransaction } from "@/app/pos/inventory/actions"
import { saveExpense } from "@/app/pos/expenses/actions"

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), useSearchParams: () => new URLSearchParams() }))
vi.mock("@/app/pos/orders/actions", () => ({ processReturn: vi.fn() }))
vi.mock("@/app/pos/purchases/actions", () => ({ createPurchase: vi.fn(), receivePurchase: vi.fn(), cancelPurchase: vi.fn() }))
vi.mock("@/app/pos/products/actions", () => ({ saveProduct: vi.fn(), toggleProductActive: vi.fn() }))
vi.mock("@/app/pos/actions", () => ({ processCheckout: vi.fn(), getPOSProducts: vi.fn(), quickCreateCustomer: vi.fn() }))
vi.mock("@/app/pos/inventory/actions", () => ({ submitInventoryTransaction: vi.fn() }))
vi.mock("@/app/pos/expenses/actions", () => ({ saveExpense: vi.fn(), deleteExpense: vi.fn() }))

const BIZ = "10000000-0000-4000-8000-000000000001"
const PRODUCT = "20000000-0000-4000-8000-000000000001"
const RECORD = "30000000-0000-4000-8000-000000000001"
const product = { id: PRODUCT, name: "Coffee", sku: "COF", barcode: "1234", selling_price: 10, unit_cost: 2, tax_rate: 0, stock_quantity: 10, low_stock_threshold: 1, category: null, brand: null, unit: "piece", active: true }
const order: Order = { id: RECORD, order_number: "ORD-1", status: "confirmed", order_date: "2026-11-01", created_at: "2026-11-01", subtotal: 30, discount: 0, tax_amount: 0, total_amount: 30, payment_method: "cash", payment_status: "paid", customer: null, items: [{ id: PRODUCT, product_name_snapshot: "Coffee", sku_snapshot: "COF", quantity: 3, returned_quantity: 1, unit_price: 10, discount: 0, tax: 0, total_amount: 30 }] }
const purchase: Purchase = { id: RECORD, purchase_number: "PO-1", order_date: "2026-11-01", expected_date: null, status: "draft", payment_status: "unpaid", total_amount: 10, supplier: { id: RECORD, name: "Supplier" }, items: [{ id: RECORD, product_id: PRODUCT, quantity_ordered: 5, quantity_received: 1, unit_cost: 2 }] }

let host: HTMLDivElement
let root: Root
async function render(node: React.ReactNode) { await act(async () => { root.render(node) }) }
function button(text: string) {
  const result = Array.from(host.querySelectorAll("button")).find(node => node.textContent?.trim() === text)
  if (!result) throw new Error("Missing button " + text)
  return result
}
async function click(node: HTMLElement) { await act(async () => { node.click() }) }
async function change(node: HTMLInputElement | HTMLSelectElement, value: string) {
  await act(async () => {
    const prototype = node instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(node, value)
    node.dispatchEvent(new Event(node instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }))
  })
}
async function submit(form: HTMLFormElement) { await act(async () => { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })) }) }

beforeEach(() => { vi.resetAllMocks(); host = document.createElement("div"); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => { root.unmount() }); host.remove() })

describe("POS user workflows (React DOM, mocked actions, no database)", () => {
  it("returns only remaining quantities, keeps failed retries keyed, and rotates key after editing", async () => {
    vi.mocked(processReturn).mockResolvedValue({ success: false, error: "Connection lost" })
    await render(<OrdersClient orders={[order]} businessId={BIZ} businessName="Business" />)
    await click(button("View Details")); await click(button("Process Return"))
    const quantity = host.querySelector<HTMLInputElement>('input[aria-label="Return quantity for Coffee"]')!
    expect(quantity.value).toBe("2")
    await click(button("Confirm Return")); await click(button("Confirm Return"))
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Connection lost")
    const calls = vi.mocked(processReturn).mock.calls
    expect(calls[0][4]).toEqual([{ order_item_id: PRODUCT, quantity: 2 }])
    expect(calls[0][3]).toBe(calls[1][3])
    await change(quantity, "1"); await click(button("Confirm Return"))
    expect(calls[2][3]).not.toBe(calls[0][3])
    expect(calls[2][4]).toEqual([{ order_item_id: PRODUCT, quantity: 1 }])
  })

  it("supports receiving a draft purchase and preserves the key on failed retry", async () => {
    vi.mocked(receivePurchase).mockResolvedValueOnce({ error: "Offline" }).mockResolvedValueOnce({ success: true })
    await render(<PurchasesClient businessId={BIZ} purchases={[purchase]} products={[product]} suppliers={[{ id: RECORD, name: "Supplier" }]} />)
    await click(host.querySelector<HTMLButtonElement>('button[title="Receive Items"]')!)
    const quantity = host.querySelector<HTMLInputElement>('input[aria-label="Receive quantity for Coffee"]')!
    expect(quantity.value).toBe("4")
    await change(quantity, "2")
    await submit(host.querySelector("form")!)
    expect(host.querySelector('[role="alert"]')?.textContent).toBe("Offline")
    await submit(host.querySelector("form")!)
    const calls = vi.mocked(receivePurchase).mock.calls
    expect(calls[0][2]).toEqual([{ product_id: PRODUCT, quantity_received: 2, unit_cost: 2 }])
    expect(calls[0][3]).toBe(calls[1][3])
    expect(host.querySelector("form")).toBeNull()
  })

  it("keeps purchase creation retry key and displays action failure", async () => {
    vi.mocked(createPurchase).mockResolvedValue({ error: "Creation failed" })
    await render(<PurchasesClient businessId={BIZ} purchases={[]} products={[product]} suppliers={[{ id: RECORD, name: "Supplier" }]} />)
    await click(button("New Purchase Order"))
    const form = host.querySelector<HTMLFormElement>("#create-po-form")!
    const selects = form.querySelectorAll("select")
    await change(selects[0], RECORD); await change(selects[1], PRODUCT)
    await submit(form); await submit(form)
    const calls = vi.mocked(createPurchase).mock.calls
    expect(calls).toHaveLength(2)
    expect(calls[0][1].idempotency_key).toBe(calls[1][1].idempotency_key)
    expect(host.querySelector('[role="alert"]')?.textContent).toBe("Creation failed")
  })

  it("makes current stock read-only and omits it from product metadata saves", async () => {
    vi.mocked(saveProduct).mockResolvedValue({ success: false, error: "Save failed" })
    const props = { onClose: vi.fn(), businessId: BIZ, product, onSuccess: vi.fn() }
    await render(<ProductModal {...props} isOpen={false} />)
    await render(<ProductModal {...props} isOpen />)
    expect(host.querySelector<HTMLInputElement>('input[name="stock_quantity"]')!.readOnly).toBe(true)
    await submit(host.querySelector("form")!); await submit(host.querySelector("form")!)
    const calls = vi.mocked(saveProduct).mock.calls
    expect(calls[0][1]).not.toHaveProperty("stock_quantity")
    expect(calls[0][1]).not.toHaveProperty("opening_stock")
    expect(calls[0][2]).toBe(calls[1][2])
  })

  it("does not pretend product activation succeeded after a rejected action", async () => {
    vi.mocked(toggleProductActive).mockResolvedValue({ success: false, error: "Permission denied" })
    await render(<ProductsClient businessId={BIZ} initialProducts={[product]} />)
    await click(host.querySelector<HTMLButtonElement>('button[title="Archive"]')!)
    expect(host.querySelector('[role="alert"]')?.textContent).toBe("Permission denied")
    expect(host.querySelector('button[title="Archive"]')).not.toBeNull()
    await click(host.querySelector<HTMLButtonElement>('button[title="Archive"]')!)
    expect(vi.mocked(toggleProductActive).mock.calls[0][3]).toBe(vi.mocked(toggleProductActive).mock.calls[1][3])
  })

  it("retries checkout with the same key and displays the database receipt total", async () => {
    vi.mocked(processCheckout).mockResolvedValueOnce({ success: false, error: "Receipt unavailable" }).mockResolvedValueOnce({ success: true, orderId: RECORD, orderNumber: "ORD-actual", total: 12 })
    await render(<POSClient businessId={BIZ} initialProducts={[product]} customers={[]} />)
    await click(Array.from(host.querySelectorAll("button")).find(node => node.textContent?.includes("Coffee"))!)
    expect(host.textContent).toContain("catalog unit price")
    expect(host.textContent).toContain("Final prices, stock and totals are confirmed at checkout")
    expect(host.querySelector('input[title="Override unit price"]')).toBeNull()
    const cashButton = Array.from(host.querySelectorAll("button")).find(node => node.textContent?.includes("Cash"))!
    await click(cashButton); await click(cashButton)
    expect(vi.mocked(processCheckout).mock.calls[0][1].idempotency_key).toBe(vi.mocked(processCheckout).mock.calls[1][1].idempotency_key)
    expect(host.textContent).toContain("ORD-actual")
    expect(host.textContent).toContain("Final total: ₹12")
  })

  it("keeps expense creation retries keyed and rotates on changed amounts", async () => {
    vi.mocked(saveExpense).mockRejectedValue(new Error("Response lost"))
    await render(<ExpensesClient businessId={BIZ} expenses={[]} suppliers={[]} />)
    await click(button("Add Expense"))
    const form = host.querySelector<HTMLFormElement>("form")!
    const amount = form.querySelector<HTMLInputElement>('input[type="number"]')!
    await change(amount, "100")
    await submit(form); await submit(form)
    expect(host.querySelector('[role="alert"]')?.textContent).toBe("Response lost")
    const calls = vi.mocked(saveExpense).mock.calls
    expect(calls[0][2]).toBe(calls[1][2])
    await change(amount, "101"); await submit(form)
    expect(calls[2][2]).not.toBe(calls[0][2])
  })

  it("records manual inventory with a stable key and excludes linked purchase/return types", async () => {
    vi.mocked(submitInventoryTransaction).mockResolvedValue({ success: false, error: "Offline" })
    await render(<InventoryClient businessId={BIZ} products={[product]} suppliers={[]} transactions={[]} />)
    await click(button("Record Movement"))
    const form = host.querySelector<HTMLFormElement>("form")!
    await change(form.querySelector("select")!, PRODUCT)
    const selectors = form.querySelectorAll("select")
    expect(Array.from(selectors[1].options).map(option => option.value)).toEqual(["adjustment", "transfer"])
    await change(form.querySelector<HTMLInputElement>('input[type="number"]')!, "2")
    await change(form.querySelector<HTMLInputElement>('input[type="text"]')!, "Count correction")
    await submit(form); await submit(form)
    const calls = vi.mocked(submitInventoryTransaction).mock.calls
    expect(calls[0][1].idempotency_key).toBe(calls[1][1].idempotency_key)
    expect(calls[0][1].reference).toBe("Count correction")
  })

  it("uses opening_stock only for new products", async () => {
    vi.mocked(saveProduct).mockResolvedValue({ success: false, error: "Offline" })
    const props = { onClose: vi.fn(), businessId: BIZ, product: null, onSuccess: vi.fn() }
    await render(<ProductModal {...props} isOpen={false} />)
    await render(<ProductModal {...props} isOpen />)
    await change(host.querySelector<HTMLInputElement>('input[name="stock_quantity"]')!, "5")
    await submit(host.querySelector("form")!)
    expect(vi.mocked(saveProduct).mock.calls[0][1].opening_stock).toBe(5)
    expect(vi.mocked(saveProduct).mock.calls[0][1]).not.toHaveProperty("stock_quantity")
  })
})
