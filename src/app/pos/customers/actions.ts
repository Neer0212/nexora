"use server"

import { createClient } from "@/lib/supabase/server"
import { z } from "zod"
import { revalidatePath } from "next/cache"
import { getWorkspaceContext } from "@/lib/workspace-data"
import { assertPermission } from "@/lib/permissions"
import { actionError, requirePOSPermission } from "../action-utils"

const customerSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1, "Name is required").max(200),
  email: z.string().email("Invalid email").optional().or(z.literal("")).nullable(),
  phone: z.string().optional().or(z.literal("")).nullable(),
  type: z.enum(["Individual", "Business", "Wholesale"]).default("Individual"),
  location: z.string().optional().or(z.literal("")).nullable(),
  is_active: z.boolean().default(true),
})

export type CustomerFormValues = z.infer<typeof customerSchema>

export async function saveCustomer(businessId: string, values: CustomerFormValues) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "Unauthorized" }

    const context = await getWorkspaceContext().catch(() => null)
    if (!context || context.businessId !== businessId) {
      return { success: false, error: "Unauthorized" }
    }
    assertPermission(context.role, "customers.write")

    const parsed = customerSchema.safeParse(values)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

    const payload = {
      business_id: businessId,
      name: parsed.data.name,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      type: parsed.data.type,
      location: parsed.data.location || null,
      is_active: parsed.data.is_active ?? true,
    }

    if (parsed.data.id) {
      const { data, error } = await supabase.from('customers').update(payload).eq('id', parsed.data.id).eq('business_id', businessId).select('id').single()
      if (error) return { success: false, error: error.message }
      if (!data) return { success: false, error: "Customer update was not confirmed" }
    } else {
      const { error } = await supabase.from('customers').insert(payload)
      if (error) return { success: false, error: error.message }
    }

    revalidatePath('/pos/customers')
    return { success: true }
  } catch (error) { return { success: false, error: actionError(error) } }
}

export async function getCustomerHistory(businessId: string, customerId: string) {
  await requirePOSPermission(businessId, "read")
  if (!z.string().uuid().safeParse(customerId).success) throw new Error("Invalid customer")

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('orders')
    .select('id, order_number, order_date, total_amount, status, payment_method')
    .eq('business_id', businessId)
    .eq('customer_id', customerId)
    .order('order_date', { ascending: false })
    .limit(50)

  if (error) throw new Error("Unable to load customer history: " + error.message)
  if (!data) throw new Error("Unable to load customer history")
  return data
}
