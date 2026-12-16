import { beforeEach, describe, expect, it, vi } from "vitest"
import { saveExpense } from "@/app/pos/expenses/actions"
import { BIZ, RECORD, KEY, client, chain, resetPOSMocks } from "./helpers/pos-action-mocks"

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/supabase/server", async () => ({ createClient: (await import("./helpers/pos-action-mocks")).mocks.createClient }))
vi.mock("@/lib/workspace-data", async () => ({ getWorkspaceContext: (await import("./helpers/pos-action-mocks")).mocks.getWorkspaceContext }))

const expense = { category: "Rent" as const, amount: 100, expense_date: "2026-11-01", tax_amount: 10 }
const persisted = { business_id: BIZ, category: "Rent", description: null, amount: "100.00", expense_date: "2026-11-01", supplier_id: null, payment_method: null, payment_status: "Pending", tax_amount: "10.00", reference_number: null }
function duplicate() { chain.then.mockImplementation(resolve => resolve({ error: { code: "23505", message: "Duplicate expense" } })); chain.single.mockResolvedValue({ data: persisted, error: null }) }

describe("expense creation retries using the existing UUID primary key (mocked database)", () => {
  beforeEach(() => resetPOSMocks())
  it("inserts the client-owned UUID with the canonical expense", async () => {
    await saveExpense(BIZ, expense, KEY)
    expect(chain.insert).toHaveBeenCalledWith([{ id: KEY, ...persisted, amount: 100, tax_amount: 10 }])
  })
  it.each([undefined, "", "invalid"])("rejects missing or invalid create key %s", async key => {
    await expect(saveExpense(BIZ, expense, key)).rejects.toThrow("retry key")
    expect(chain.insert).not.toHaveBeenCalled()
  })
  it("recovers an identical committed expense after a lost response", async () => {
    chain.then.mockImplementationOnce((resolve, reject) => reject(new Error("Response lost")))
    await expect(saveExpense(BIZ, expense, KEY)).rejects.toThrow("Response lost")
    duplicate()
    await expect(saveExpense(BIZ, expense, KEY)).resolves.toBeUndefined()
    expect(chain.insert.mock.calls[0]).toEqual(chain.insert.mock.calls[1])
    expect(chain.eq).toHaveBeenCalledWith("id", KEY)
    expect(chain.eq).toHaveBeenCalledWith("business_id", BIZ)
    expect(chain.update).not.toHaveBeenCalled()
  })
  it.each([{ amount: "101.00" }, { category: "Other" }, { tax_amount: "0.00" }, { supplier_id: RECORD }, { payment_status: "Paid" }, { description: "Changed" }, { expense_date: "2026-11-02" }, { business_id: RECORD }])("rejects conflicting prior payload %j", async patch => {
    duplicate()
    chain.single.mockResolvedValue({ data: { ...persisted, ...patch }, error: null })
    await expect(saveExpense(BIZ, expense, KEY)).rejects.toThrow("different data")
    expect(chain.update).not.toHaveBeenCalled()
  })
  it("does not turn an invisible or unavailable conflicting expense into success", async () => {
    duplicate()
    chain.single.mockResolvedValue({ data: null, error: { message: "No row" } })
    await expect(saveExpense(BIZ, expense, KEY)).rejects.toThrow("Unable to verify")
  })
  it("does not suppress other insert errors", async () => {
    chain.then.mockImplementation(resolve => resolve({ error: { code: "42501", message: "RLS denied" } }))
    await expect(saveExpense(BIZ, expense, KEY)).rejects.toThrow("RLS denied")
    expect(chain.single).not.toHaveBeenCalled()
  })
  it("retains the existing scoped update path without a creation key", async () => {
    await saveExpense(BIZ, { ...expense, id: RECORD })
    expect(chain.eq).toHaveBeenCalledWith("id", RECORD)
    expect(chain.eq).toHaveBeenCalledWith("business_id", BIZ)
    expect(chain.insert).not.toHaveBeenCalled()
  })
  it("rejects expense amounts that would be rounded by storage", async () => {
    await expect(saveExpense(BIZ, { ...expense, amount: 0.001 }, KEY)).rejects.toThrow("decimal places")
    expect(chain.insert).not.toHaveBeenCalled()
    expect(client.rpc).not.toHaveBeenCalled()
  })
})
