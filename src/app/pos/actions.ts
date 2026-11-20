"use server"

import { createClient } from "@/lib/supabase/server"
import { z } from "zod"
import { revalidatePath } from "next/cache"
import { actionError, moneySchema, quantitySchema, requestKeySchema, requirePOSPermission, validRpcId } from "./action-utils"

const checkoutSchema = z.object({
  customer_id: z.string().uuid().optional(),
  discount: moneySchema.default(0),
  payment_method: z.string().trim().min(1).max(50),
  idempotency_key: requestKeySchema,
  items: z.array(z.object({
    product_id: z.string().uuid().nullable(),
    name: z.string().trim().min(1).max(500),
    sku: z.string().max(200).nullable().optional(),
    barcode: z.string().max(200).nullable().optional(),
    quantity: quantitySchema,
    price: moneySchema,
    cost: moneySchema,
    tax: moneySchema,
  })).min(1).max(500),
}).superRefine((data, ctx) => {
  const ids = data.items.flatMap(item => item.product_id ? [item.product_id] : [])
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "Duplicate product in cart" })
  for (const item of data.items) {
    if (!item.product_id && item.tax > item.price * item.quantity) {
      ctx.addIssue({ code: "custom", message: "Custom item tax exceeds its subtotal" })
    }
  }
})

export type CheckoutPayload = z.infer<typeof checkoutSchema>

export async function processCheckout(businessId: string, payload: CheckoutPayload) {
  try {
    await requirePOSPermission(businessId, "sales.create")
    const parsed = checkoutSchema.safeParse(payload)
    if (!parsed.success) return { success: false, error: "Invalid checkout data" }
    const data = parsed.data
    const supabase = await createClient()
    // The database owns catalog pricing, arithmetic, stock locks and replay.
    // A current-stock precheck would reject a retry of an already committed sale.
    const { data: orderId, error } = await supabase.rpc("process_pos_checkout_v26a", {
      p_business_id: businessId,
      p_customer_id: data.customer_id ?? null,
      p_discount: data.discount,
      p_payment_method: data.payment_method,
      p_items: data.items,
      p_idempotency_key: data.idempotency_key,
    })
    if (error) return { success: false, error: error.message }
    if (!validRpcId(orderId)) return { success: false, error: "Checkout did not return an order. Retry with the same request." }
    const { data: order, error: receiptError } = await supabase.from("orders")
      .select("order_number, total_amount").eq("business_id", businessId).eq("id", orderId).single()
    if (receiptError || !order?.order_number || order.total_amount == null || !Number.isFinite(Number(order.total_amount))) {
      return { success: false, error: "Unable to load the checkout receipt. Retry the same checkout to recover it safely." }
    }
    revalidatePath("/pos/orders")
    revalidatePath("/pos/inventory")
    revalidatePath("/pos/products")
    return { success: true, orderId, orderNumber: order.order_number as string, total: Number(order.total_amount) }
  } catch (error) { return { success: false, error: actionError(error) } }
}

export async function getPOSProducts(businessId: string, query: string) {
  await requirePOSPermission(businessId, "read")
  const supabase = await createClient()
  let q = supabase.from("products")
    .select("id, name, sku, barcode, selling_price, unit_cost, tax_rate, stock_quantity, low_stock_threshold")
    .eq("business_id", businessId).eq("active", true)
  // Quote filter values so punctuation cannot introduce additional predicates.
  const term = query.trim().slice(0, 200).replace(/[\\%_]/g, "\\$&")
  if (term) {
    const pattern = JSON.stringify("%" + term + "%")
    q = q.or("name.ilike." + pattern + ",sku.ilike." + pattern + ",barcode.ilike." + pattern)
  }
  const { data, error } = await q.limit(20)
  if (error) throw new Error("Unable to search products: " + error.message)
  if (!data) throw new Error("Unable to search products")
  return data
}

export async function quickCreateCustomer(businessId: string, name: string, phone: string) {
  try {
    await requirePOSPermission(businessId, "customers.write")
    const parsed = z.object({ name: z.string().trim().min(1).max(200), phone: z.string().trim().max(50) }).safeParse({ name, phone })
    if (!parsed.success) return { success: false, error: "Invalid customer data" }
    const supabase = await createClient()
    const { data, error } = await supabase.from("customers")
      .insert({ business_id: businessId, ...parsed.data }).select("id, name, phone").single()
    if (error) return { success: false, error: error.message }
    if (!data) return { success: false, error: "Customer was not created" }
    revalidatePath("/pos/customers")
    return { success: true, customer: data }
  } catch (error) { return { success: false, error: actionError(error) } }
}
