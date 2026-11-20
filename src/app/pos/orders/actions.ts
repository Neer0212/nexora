"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { actionError, quantitySchema, requestKeySchema, requirePOSPermission, validRpcId } from "../action-utils"

export type ReturnItem = { order_item_id: string; quantity: number }
const returnSchema = z.object({
  originalOrderId: z.string().uuid(),
  reason: z.string().trim().min(1).max(1000),
  idempotencyKey: requestKeySchema,
  items: z.array(z.object({ order_item_id: z.string().uuid(), quantity: quantitySchema })).min(1).max(500).nullable(),
}).refine(data => !data.items || new Set(data.items.map(item => item.order_item_id)).size === data.items.length, "Duplicate return item")

export async function processReturn(businessId: string, originalOrderId: string, reason?: string, idempotencyKey?: string, items?: ReturnItem[] | null) {
  try {
    await requirePOSPermission(businessId, "returns.create")
    const parsed = returnSchema.safeParse({ originalOrderId, reason: reason || "Customer return", idempotencyKey, items: items ?? null })
    if (!parsed.success) return { success: false, error: "Invalid return data or missing retry key" }
    const supabase = await createClient()
    const { data: returnOrderId, error } = await supabase.rpc("process_pos_return", {
      p_business_id: businessId,
      p_original_order_id: parsed.data.originalOrderId,
      p_reason: parsed.data.reason,
      p_idempotency_key: parsed.data.idempotencyKey,
      p_items: parsed.data.items,
    })
    if (error) return { success: false, error: error.message }
    if (!validRpcId(returnOrderId)) return { success: false, error: "Return did not produce a refund order" }
    revalidatePath("/pos/orders")
    revalidatePath("/pos/inventory")
    revalidatePath("/pos/products")
    return { success: true, returnOrderId }
  } catch (error) { return { success: false, error: actionError(error) } }
}
