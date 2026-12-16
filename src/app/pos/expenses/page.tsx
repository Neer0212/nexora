import { redirect } from "next/navigation"
import { getWorkspaceContext } from "@/lib/workspace-data"
import { createClient } from "@/lib/supabase/server"
import ExpensesClient, { type Expense } from "./ExpensesClient"

export default async function ExpensesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const ctx = await getWorkspaceContext().catch(() => null)
  if (!ctx) redirect("/onboarding")
  
  const { data: expenses, error: expensesError } = await supabase
    .from('expenses')
    .select('*, supplier:suppliers(id, name)')
    .eq('business_id', ctx.businessId)
    .order('expense_date', { ascending: false })
    .limit(200)

  if (expensesError) throw new Error("Unable to load expenses: " + expensesError.message)
  
  const { data: suppliers, error: suppliersError } = await supabase
    .from('suppliers')
    .select('id, name')
    .eq('business_id', ctx.businessId)
    .order('name')

  if (suppliersError) throw new Error("Unable to load suppliers: " + suppliersError.message)

  return (
    <ExpensesClient 
      businessId={ctx.businessId} 
      expenses={(expenses as unknown as Expense[]) || []} 
      suppliers={suppliers || []} 
    />
  )
}
