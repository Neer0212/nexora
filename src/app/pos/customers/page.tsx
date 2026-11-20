import { redirect } from "next/navigation"
import { getWorkspaceContext } from "@/lib/workspace-data"
import { createClient } from "@/lib/supabase/server"
import CustomersClient from "./CustomersClient"

export default async function CustomersPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const ctx = await getWorkspaceContext().catch(() => null)
  if (!ctx) redirect("/onboarding")

  // Fetch active customers only
  const { data: customers, error: customersError } = await supabase
    .from('customers')
    .select('*')
    .eq('business_id', ctx.businessId)
    .eq('is_active', true)
    .order('name')

  // Fetch order counts/totals per customer
  const { data: orderData, error: ordersError } = await supabase
    .from('orders')
    .select('customer_id, total_amount, order_date')
    .eq('business_id', ctx.businessId)

  if (customersError || ordersError) throw new Error("Unable to load customer data: " + (customersError || ordersError)!.message)
  return <CustomersClient businessId={ctx.businessId} customers={customers || []} orderData={orderData || []} />
}
