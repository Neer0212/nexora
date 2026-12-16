import { beforeEach, describe, expect, it, vi } from "vitest"
import { processReturn } from "@/app/pos/orders/actions"
import { BIZ, PRODUCT, RECORD, KEY, client, mocks, resetPOSMocks } from "./helpers/pos-action-mocks"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/supabase/server", async () => ({ createClient: (await import("./helpers/pos-action-mocks")).mocks.createClient }))
vi.mock("@/lib/workspace-data", async () => ({ getWorkspaceContext: (await import("./helpers/pos-action-mocks")).mocks.getWorkspaceContext }))

describe("return actions (mocked RPC contracts, not real refunds)", () => {
  beforeEach(() => resetPOSMocks())
  it("rejects cross-workspace access", async () => {
    expect((await processReturn("other", RECORD)).error).toBe("Unauthorized workspace")
    expect(mocks.createClient).not.toHaveBeenCalled()
  })
  it("passes full remaining return as null and requires a stable key", async () => {
    expect(await processReturn(BIZ, RECORD, "Faulty", KEY)).toEqual({ success: true, returnOrderId: RECORD })
    expect(client.rpc).toHaveBeenCalledWith("process_pos_return", { p_business_id: BIZ, p_original_order_id: RECORD, p_reason: "Faulty", p_idempotency_key: KEY, p_items: null })
  })
  it("supports partial quantities with original item identity", async () => {
    const items = [{ order_item_id: PRODUCT, quantity: 0.5 }]
    expect((await processReturn(BIZ, RECORD, "Partial", KEY, items)).success).toBe(true)
    expect(client.rpc.mock.calls[0][1].p_items).toEqual(items)
  })
  it.each([undefined, "", "invalid"])("rejects missing or invalid retry key %s", async key => {
    expect((await processReturn(BIZ, RECORD, "Return", key)).success).toBe(false)
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it.each([[], [{ order_item_id: PRODUCT, quantity: 0 }], [{ order_item_id: PRODUCT, quantity: -1 }], [{ order_item_id: PRODUCT, quantity: Infinity }], [{ order_item_id: "bad", quantity: 1 }], [{ order_item_id: PRODUCT, quantity: 1 }, { order_item_id: PRODUCT, quantity: 1 }]].map(items => ({ items })))("rejects invalid item requests %j", async ({ items }) => {
    expect((await processReturn(BIZ, RECORD, "Return", KEY, items)).success).toBe(false)
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it.each(["Already returned", "Excess return quantity", "Order is ineligible", "Cross-tenant item"])("surfaces authoritative rejection %s", async message => {
    client.rpc.mockResolvedValue({ data: null, error: { message } })
    expect((await processReturn(BIZ, RECORD, "Return", KEY)).error).toBe(message)
  })
  it("passes exactly the same retry request after a transport failure", async () => {
    client.rpc.mockRejectedValueOnce(new Error("offline"))
    expect((await processReturn(BIZ, RECORD, "Return", KEY)).success).toBe(false)
    expect((await processReturn(BIZ, RECORD, "Return", KEY)).success).toBe(true)
    expect(client.rpc.mock.calls[0]).toEqual(client.rpc.mock.calls[1])
  })
  it("rejects null result instead of reporting a refund", async () => {
    client.rpc.mockResolvedValue({ data: null, error: null })
    expect((await processReturn(BIZ, RECORD, "Return", KEY)).success).toBe(false)
  })
})
