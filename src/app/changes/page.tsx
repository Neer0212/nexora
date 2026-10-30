import { redirect } from "next/navigation"
import { getWorkspaceData } from "@/lib/workspace-data"
import { computeChangesIntelligence } from "@/lib/business-metrics"
import ChangesView from "@/components/investigate/ChangesView"
import Breadcrumbs from "@/components/layout/Breadcrumbs"

export default async function ChangesPage() {
  let result
  try {
    result = await getWorkspaceData()
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "AUTH_REQUIRED") redirect("/login")
    if (e instanceof Error && e.message === "BUSINESS_REQUIRED") redirect("/onboarding")
    throw e
  }

  const intelligence = computeChangesIntelligence(result.rows, result.datasets)

  const viewData = {
    businessName: result.context.businessName,
    currencyCode: result.context.currencyCode,
    latestDate: intelligence.comparisonPeriod.currentEnd,
    datasets: result.datasets.map((d) => d.name),
    changes: intelligence.changes,
    topProductChanges: intelligence.productShifts.topProducts,
    topCustomerChanges: intelligence.customerShifts.topCustomers,
    intelligence,
    sourceComposition: intelligence.sourceComposition,
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-8">
      <Breadcrumbs
        items={[
          { label: "Overview", href: "/dashboard" },
          { label: "Investigate", href: "/autopsy" },
          { label: "What Changed" },
        ]}
      />
      <ChangesView data={viewData} />
    </div>
  )
}
