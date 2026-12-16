import { beforeEach, describe, expect, it, vi } from "vitest"
import { submitInventoryTransaction, type AdjustmentPayload } from "@/app/pos/inventory/actions"
import { BIZ, PRODUCT, KEY, client, resetPOSMocks } from "./helpers/pos-action-mocks"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/supabase/server", async () => ({ createClient: (await import("./helpers/pos-action-mocks")).mocks.createClient }))
vi.mock("@/lib/workspace-data", async () => ({ getWorkspaceContext: (await import("./helpers/pos-action-mocks")).mocks.getWorkspaceContext }))

const payload = (): AdjustmentPayload => ({ product_id: PRODUCT, transaction_type: "adjustment", quantity: 5, is_negative: false, reference: "Count correction", idempotency_key: KEY })

describe("inventory actions (mocked ledger RPC contract)", () => {
  beforeEach(() => { resetPOSMocks(); client.rpc.mockResolvedValue({ data: 15, error: null }) })
  it("rejects cross-workspace access", async () => {
    expect((await submitInventoryTransaction("other", payload())).error).toBe("Unauthorized workspace")
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it.each([0, -5, NaN, Infinity, 0.0001])("rejects invalid quantity %s", async quantity => {
    expect((await submitInventoryTransaction(BIZ, { ...payload(), quantity })).success).toBe(false)
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it.each([false, true])("records signed atomic adjustment, negative=%s", async is_negative => {
    expect((await submitInventoryTransaction(BIZ, { ...payload(), is_negative, unit_cost: 0 })).newStock).toBe(15)
    expect(client.rpc).toHaveBeenCalledWith("atomic_stock_adjustment", {
      p_business_id: BIZ, p_product_id: PRODUCT, p_delta: is_negative ? -5 : 5,
      p_type: "adjustment", p_unit_cost: 0, p_supplier_id: null, p_reference: "Count correction", p_idempotency_key: KEY,
    })
  })
  it.each(["purchase", "return"])("rejects manual %s masquerading as a linked workflow", async transaction_type => {
    expect((await submitInventoryTransaction(BIZ, { ...payload(), transaction_type } as AdjustmentPayload)).success).toBe(false)
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it("requires reason and retry key", async () => {
    expect((await submitInventoryTransaction(BIZ, { ...payload(), reference: "" })).success).toBe(false)
    expect((await submitInventoryTransaction(BIZ, { ...payload(), idempotency_key: "" })).success).toBe(false)
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it("surfaces negative-stock database protection", async () => {
    client.rpc.mockResolvedValue({ data: null, error: { message: "products_stock_quantity_check" } })
    expect((await submitInventoryTransaction(BIZ, payload())).error).toBe("Insufficient stock to complete this transaction.")
  })
  it("surfaces missing-product and transport errors", async () => {
    client.rpc.mockResolvedValueOnce({ data: null, error: { message: "Product not found for this business" } }).mockRejectedValueOnce(new Error("offline"))
    expect((await submitInventoryTransaction(BIZ, payload())).error).toBe("Product not found for this business")
    expect((await submitInventoryTransaction(BIZ, payload())).error).toBe("offline")
  })
  it.each([null, -1, "NaN"])("rejects invalid resulting stock %s", async data => {
    client.rpc.mockResolvedValue({ data, error: null })
    expect((await submitInventoryTransaction(BIZ, payload())).success).toBe(false)
  })
})
