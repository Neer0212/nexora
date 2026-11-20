import { beforeEach, describe, expect, it, vi } from "vitest"
import { saveSupplier, getSupplierActivity } from "@/app/pos/suppliers/actions"
import { BIZ, RECORD, client, chain, resetPOSMocks } from "./helpers/pos-action-mocks"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/supabase/server", async () => ({ createClient: (await import("./helpers/pos-action-mocks")).mocks.createClient }))
vi.mock("@/lib/workspace-data", async () => ({ getWorkspaceContext: (await import("./helpers/pos-action-mocks")).mocks.getWorkspaceContext }))

describe("supplier management (mocked data boundary)", () => {
  beforeEach(() => resetPOSMocks())
  it("rejects foreign workspace", async () => {
    await expect(saveSupplier("other", { name: "Supplier", status: "Active" })).rejects.toThrow("Unauthorized workspace")
    await expect(getSupplierActivity("other", RECORD)).rejects.toThrow("Unauthorized workspace")
  })
  it("rejects missing name", async () => {
    await expect(saveSupplier(BIZ, { name: "", status: "Active" })).rejects.toThrow()
    expect(chain.insert).not.toHaveBeenCalled()
  })
  it("creates and updates suppliers", async () => {
    await saveSupplier(BIZ, { name: "Supplier", status: "Active" })
    expect(chain.insert).toHaveBeenCalled()
    await saveSupplier(BIZ, { id: RECORD, name: "Supplier", status: "Inactive" })
    expect(chain.update).toHaveBeenCalledWith(expect.objectContaining({ status: "Inactive", business_id: BIZ }))
    expect(chain.eq).toHaveBeenCalledWith("business_id", BIZ)
  })
  it("loads actual purchases and product inventory with tenant filters", async () => {
    expect(await getSupplierActivity(BIZ, RECORD)).toEqual({ transactions: [], purchases: [] })
    expect(client.from).toHaveBeenNthCalledWith(1, "inventory_transactions")
    expect(client.from).toHaveBeenNthCalledWith(2, "purchases")
    expect(chain.select).toHaveBeenCalledWith("*, product:products(id, name, sku)")
    expect(chain.eq).toHaveBeenCalledWith("business_id", BIZ)
    expect(chain.eq).toHaveBeenCalledWith("supplier_id", RECORD)
  })
  it.each([1, 2])("surfaces activity query %s failure", async index => {
    if (index === 2) chain.limit.mockResolvedValueOnce({ data: [], error: null })
    chain.limit.mockResolvedValueOnce({ data: null, error: { message: "Database error" } })
    await expect(getSupplierActivity(BIZ, RECORD)).rejects.toThrow("Database error")
  })
  it("fails closed if update matched no row", async () => {
    chain.single.mockResolvedValue({ data: null, error: null })
    await expect(saveSupplier(BIZ, { id: RECORD, name: "Supplier", status: "Active" })).rejects.toThrow("not confirmed")
  })
})
