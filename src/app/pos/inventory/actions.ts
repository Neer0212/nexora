"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { actionError, moneySchema, quantitySchema, requestKeySchema, requirePOSPermission } from "../action-utils"

const adjustmentSchema = z.object({
  product_id: z.string().uuid(),
  supplier_id: z.string().uuid().optional().nullable(),
  transaction_type: z.enum(["adjustment", "transfer"]),
  quantity: quantitySchema,
  is_negative: z.boolean(),
  unit_cost: moneySchema.optional(),
  reference: z.string().trim().min(1, "An adjustment reason is required").max(1000),
  idempotency_key: requestKeySchema,
})

export type AdjustmentPayload = z.infer<typeof adjustmentSchema>

export async function submitInventoryTransaction(businessId: string, payload: AdjustmentPayload) {
  try {
    await requirePOSPermission(businessId, "stock.adjust")
    const parsed = adjustmentSchema.safeParse(payload)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message || "Invalid data" }
    const data = parsed.data
    const supabase = await createClient()
    const { data: newStock, error } = await supabase.rpc("atomic_stock_adjustment", {
      p_business_id: businessId,
      p_product_id: data.product_id,
      p_delta: data.is_negative ? -data.quantity : data.quantity,
      p_type: data.transaction_type,
      p_unit_cost: data.unit_cost ?? null,
      p_supplier_id: data.supplier_id ?? null,
      p_reference: data.reference,
      p_idempotency_key: data.idempotency_key,
    })
    if (error) return { success: false, error: error.message.includes("products_stock_quantity_check") ? "Insufficient stock to complete this transaction." : error.message }
    if (newStock == null || !Number.isFinite(Number(newStock)) || Number(newStock) < 0) return { success: false, error: "Stock adjustment was not confirmed" }
    revalidatePath("/pos/inventory")
    revalidatePath("/pos/products")
    return { success: true, newStock: Number(newStock) }
  } catch (error) { return { success: false, error: actionError(error) } }
}
