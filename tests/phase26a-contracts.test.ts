import { beforeEach, describe, expect, it, vi } from "vitest"
import { processCheckout, type CheckoutPayload } from "@/app/pos/actions"
import { BIZ, PRODUCT, RECORD, KEY, client, chain, resetPOSMocks } from "./helpers/pos-action-mocks"
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/supabase/server", async () => ({ createClient: (await import("./helpers/pos-action-mocks")).mocks.createClient }))
vi.mock("@/lib/workspace-data", async () => ({ getWorkspaceContext: (await import("./helpers/pos-action-mocks")).mocks.getWorkspaceContext }))
const payload = (): CheckoutPayload => ({ discount: 0, payment_method: "cash", idempotency_key: KEY,
  items: [{ product_id: PRODUCT, name: "Product", quantity: 1, price: 10, cost: 1, tax: 0 }] })

describe("versioned checkout deployment contract", () => {
  beforeEach(() => resetPOSMocks())
  it("never sends caller aggregates or an order number to an old checkout overload", async () => {
    await processCheckout(BIZ, payload())
    const [name, parameters] = client.rpc.mock.calls[0]
    expect(name).toBe("process_pos_checkout_v26a")
    expect(Object.keys(parameters).sort()).toEqual([
      "p_business_id", "p_customer_id", "p_discount", "p_idempotency_key", "p_items", "p_payment_method",
    ])
  })
  it("fails closed when the versioned function is unavailable, without a legacy fallback", async () => {
    client.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "Versioned checkout unavailable" } })
    expect(await processCheckout(BIZ, payload())).toEqual({ success: false, error: "Versioned checkout unavailable" })
    expect(client.rpc).toHaveBeenCalledTimes(1)
    expect(client.from).not.toHaveBeenCalled()
    expect(chain.insert).not.toHaveBeenCalled()
  })
  it("returns the authoritative stored receipt even when display prices differ", async () => {
    chain.single.mockResolvedValue({ data: { order_number: "ORD-real", total_amount: "12.34" }, error: null })
    expect(await processCheckout(BIZ, payload())).toEqual({ success: true, orderId: RECORD, orderNumber: "ORD-real", total: 12.34 })
  })
})
