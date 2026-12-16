"use server"

import { createClient } from "@/lib/supabase/server"
import { z } from "zod"
import { revalidatePath } from "next/cache"
import { actionError, moneySchema, requestKeySchema, requirePOSPermission, validRpcId } from "../action-utils"

const productSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(500),
  sku: z.string().trim().max(200).optional().nullable(),
  barcode: z.string().trim().max(200).optional().nullable(),
  category: z.string().trim().max(200).optional().nullable(),
  brand: z.string().trim().max(200).optional().nullable(),
  unit: z.string().trim().max(50).optional().nullable(),
  unit_cost: moneySchema.optional().nullable(),
  selling_price: moneySchema,
  tax_rate: z.number().finite().min(0).max(100).optional().nullable(),
  opening_stock: z.number().finite().min(0).max(1_000_000_000).optional(),
  low_stock_threshold: z.number().finite().min(0).max(1_000_000_000).default(0),
  active: z.boolean().optional(),
}).strict().refine(data => !data.id || data.opening_stock === undefined, "Existing stock must be changed through Inventory")

export type ProductFormValues = z.infer<typeof productSchema>

export async function saveProduct(businessId: string, values: ProductFormValues, idempotencyKey?: string) {
  try {
    await requirePOSPermission(businessId, "products.write")
    const parsed = productSchema.safeParse(values)
    if (!parsed.success || !requestKeySchema.safeParse(idempotencyKey).success) return { success: false, error: "Invalid product data or missing retry key" }
    const supabase = await createClient()
    const { data, error } = await supabase.rpc("save_pos_product", { p_business_id: businessId, p_product: parsed.data, p_idempotency_key: idempotencyKey })
    if (error) return { success: false, error: error.message }
    if (!validRpcId(data)) return { success: false, error: "Product save was not confirmed" }
    revalidatePath("/pos/products")
    revalidatePath("/pos/inventory")
    return { success: true, productId: data }
  } catch (error) { return { success: false, error: actionError(error) } }
}

export async function toggleProductActive(businessId: string, productId: string, active: boolean, idempotencyKey?: string) {
  try {
    await requirePOSPermission(businessId, "products.write")
    if (!z.string().uuid().safeParse(productId).success || typeof active !== "boolean" || !requestKeySchema.safeParse(idempotencyKey).success) {
      return { success: false, error: "Invalid product request" }
    }
    const supabase = await createClient()
    const { data, error } = await supabase.rpc("save_pos_product", { p_business_id: businessId, p_product: { id: productId, active }, p_idempotency_key: idempotencyKey })
    if (error) return { success: false, error: error.message }
    if (!validRpcId(data)) return { success: false, error: "Product update was not confirmed" }
    revalidatePath("/pos/products")
    return { success: true }
  } catch (error) { return { success: false, error: actionError(error) } }
}
