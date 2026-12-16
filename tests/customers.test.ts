import { beforeEach, describe, expect, it, vi } from "vitest"
import { saveCustomer, getCustomerHistory } from "@/app/pos/customers/actions"
import { BIZ, RECORD, mocks, client, chain, resetPOSMocks } from "./helpers/pos-action-mocks"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/supabase/server", async () => ({ createClient: (await import("./helpers/pos-action-mocks")).mocks.createClient }))
vi.mock("@/lib/workspace-data", async () => ({ getWorkspaceContext: (await import("./helpers/pos-action-mocks")).mocks.getWorkspaceContext }))

const customer = { name: "Customer", email: "person@example.com", phone: "123456", type: "Individual" as const, location: "Town", is_active: true }

describe("customer management (mocked data boundary)", () => {
  beforeEach(() => resetPOSMocks())
  it("creates a customer with workspace ownership", async () => {
    expect((await saveCustomer(BIZ, customer)).success).toBe(true)
    expect(chain.insert).toHaveBeenCalledWith({ business_id: BIZ, ...customer })
  })
  it("updates an existing customer and preserves inactive status", async () => {
    expect((await saveCustomer(BIZ, { ...customer, id: RECORD, is_active: false })).success).toBe(true)
    expect(chain.update).toHaveBeenCalledWith({ business_id: BIZ, ...customer, is_active: false })
    expect(chain.eq).toHaveBeenCalledWith("id", RECORD)
    expect(chain.eq).toHaveBeenCalledWith("business_id", BIZ)
  })
  it("rejects invalid customer data", async () => {
    expect((await saveCustomer(BIZ, { ...customer, name: "", email: "invalid" })).error).toBe("Name is required")
    expect(chain.insert).not.toHaveBeenCalled()
  })
  it("rejects unauthenticated and foreign workspaces", async () => {
    expect((await saveCustomer("other", customer)).error).toBe("Unauthorized")
    client.auth.getUser.mockResolvedValue({ data: { user: null } })
    expect((await saveCustomer(BIZ, customer)).error).toBe("Unauthorized")
    expect(chain.insert).not.toHaveBeenCalled()
  })
  it("returns same-tenant history", async () => {
    const history = [{ id: RECORD, order_number: "ORD-1", total_amount: 100, order_date: "2026-01-01", status: "confirmed", payment_method: "cash" }]
    chain.limit.mockResolvedValue({ data: history, error: null })
    expect(await getCustomerHistory(BIZ, RECORD)).toEqual(history)
    expect(client.from).toHaveBeenCalledWith("orders")
    expect(chain.eq).toHaveBeenCalledWith("business_id", BIZ)
    expect(chain.eq).toHaveBeenCalledWith("customer_id", RECORD)
    expect(chain.limit).toHaveBeenCalledWith(50)
  })
  it("surfaces history errors and rejects unauthorized history", async () => {
    chain.limit.mockResolvedValue({ data: null, error: { message: "Database error" } })
    await expect(getCustomerHistory(BIZ, RECORD)).rejects.toThrow("Database error")
    mocks.getWorkspaceContext.mockRejectedValue(new Error("AUTH_REQUIRED"))
    await expect(getCustomerHistory(BIZ, RECORD)).rejects.toThrow("Unauthorized workspace")
  })
  it("fails if an update matched no customer", async () => {
    chain.single.mockResolvedValue({ data: null, error: null })
    expect((await saveCustomer(BIZ, { ...customer, id: RECORD })).success).toBe(false)
  })
})
