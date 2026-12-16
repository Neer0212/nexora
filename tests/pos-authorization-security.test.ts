/**
 * Tests for Nexora POS Multi-Tenant Authorization & Session Security (Phase 2 Remediation)
 *
 * Verifies:
 * - Unauthorized Server Action invocation rejection
 * - Cross-business access denial across POS modules
 * - Session expiration / unauthenticated access rejection
 * - Fail-closed server-side authorization independent of client state
 */

import { describe, it, expect, vi, beforeEach } from "vitest"
import { saveExpense, deleteExpense } from "@/app/pos/expenses/actions"
import { saveCustomer, getCustomerHistory } from "@/app/pos/customers/actions"
import { getPOSProducts, quickCreateCustomer, processCheckout } from "@/app/pos/actions"
import { submitInventoryTransaction } from "@/app/pos/inventory/actions"
import { processReturn } from "@/app/pos/orders/actions"
import * as workspaceDataModule from "@/lib/workspace-data"
import * as supabaseServerModule from "@/lib/supabase/server"

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}))

type MockSupabaseClient = Awaited<ReturnType<typeof supabaseServerModule.createClient>>

describe("Phase 2 Remediation — POS Multi-Tenant Authorization Security", () => {
  const authorizedBizId = "biz-authorized-100"
  const attackerBizId = "biz-attacker-999"

  const mockContext = {
    userId: "user-100",
    userEmail: "operator@retail.com",
    businessId: authorizedBizId,
    businessName: "Authorized Business",
    currencyCode: "USD",
    role: "owner",
    industry: "retail" as const,
    businessType: null,
    industryConfig: {} as unknown as ReturnType<typeof import("@/lib/industries").getIndustryConfig>,
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  // -------------------------------------------------------------------------
  // 1. Expenses Authorization
  // -------------------------------------------------------------------------
  describe("Expenses Authorization", () => {
    it("rejects saveExpense when user is unauthenticated", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockRejectedValue(new Error("AUTH_REQUIRED"))

      await expect(
        saveExpense(authorizedBizId, {
          category: "Rent",
          amount: 1500,
          expense_date: "2026-11-01",
          tax_amount: 0,
        })
      ).rejects.toThrow("Unauthorized workspace")
    })

    it("rejects cross-business saveExpense when target businessId does not match context", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)

      await expect(
        saveExpense(attackerBizId, {
          category: "Marketing",
          amount: 500,
          expense_date: "2026-11-01",
          tax_amount: 0,
        })
      ).rejects.toThrow("Unauthorized workspace")
    })

    it("rejects deleteExpense when target businessId does not match context", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)

      await expect(deleteExpense(attackerBizId, "exp-123")).rejects.toThrow("Unauthorized workspace")
    })

    it("allows saveExpense when user is authenticated member of the target business", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)

      const insertSpy = vi.fn().mockResolvedValue({ error: null })
      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          insert: insertSpy,
        }),
      }

      vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
        mockSupabase as unknown as MockSupabaseClient
      )

      await expect(
        saveExpense(authorizedBizId, {
          category: "Supplies",
          amount: 120,
          expense_date: "2026-11-01",
          tax_amount: 0,
        }, "40000000-0000-4000-8000-000000000001")
      ).resolves.not.toThrow()

      expect(insertSpy).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            business_id: authorizedBizId,
            category: "Supplies",
            amount: 120,
          }),
        ])
      )
    })
  })

  // -------------------------------------------------------------------------
  // 2. Customers Authorization
  // -------------------------------------------------------------------------
  describe("Customers Authorization", () => {
    it("rejects cross-business customer creation", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)

      const mockSupabase = {
        auth: {
          getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-100" } } }),
        },
      }
      vi.spyOn(supabaseServerModule, "createClient").mockResolvedValue(
        mockSupabase as unknown as MockSupabaseClient
      )

      const res = await saveCustomer(attackerBizId, {
        name: "Foreign Customer",
        type: "Individual",
        is_active: true,
      })

      expect(res.success).toBe(false)
      expect(res.error).toBe("Unauthorized")
    })

    it("rejects cross-business customer history requests visibly", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)

      await expect(getCustomerHistory(attackerBizId, "cust-123")).rejects.toThrow("Unauthorized workspace")
    })

    it("rejects unauthenticated customer history visibly", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockRejectedValue(new Error("AUTH_REQUIRED"))

      await expect(getCustomerHistory(authorizedBizId, "cust-123")).rejects.toThrow("Unauthorized workspace")
    })
  })

  // -------------------------------------------------------------------------
  // 3. POS Products & Quick-Create Authorization
  // -------------------------------------------------------------------------
  describe("POS Products & Checkout Authorization", () => {
    it("rejects cross-business product lookups via getPOSProducts", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)

      await expect(getPOSProducts(attackerBizId, "espresso")).rejects.toThrow("Unauthorized workspace")
    })

    it("rejects quickCreateCustomer when caller businessId does not match context", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)

      const res = await quickCreateCustomer(attackerBizId, "Bob", "555-1234")
      expect(res.success).toBe(false)
      expect(res.error).toBe("Unauthorized workspace")
    })

    it("rejects cross-business checkout attempt in processCheckout", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)

      const res = await processCheckout(attackerBizId, {
        idempotency_key: "40000000-0000-4000-8000-000000000001",
        discount: 0,
        payment_method: "cash",
        items: [{ product_id: null, name: "Custom item", quantity: 1, price: 10, cost: 5, tax: 0 }],
      })

      expect(res.success).toBe(false)
      expect(res.error).toBe("Unauthorized workspace")
    })

    it("rejects cross-business returns via processReturn", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)

      const res = await processReturn(attackerBizId, "order-123")
      expect(res.success).toBe(false)
      expect(res.error).toBe("Unauthorized workspace")
    })

    it("rejects cross-business inventory adjustments in submitInventoryTransaction", async () => {
      vi.spyOn(workspaceDataModule, "getWorkspaceContext").mockResolvedValue(mockContext)

      const res = await submitInventoryTransaction(attackerBizId, {
        idempotency_key: "40000000-0000-4000-8000-000000000001",
        reference: "Count correction",
        product_id: "prod-1",
        transaction_type: "adjustment",
        quantity: 5,
        is_negative: false,
      })

      expect(res.success).toBe(false)
      expect(res.error).toBe("Unauthorized workspace")
    })
  })
})
