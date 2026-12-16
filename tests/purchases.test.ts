import { beforeEach, describe, expect, it, vi } from "vitest"
import { createPurchase, receivePurchase, cancelPurchase } from "@/app/pos/purchases/actions"
import { BIZ, PRODUCT, RECORD, KEY, client, resetPOSMocks } from "./helpers/pos-action-mocks"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/supabase/server", async () => ({ createClient: (await import("./helpers/pos-action-mocks")).mocks.createClient }))
vi.mock("@/lib/workspace-data", async () => ({ getWorkspaceContext: (await import("./helpers/pos-action-mocks")).mocks.getWorkspaceContext }))

const purchase = () => ({ supplier_id: RECORD, idempotency_key: KEY, items: [{ product_id: PRODUCT, quantity: 10, unit_cost: 5 }] })
const receiving = [{ product_id: PRODUCT, quantity_received: 2, unit_cost: 5 }]

describe("purchase actions (mocked atomic RPC boundary)", () => {
  beforeEach(() => resetPOSMocks())
  it("rejects cross-workspace creation, receiving and cancellation", async () => {
    expect((await createPurchase("other", purchase())).error).toBe("Unauthorized workspace")
    expect((await receivePurchase("other", RECORD, receiving, KEY)).error).toBe("Unauthorized workspace")
    expect((await cancelPurchase("other", RECORD)).error).toBe("Unauthorized workspace")
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it("creates header and items through one RPC with actual schema names", async () => {
    expect((await createPurchase(BIZ, purchase())).success).toBe(true)
    expect(client.rpc).toHaveBeenCalledWith("process_purchase_create", {
      p_business_id: BIZ, p_supplier_id: RECORD,
      p_items: [{ product_id: PRODUCT, quantity_ordered: 10, unit_cost: 5 }],
      p_notes: null, p_expected_date: null, p_idempotency_key: KEY,
    })
    expect(client.from).not.toHaveBeenCalled()
  })
  it.each([0, -10, Infinity, 0.0001])("rejects invalid purchase quantity %s", async quantity => {
    const input = purchase(); input.items[0].quantity = quantity
    expect((await createPurchase(BIZ, input)).success).not.toBe(true)
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it("rejects duplicate products, negative costs, invalid supplier, missing key and invalid date", async () => {
    const base = purchase()
    for (const patch of [{ items: [base.items[0], base.items[0]] }, { items: [{ ...base.items[0], unit_cost: -1 }] }, { supplier_id: "bad" }, { idempotency_key: "" }, { expected_date: "2026-02-30" }]) {
      expect((await createPurchase(BIZ, { ...base, ...patch })).success).not.toBe(true)
    }
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it("surfaces item failure without attempting separate header writes", async () => {
    client.rpc.mockResolvedValue({ data: null, error: { message: "Item rejected" } })
    expect((await createPurchase(BIZ, purchase())).error).toBe("Item rejected")
    expect(client.from).not.toHaveBeenCalled()
  })
  it("receives through the required four-argument keyed RPC", async () => {
    client.rpc.mockResolvedValue({ data: null, error: null })
    expect((await receivePurchase(BIZ, RECORD, receiving, KEY)).success).toBe(true)
    expect(client.rpc).toHaveBeenCalledWith("process_stock_in", { p_business_id: BIZ, p_purchase_id: RECORD, p_items: receiving, p_idempotency_key: KEY })
  })
  it("rejects unkeyed, empty, duplicate and negative receiving", async () => {
    expect((await receivePurchase(BIZ, RECORD, receiving)).success).not.toBe(true)
    for (const items of [[], [...receiving, ...receiving], [{ ...receiving[0], quantity_received: -1 }], [{ ...receiving[0], unit_cost: NaN }]]) {
      expect((await receivePurchase(BIZ, RECORD, items, KEY)).success).not.toBe(true)
    }
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it("preserves receiving key across transport failure and retry", async () => {
    client.rpc.mockRejectedValueOnce(new Error("offline"))
    expect((await receivePurchase(BIZ, RECORD, receiving, KEY)).error).toBe("offline")
    expect((await receivePurchase(BIZ, RECORD, receiving, KEY)).success).toBe(true)
    expect(client.rpc.mock.calls[0]).toEqual(client.rpc.mock.calls[1])
  })
  it("cancels through the authoritative transition RPC", async () => {
    expect((await cancelPurchase(BIZ, RECORD)).success).toBe(true)
    expect(client.rpc).toHaveBeenCalledWith("cancel_purchase", { p_business_id: BIZ, p_purchase_id: RECORD })
    expect(client.from).not.toHaveBeenCalled()
  })
  it("surfaces cancellation status rejection", async () => {
    client.rpc.mockResolvedValue({ data: null, error: { message: "Only draft or ordered purchases can be cancelled" } })
    expect((await cancelPurchase(BIZ, RECORD)).error).toBe("Only draft or ordered purchases can be cancelled")
  })
  it("does not report null creation/cancellation results as success", async () => {
    client.rpc.mockResolvedValue({ data: null, error: null })
    expect((await createPurchase(BIZ, purchase())).success).not.toBe(true)
    expect((await cancelPurchase(BIZ, RECORD)).success).not.toBe(true)
  })
})
