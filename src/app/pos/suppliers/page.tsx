import { redirect } from "next/navigation"
import { getWorkspaceContext } from "@/lib/workspace-data"
import { createClient } from "@/lib/supabase/server"
import SuppliersClient from "./SuppliersClient"

export default async function SuppliersPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const ctx = await getWorkspaceContext().catch(() => null)
  if (!ctx) redirect("/onboarding")
  
  const { data: suppliers, error: suppliersError } = await supabase
    .from('suppliers')
    .select('*')
    .eq('business_id', ctx.businessId)
    .order('name')

  if (suppliersError) throw new Error("Unable to load suppliers: " + suppliersError.message)
  
  const { data: supplierPurchases, error: expError } = await supabase
    .from('purchases')
    .select('supplier_id, total_amount')
    .eq('business_id', ctx.businessId)
    .neq('status', 'cancelled')
    .not('supplier_id', 'is', null)
    
  if (expError) throw new Error("Unable to load supplier purchases: " + expError.message)
  
  const purchaseAggregates = (supplierPurchases || []).reduce((acc: Record<string, number>, exp) => {
    if (exp.supplier_id) {
      if (!acc[exp.supplier_id]) acc[exp.supplier_id] = 0;
      acc[exp.supplier_id] += Number(exp.total_amount)
    }
    return acc
  }, {} as Record<string, number>)

  return (
    <SuppliersClient 
      businessId={ctx.businessId} 
      suppliers={suppliers || []} 
      purchaseAggregates={purchaseAggregates}
    />
  )
}
