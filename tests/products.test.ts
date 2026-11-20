import { beforeEach, describe, expect, it, vi } from "vitest"
import { saveProduct, toggleProductActive, type ProductFormValues } from "@/app/pos/products/actions"
import { BIZ, PRODUCT, KEY, client, resetPOSMocks } from "./helpers/pos-action-mocks"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/supabase/server", async () => ({ createClient: (await import("./helpers/pos-action-mocks")).mocks.createClient }))
vi.mock("@/lib/workspace-data", async () => ({ getWorkspaceContext: (await import("./helpers/pos-action-mocks")).mocks.getWorkspaceContext }))

const product = (): ProductFormValues => ({ name: "Coffee", barcode: "12345", sku: "COF", selling_price: 15, low_stock_threshold: 1, active: true })

describe("product actions (mocked product/ledger RPC contract)", () => {
  beforeEach(() => resetPOSMocks())
  it("rejects cross-workspace creation", async () => {
    expect((await saveProduct("other", product(), KEY)).error).toBe("Unauthorized workspace")
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it("creates products with opening stock through RPC", async () => {
    expect((await saveProduct(BIZ, { ...product(), opening_stock: 5 }, KEY)).success).toBe(true)
    expect(client.rpc).toHaveBeenCalledWith("save_pos_product", { p_business_id: BIZ, p_product: { ...product(), opening_stock: 5 }, p_idempotency_key: KEY })
    expect(client.from).not.toHaveBeenCalled()
  })
  it.each(["barcode", "SKU"])("surfaces concurrent duplicate %s rejection from database", async field => {
    client.rpc.mockResolvedValue({ data: null, error: { message: field + " is already assigned" } })
    expect((await saveProduct(BIZ, product(), KEY)).error).toContain(field + " is already assigned")
  })
  it("updates metadata without serializing stock", async () => {
    expect((await saveProduct(BIZ, { ...product(), id: PRODUCT }, KEY)).success).toBe(true)
    const data = client.rpc.mock.calls[0][1].p_product
    expect(data.id).toBe(PRODUCT)
    expect(data).not.toHaveProperty("stock_quantity")
    expect(data).not.toHaveProperty("opening_stock")
  })
  it("rejects direct stock and opening stock on existing products", async () => {
    const current = { ...product(), id: PRODUCT }
    expect((await saveProduct(BIZ, { ...current, opening_stock: 5 }, KEY)).success).toBe(false)
    expect((await saveProduct(BIZ, { ...current, stock_quantity: 5 } as ProductFormValues, KEY)).success).toBe(false)
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it("rejects invalid financial values and unkeyed writes", async () => {
    for (const patch of [{ selling_price: -1 }, { selling_price: Infinity }, { unit_cost: -1 }, { tax_rate: 101 }, { opening_stock: -1 }, { low_stock_threshold: -1 }]) {
      expect((await saveProduct(BIZ, { ...product(), ...patch }, KEY)).success).toBe(false)
    }
    expect((await saveProduct(BIZ, product())).success).toBe(false)
    expect(client.rpc).not.toHaveBeenCalled()
  })
  it("toggles activation through a minimal keyed RPC", async () => {
    expect((await toggleProductActive(BIZ, PRODUCT, false, KEY)).success).toBe(true)
    expect(client.rpc).toHaveBeenCalledWith("save_pos_product", { p_business_id: BIZ, p_product: { id: PRODUCT, active: false }, p_idempotency_key: KEY })
  })
  it("fails closed on null response and transport failure", async () => {
    client.rpc.mockResolvedValueOnce({ data: null, error: null }).mockRejectedValueOnce(new Error("offline"))
    expect((await saveProduct(BIZ, product(), KEY)).success).toBe(false)
    expect((await toggleProductActive(BIZ, PRODUCT, true, KEY)).error).toBe("offline")
  })
})
