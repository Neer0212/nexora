import { redirect } from "next/navigation"
import { getWorkspaceData } from "@/lib/workspace-data"
import { rowsForDomain } from "@/lib/dataset-utils"
import { computeSupplierMetrics } from "@/lib/business-metrics"
import { detectWorkspaceSourceComposition } from "@/lib/provenance"
import SuppliersView from "@/components/investigate/SuppliersView"
import Breadcrumbs from "@/components/layout/Breadcrumbs"

export default async function SuppliersPage() {
  let result
  try {
    result = await getWorkspaceData()
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "AUTH_REQUIRED") redirect("/login")
    if (e instanceof Error && e.message === "BUSINESS_REQUIRED") redirect("/onboarding")
    throw e
  }

  const supplierClassified = result.rows.filter((r) => r.datasetKind === "suppliers")
  const supplierRows = rowsForDomain(result.rows, "suppliers")
  const allRows = result.rows.map((r) => r.row)

  // Correlate supplier master records with purchase orders & transactions across the unified layer
  const metrics = computeSupplierMetrics(supplierRows, undefined, allRows)
  const sourceComposition = detectWorkspaceSourceComposition(result.datasets, supplierClassified)

  const viewData = {
    businessName: result.context.businessName,
    currencyCode: result.context.currencyCode,
    latestDate: null,
    datasets: result.datasets.map((d) => d.name),
    metrics,
    sourceComposition,
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-8">
      <div>
        <Breadcrumbs
          items={[
            { label: "Overview", href: "/dashboard" },
            { label: "Investigate", href: "/autopsy" },
            { label: "Suppliers & Vendors" },
          ]}
        />
        <div className="mt-4 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-status-info-bg animate-pulse" />
              <p className="text-xs font-semibold uppercase tracking-wider text-status-info-text">
                Supply Chain &amp; Procurement
              </p>
            </div>
            <h1 className="mt-2 text-3xl font-extrabold text-text-primary tracking-tight sm:text-4xl">
              Suppliers &amp; Vendors
            </h1>
            <p className="text-text-muted mt-1.5 text-sm">
              Audit supplier lead times, procurement volume, delivery reliability, and risk across{" "}
              <span className="font-semibold text-text-primary">{result.context.businessName}</span>.
            </p>
          </div>
        </div>
      </div>

      <SuppliersView data={viewData} />
    </div>
  )
}
