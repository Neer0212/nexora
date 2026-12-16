import { beforeEach, describe, expect, it, vi } from "vitest"
import { processCheckout, getPOSProducts, type CheckoutPayload } from "@/app/pos/actions"
import { BIZ, PRODUCT, RECORD, KEY, mocks, client, chain, resetPOSMocks } from "./helpers/pos-action-mocks"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/supabase/server", async () => ({ createClient: (await import("./helpers/pos-action-mocks")).mocks.createClient }))
vi.mock("@/lib/workspace-data", async () => ({ getWorkspaceContext: (await import("./helpers/pos-action-mocks")).mocks.getWorkspaceContext }))

const payload = (): CheckoutPayload => ({
  customer_id: RECORD, discount: 10, payment_method: "card", idempotency_key: KEY,
  items: [{ product_id: PRODUCT, name: "Coffee", quantity: 2, price: 90, cost: 0, tax: 0 }],
})

describe("checkout actions (mocked RPC contracts, not SQL integration)", () => {
  beforeEach(() => resetPOSMocks())

  it("rejects cross-workspace calls before creating a client", async () => {
    expect((await processCheckout("other", payload())).error).toBe("Unauthorized workspace")
    expect(mocks.createClient).not.toHaveBeenCalled()
  })

  it("leaves authoritative totals to SQL and reads back the actual receipt", async () => {
    expect(await processCheckout(BIZ, payload())).toEqual({ success: true, orderId: RECORD, orderNumber: "ORD-stored", total: 210 })
    expect(client.rpc).toHaveBeenCalledWith("process_pos_checkout_v26a", {
      p_business_id: BIZ, p_customer_id: RECORD,
      p_discount: 10, p_payment_method: "card",
      p_items: payload().items, p_idempotency_key: KEY,
    })
    expect(client.from).toHaveBeenCalledTimes(1)
    expect(client.from).toHaveBeenCalledWith("orders")
    expect(chain.eq).toHaveBeenCalledWith("business_id", BIZ)
    expect(chain.eq).toHaveBeenCalledWith("id", RECORD)
  })

  it("replays with the same key without checking current product stock", async () => {
    const first = await processCheckout(BIZ, payload())
    const retry = await processCheckout(BIZ, payload())
    expect(retry).toEqual(first)
    expect(client.rpc.mock.calls[0]).toEqual(client.rpc.mock.calls[1])
    expect(client.from.mock.calls.every(([table]) => table === "orders")).toBe(true)
  })

  it.each(["Insufficient stock", "Product not found for this business", "Customer not found for this business", "duplicate key"])("surfaces database rejection: %s", async message => {
    client.rpc.mockResolvedValue({ data: null, error: { message } })
    expect((await processCheckout(BIZ, payload())).error).toBe(message)
    expect(client.rpc).toHaveBeenCalledTimes(1)
    expect(client.from).not.toHaveBeenCalled()
  })

  it.each([0, -1, NaN, Infinity, 0.0001, 1_000_000_001])("rejects invalid quantity %s", async quantity => {
    const input = payload(); input.items[0].quantity = quantity
    expect((await processCheckout(BIZ, input)).success).toBe(false)
    expect(client.rpc).not.toHaveBeenCalled()
  })

  it.each([{ discount: -1 }, { discount: Infinity }, { idempotency_key: undefined }, { idempotency_key: "bad" }, { customer_id: "bad" }, { items: [] }])("rejects malformed input %j", async patch => {
    expect((await processCheckout(BIZ, { ...payload(), ...patch } as CheckoutPayload)).success).toBe(false)
    expect(client.rpc).not.toHaveBeenCalled()
  })

  it.each(["price", "cost", "tax"] as const)("rejects negative %s", async field => {
    const input = payload(); input.items[0][field] = -1
    expect((await processCheckout(BIZ, input)).success).toBe(false)
    expect(client.rpc).not.toHaveBeenCalled()
  })

  it("rejects duplicate products and excessive custom tax", async () => {
    const input = payload(); input.items.push(input.items[0])
    expect((await processCheckout(BIZ, input)).success).toBe(false)
    input.items = [{ product_id: null, name: "Custom", quantity: 1, price: 10, cost: 0, tax: 11 }]
    expect((await processCheckout(BIZ, input)).success).toBe(false)
    expect(client.rpc).not.toHaveBeenCalled()
  })

  it("supports bounded custom lines", async () => {
    const input = payload(); input.items[0].product_id = null
    expect((await processCheckout(BIZ, input)).success).toBe(true)
  })

  it("does not report success when receipt loading fails", async () => {
    chain.single.mockResolvedValue({ data: null, error: { message: "offline" } })
    expect((await processCheckout(BIZ, payload())).error).toContain("Retry the same checkout")
  })

  it.each([null, "", "not-an-id"])("rejects invalid RPC result %s", async data => {
    client.rpc.mockResolvedValue({ data, error: null })
    expect((await processCheckout(BIZ, payload())).success).toBe(false)
  })

  it("surfaces transport failure", async () => {
    client.rpc.mockRejectedValue(new Error("connection lost"))
    expect((await processCheckout(BIZ, payload())).error).toBe("connection lost")
  })

  it("does not hide search errors behind empty products", async () => {
    chain.limit.mockResolvedValue({ data: null, error: { message: "unavailable" } })
    await expect(getPOSProducts(BIZ, "coffee")).rejects.toThrow("unavailable")
  })

  it("quotes punctuation in search predicates", async () => {
    await getPOSProducts(BIZ, "a,b)")
    expect(chain.or).toHaveBeenCalledWith('name.ilike."%a,b)%",sku.ilike."%a,b)%",barcode.ilike."%a,b)%"')
  })
})
