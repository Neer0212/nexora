"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requestKeySchema, requirePOSPermission } from "../action-utils"

const EXPENSE_CATEGORIES = [
  'Rent', 'Utilities', 'Salary', 'Marketing', 'Transport', 
  'Supplies', 'Packaging', 'Maintenance', 'Insurance', 'Other'
] as const

const expenseSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  category: z.enum(EXPENSE_CATEGORIES),
  description: z.string().optional().nullable(),
  amount: z.coerce.number().finite().min(0, "Amount must be positive").max(999_999_999_999.99).refine(value => /^\d+(\.\d{1,2})?$/.test(String(value)), "Amount supports at most two decimal places"),
  expense_date: z.iso.date(),
  supplier_id: z.string().uuid().optional().nullable(),
  payment_method: z.string().optional().nullable(),
  payment_status: z.string().optional().nullable(),
  tax_amount: z.coerce.number().finite().min(0).max(999_999_999_999.99).refine(value => /^\d+(\.\d{1,2})?$/.test(String(value)), "Tax supports at most two decimal places").optional().default(0),
  reference_number: z.string().optional().nullable(),
})

export async function saveExpense(businessId: string, values: z.infer<typeof expenseSchema>, idempotencyKey?: string) {
  await requirePOSPermission(businessId, "expenses.write")

  const supabase = await createClient()
  const parsed = expenseSchema.parse(values)
  if (!parsed.id && !requestKeySchema.safeParse(idempotencyKey).success) throw new Error("A valid expense retry key is required")
  
  const payload = {
    business_id: businessId,
    category: parsed.category,
    description: parsed.description ?? null,
    amount: parsed.amount,
    expense_date: parsed.expense_date,
    supplier_id: parsed.supplier_id || null,
    payment_method: parsed.payment_method || null,
    payment_status: parsed.payment_status || 'Pending',
    tax_amount: parsed.tax_amount || 0,
    reference_number: parsed.reference_number || null,
  }

  if (parsed.id) {
    const { data, error } = await supabase
      .from("expenses")
      .update(payload)
      .eq("id", parsed.id)
      .eq("business_id", businessId)
      .select("id").single()
      
    if (error) throw new Error(error.message)
    if (!data) throw new Error("Expense update was not confirmed")
  } else {
    const { error } = await supabase
      .from("expenses")
      .insert([{ id: idempotencyKey, ...payload }])
      
    if (error) {
      if (error.code !== "23505") throw new Error(error.message)
      // A retry may follow a committed insert whose response was lost. Compare
      // all persisted inputs before treating the existing primary key as replay.
      const { data: existing, error: lookupError } = await supabase.from("expenses")
        .select("business_id, category, description, amount, expense_date, supplier_id, payment_method, payment_status, tax_amount, reference_number")
        .eq("id", idempotencyKey!).eq("business_id", businessId).single()
      if (lookupError || !existing) throw new Error("Unable to verify the previous expense request. Retry the same request.")
      const matches = Object.entries(payload).every(([field, value]) => {
        const stored = existing[field as keyof typeof payload]
        return field === "amount" || field === "tax_amount" ? stored != null && Number(stored) === value : stored === value
      })
      if (!matches) throw new Error("This expense retry key was already used for different data.")
    }
  }

  revalidatePath("/pos/expenses")
}

export async function deleteExpense(businessId: string, expenseId: string) {
  await requirePOSPermission(businessId, "expenses.write")
  if (!z.string().uuid().safeParse(expenseId).success) throw new Error("Invalid expense")

  const supabase = await createClient()
  const { data, error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", expenseId)
    .eq("business_id", businessId)
    .select("id").single()

  if (error) throw new Error(error.message)
  if (!data) throw new Error("Expense deletion was not confirmed")
  revalidatePath("/pos/expenses")
}
