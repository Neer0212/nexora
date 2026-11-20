import { beforeEach, describe, expect, it, vi } from "vitest"
import { processCheckout, quickCreateCustomer, getPOSProducts } from "@/app/pos/actions"
import { processReturn } from "@/app/pos/orders/actions"
import { createPurchase, receivePurchase, cancelPurchase } from "@/app/pos/purchases/actions"
import { saveProduct, toggleProductActive } from "@/app/pos/products/actions"
import { submitInventoryTransaction } from "@/app/pos/inventory/actions"
import { saveCustomer, getCustomerHistory } from "@/app/pos/customers/actions"
import { saveSupplier, getSupplierActivity } from "@/app/pos/suppliers/actions"
import { saveExpense, deleteExpense } from "@/app/pos/expenses/actions"
import { requestKeyFor } from "@/app/pos/request-key"
import { BIZ, PRODUCT, RECORD, KEY, client, chain, mocks, resetPOSMocks } from "./helpers/pos-action-mocks"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/supabase/server", async () => ({ createClient: (await import("./helpers/pos-action-mocks")).mocks.createClient }))
vi.mock("@/lib/workspace-data", async () => ({ getWorkspaceContext: (await import("./helpers/pos-action-mocks")).mocks.getWorkspaceContext }))

const operations = [
  { name: "checkout", member: true, run: () => processCheckout(BIZ, { discount: 0, payment_method: "cash", idempotency_key: KEY, items: [{ product_id: PRODUCT, name: "Coffee", quantity: 1, price: 10, cost: 2, tax: 0 }] }) },
  { name: "returns", member: true, run: () => processReturn(BIZ, RECORD, "Return", KEY) },
  { name: "purchase creation", member: true, run: () => createPurchase(BIZ, { supplier_id: RECORD, idempotency_key: KEY, items: [{ product_id: PRODUCT, quantity: 1, unit_cost: 10 }] }) },
  { name: "purchase receiving", member: true, run: () => receivePurchase(BIZ, RECORD, [{ product_id: PRODUCT, quantity_received: 1, unit_cost: 10 }], KEY) },
  { name: "purchase cancellation", member: true, run: () => cancelPurchase(BIZ, RECORD) },
  { name: "product save", member: false, run: () => saveProduct(BIZ, { name: "Coffee", selling_price: 10, active: true, low_stock_threshold: 1 }, KEY) },
  { name: "product activation", member: false, run: () => toggleProductActive(BIZ, PRODUCT, false, KEY) },
  { name: "stock adjustment", member: false, run: async () => { client.rpc.mockResolvedValue({ data: 1, error: null }); return submitInventoryTransaction(BIZ, { product_id: PRODUCT, transaction_type: "adjustment", quantity: 1, is_negative: false, reference: "Count", idempotency_key: KEY }) } },
  { name: "customer save", member: true, run: () => saveCustomer(BIZ, { name: "Customer", type: "Individual", is_active: true }) },
  { name: "quick customer creation", member: true, run: () => quickCreateCustomer(BIZ, "Customer", "") },
  { name: "supplier save", member: true, run: () => saveSupplier(BIZ, { name: "Supplier", status: "Active" }) },
  { name: "expense save", member: true, run: () => saveExpense(BIZ, { category: "Rent", amount: 10, expense_date: "2026-11-01", tax_amount: 0 }, KEY) },
  { name: "expense delete", member: true, run: () => deleteExpense(BIZ, RECORD) },
]

describe("approved POS role matrix at application action boundary (mocked sessions)", () => {
  beforeEach(() => resetPOSMocks())
  for (const role of ["owner", "admin", "member", "viewer", "manager", "staff", "unknown", ""]) {
    describe(role || "missing role", () => {
      it.each(operations)("authorizes $name according to the matrix", async operation => {
        resetPOSMocks(role)
        const permitted = role === "owner" || role === "admin" || (role === "member" && operation.member)
        if (permitted) {
          const result = await operation.run()
          if (result) { expect(result.error).toBeUndefined(); expect(result.success).not.toBe(false) }
        } else {
          try {
            const result = await operation.run()
            expect(result?.error).toBe("Permission denied for this operation.")
          } catch (error) { expect((error as Error).message).toBe("Permission denied for this operation.") }
          expect(client.rpc).not.toHaveBeenCalled()
          expect(chain.insert).not.toHaveBeenCalled()
          expect(chain.update).not.toHaveBeenCalled()
          expect(chain.delete).not.toHaveBeenCalled()
        }
      })
    })
  }

  it("allows viewer reads without mutation authority", async () => {
    resetPOSMocks("viewer")
    await expect(getPOSProducts(BIZ, "Coffee")).resolves.toEqual([])
    await expect(getCustomerHistory(BIZ, RECORD)).resolves.toEqual([])
    await expect(getSupplierActivity(BIZ, RECORD)).resolves.toEqual({ transactions: [], purchases: [] })
    expect(chain.insert).not.toHaveBeenCalled()
  })

  it("fails closed when the workspace session cannot be obtained", async () => {
    mocks.getWorkspaceContext.mockRejectedValue(new Error("expired"))
    expect((await processReturn(BIZ, RECORD, "Return", KEY)).error).toBe("Unauthorized workspace")
    expect(client.rpc).not.toHaveBeenCalled()
  })

  it("rejects negative expense tax and invalid dates before writes", async () => {
    await expect(saveExpense(BIZ, { category: "Rent", amount: 10, expense_date: "2026-11-01", tax_amount: -1 })).rejects.toThrow()
    await expect(saveExpense(BIZ, { category: "Rent", amount: 10, expense_date: "2026-02-30", tax_amount: 0 })).rejects.toThrow()
    expect(chain.insert).not.toHaveBeenCalled()
  })
})

describe("client request identity", () => {
  it("reuses identical failed intent, rotates on edits and after success reset", () => {
    const first = requestKeyFor(null, { product: PRODUCT, quantity: 1 })
    expect(requestKeyFor(first, { product: PRODUCT, quantity: 1 })).toBe(first)
    expect(requestKeyFor(first, { product: PRODUCT, quantity: 2 }).key).not.toBe(first.key)
    expect(requestKeyFor(null, { product: PRODUCT, quantity: 1 }).key).not.toBe(first.key)
  })
})
