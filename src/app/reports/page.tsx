import { redirect } from "next/navigation"
import ReportsOverview from "@/components/reports/ReportsOverview"
import { getBusinessSnapshot } from "@/lib/business-snapshot"
import { createClient } from "@/lib/supabase/server"

export default async function ReportsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")
  let snapshot
  try {
    snapshot = await getBusinessSnapshot()
  } catch (error) {
    if (error instanceof Error && error.message === "AUTH_REQUIRED") redirect("/login")
    if (error instanceof Error && error.message === "BUSINESS_REQUIRED") redirect("/onboarding")
    throw error
  }
  return <ReportsOverview snapshot={snapshot} />
}
