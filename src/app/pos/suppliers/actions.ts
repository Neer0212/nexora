"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requirePOSPermission } from "../action-utils"

const supplierSchema = z.object({
  id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1, "Name is required").max(200),
  code: z.string().optional().nullable(),
  email: z.string().email("Invalid email").optional().or(z.literal("")).nullable(),
  phone: z.string().optional().nullable(),
  contact_name: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  status: z.enum(["Active", "Inactive"]).optional().default("Active"),
})

export async function saveSupplier(businessId: string, values: z.infer<typeof supplierSchema>) {
  await requirePOSPermission(businessId, "suppliers.write")

  const supabase = await createClient()
  
  const parsed = supplierSchema.parse(values)
  
  const payload = {
    business_id: businessId,
    name: parsed.name,
    code: parsed.code || null,
    email: parsed.email || null,
    phone: parsed.phone || null,
    contact_name: parsed.contact_name || null,
    location: parsed.location || null,
    status: parsed.status,
  }

  if (parsed.id) {
    const { data, error } = await supabase
      .from("suppliers")
      .update(payload)
      .eq("id", parsed.id)
      .eq("business_id", businessId)
      .select("id").single()
      
    if (error) throw new Error(error.message)
    if (!data) throw new Error("Supplier update was not confirmed")
  } else {
    const { error } = await supabase
      .from("suppliers")
      .insert([payload])
      
    if (error) throw new Error(error.message)
  }

  revalidatePath("/pos/suppliers")
}

export async function getSupplierActivity(businessId: string, supplierId: string) {
  await requirePOSPermission(businessId, "read")
  if (!z.string().uuid().safeParse(supplierId).success) throw new Error("Invalid supplier")

  const supabase = await createClient()
  
  const { data: inventoryTransactions, error: invError } = await supabase
    .from("inventory_transactions")
    .select("*, product:products(id, name, sku)")
    .eq("business_id", businessId)
    .eq("supplier_id", supplierId)
    .order("created_at", { ascending: false })
    .limit(10)
    
  if (invError) throw new Error("Unable to load supplier inventory: " + invError.message)
  
  const { data: purchases, error: purError } = await supabase
    .from("purchases")
    .select("id, purchase_number, order_date, total_amount, status")
    .eq("business_id", businessId)
    .eq("supplier_id", supplierId)
    .order("order_date", { ascending: false })
    .limit(10)

  if (purError) throw new Error("Unable to load supplier purchases: " + purError.message)
  if (!inventoryTransactions || !purchases) throw new Error("Unable to load supplier activity")

  return {
    transactions: inventoryTransactions || [],
    purchases: purchases || []
  }
}
