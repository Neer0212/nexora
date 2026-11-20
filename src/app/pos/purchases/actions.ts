"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { actionError, moneySchema, optionalDateSchema, quantitySchema, requestKeySchema, requirePOSPermission, validRpcId } from "../action-utils"

const createPurchaseSchema = z.object({
  supplier_id: z.string().uuid(),
  notes: z.string().max(4000).optional(),
  expected_date: optionalDateSchema,
  idempotency_key: requestKeySchema,
  items: z.array(z.object({ product_id: z.string().uuid(), quantity: quantitySchema, unit_cost: moneySchema })).min(1).max(500),
}).refine(data => new Set(data.items.map(item => item.product_id)).size === data.items.length, "Duplicate product")

export async function createPurchase(businessId: string, payload: z.infer<typeof createPurchaseSchema>) {
  try {
    await requirePOSPermission(businessId, "purchases.write")
    const parsed = createPurchaseSchema.safeParse(payload)
    if (!parsed.success) return { error: "Invalid purchase data or missing retry key" }
    const supabase = await createClient()
    const data = parsed.data
    const { data: purchaseId, error } = await supabase.rpc("process_purchase_create", {
      p_business_id: businessId,
      p_supplier_id: data.supplier_id,
      p_items: data.items.map(item => ({ product_id: item.product_id, quantity_ordered: item.quantity, unit_cost: item.unit_cost })),
      p_notes: data.notes || null,
      p_expected_date: data.expected_date || null,
      p_idempotency_key: data.idempotency_key,
    })
    if (error) return { error: error.message }
    if (!validRpcId(purchaseId)) return { error: "Purchase was not created" }
    revalidatePath("/pos/purchases")
    return { success: true, purchaseId }
  } catch (error) { return { error: actionError(error) } }
}

const receiveSchema = z.object({
  purchaseId: z.string().uuid(),
  idempotencyKey: requestKeySchema,
  items: z.array(z.object({ product_id: z.string().uuid(), quantity_received: quantitySchema, unit_cost: moneySchema })).min(1).max(500),
}).refine(data => new Set(data.items.map(item => item.product_id)).size === data.items.length, "Duplicate product")

export async function receivePurchase(businessId: string, purchaseId: string, items: { product_id: string; quantity_received: number; unit_cost: number }[], idempotencyKey?: string) {
  try {
    await requirePOSPermission(businessId, "purchases.receive")
    const parsed = receiveSchema.safeParse({ purchaseId, items, idempotencyKey })
    if (!parsed.success) return { error: "Invalid receiving data or missing retry key" }
    const supabase = await createClient()
    const { error } = await supabase.rpc("process_stock_in", {
      p_business_id: businessId,
      p_purchase_id: parsed.data.purchaseId,
      p_items: parsed.data.items,
      p_idempotency_key: parsed.data.idempotencyKey,
    })
    if (error) return { error: error.message }
    revalidatePath("/pos/purchases")
    revalidatePath("/pos/inventory")
    revalidatePath("/pos/products")
    return { success: true }
  } catch (error) { return { error: actionError(error) } }
}

export async function cancelPurchase(businessId: string, purchaseId: string) {
  try {
    await requirePOSPermission(businessId, "purchases.write")
    if (!z.string().uuid().safeParse(purchaseId).success) return { error: "Invalid purchase" }
    const supabase = await createClient()
    const { data, error } = await supabase.rpc("cancel_purchase", { p_business_id: businessId, p_purchase_id: purchaseId })
    if (error) return { error: error.message }
    if (!validRpcId(data)) return { error: "Purchase cancellation was not confirmed" }
    revalidatePath("/pos/purchases")
    return { success: true }
  } catch (error) { return { error: actionError(error) } }
}
