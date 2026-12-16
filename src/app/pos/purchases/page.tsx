import { redirect } from "next/navigation"
import { getWorkspaceContext } from "@/lib/workspace-data"
import { createClient } from "@/lib/supabase/server"
import PurchasesClient, { type Purchase } from "./PurchasesClient"

export default async function PurchasesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const ctx = await getWorkspaceContext().catch(() => null)
  if (!ctx) redirect("/onboarding")

  const { data: purchases, error: purchasesError } = await supabase
    .from('purchases')
    .select('*, supplier:suppliers(id, name), items:purchase_items(id, product_id, quantity_ordered, quantity_received, unit_cost)')
    .eq('business_id', ctx.businessId)
    .order('order_date', { ascending: false })
    .limit(100)

  const { data: products, error: productsError } = await supabase
    .from('products')
    .select('id, name, sku, barcode, unit_cost, stock_quantity')
    .eq('business_id', ctx.businessId)
    .eq('active', true)
    .order('name')

  const { data: suppliers, error: suppliersError } = await supabase
    .from('suppliers')
    .select('id, name')
    .eq('business_id', ctx.businessId)
    .order('name')

  if (purchasesError || productsError || suppliersError) throw new Error("Unable to load purchase data: " + (purchasesError || productsError || suppliersError)!.message)

  return (
    <PurchasesClient 
      businessId={ctx.businessId} 
      purchases={(purchases as unknown as Purchase[]) || []} 
      products={products || []} 
      suppliers={suppliers || []} 
    />
  )
}
