import { redirect } from "next/navigation"
import { getWorkspaceData } from "@/lib/workspace-data"
import { rowsForDomain } from "@/lib/dataset-utils"
import {
  computeCustomerMetrics,
  computeProductMetrics,
  computePeriodComparison,
  computeSupplierMetrics,
} from "@/lib/business-metrics"
import { createClient } from "@/lib/supabase/server"
import EntitiesView from "@/components/investigate/EntitiesView"

// Schema: public.entities columns we read
// id, business_id, type (entity_type enum), name, code, email, phone, location, created_at
// RLS: is_business_member(business_id) — enforced server-side via RLS policy
const ENTITIES_LIMIT = 200

export default async function EntitiesPage() {
  let result
  try {
    result = await getWorkspaceData()
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "AUTH_REQUIRED") redirect("/login")
    if (e instanceof Error && e.message === "BUSINESS_REQUIRED") redirect("/onboarding")
    throw e
  }

  const salesRows = rowsForDomain(result.rows, "sales")
  const supplierRows = rowsForDomain(result.rows, "suppliers")

  const customerMetrics = computeCustomerMetrics(salesRows)
  const productMetrics = computeProductMetrics(salesRows)
  const supplierMetrics = computeSupplierMetrics(supplierRows)
  const comparison = computePeriodComparison(salesRows)

  // Query public.entities directly — workspace-scoped and RLS-enforced
  // Separate from public.suppliers and public.customers tables
  let directEntities: Array<{
    id: string
    type: string
    name: string
    code: string | null
    email: string | null
    phone: string | null
    location: string | null
    createdAt: string
  }> = []
  let directEntitiesTotal = 0
  let directEntitiesError: string | null = null

  try {
    const supabase = await createClient()
    const businessId = result.context.businessId

    // First get count (lightweight)
    const { count, error: countError } = await supabase
      .from("entities")
      .select("id", { count: "exact", head: true })
      .eq("business_id", businessId)

    if (countError) {
      directEntitiesError = countError.message
    } else {
      directEntitiesTotal = count ?? 0

      if (directEntitiesTotal > 0) {
        const { data: rows, error: rowsError } = await supabase
          .from("entities")
          .select("id, type, name, code, email, phone, location, created_at")
          .eq("business_id", businessId)
          .order("name", { ascending: true })
          .limit(ENTITIES_LIMIT)

        if (rowsError) {
          directEntitiesError = rowsError.message
        } else {
          directEntities = (rows ?? []).map((r) => ({
            id: r.id,
            type: r.type,
            name: r.name,
            code: r.code ?? null,
            email: r.email ?? null,
            phone: r.phone ?? null,
            location: r.location ?? null,
            createdAt: r.created_at,
          }))
        }
      }
    }
  } catch (err) {
    directEntitiesError = err instanceof Error ? err.message : "Failed to load directory records"
  }

  const data = {
    businessName: result.context.businessName,
    currencyCode: result.context.currencyCode,
    latestDate: comparison.latestDate,
    datasets: result.datasets.map((d) => d.name),
    customers: customerMetrics.topCustomers,
    totalCustomerCount: customerMetrics.uniqueCount,
    products: productMetrics.topProducts,
    totalProductCount: productMetrics.uniqueCount,
    suppliers: supplierMetrics.items,
    directEntities,
    directEntitiesTotal,
    directEntitiesLimit: ENTITIES_LIMIT,
    directEntitiesError,
  }

  return <EntitiesView {...data} />
}
