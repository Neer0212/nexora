import { redirect } from "next/navigation"
import { getWorkspaceData } from "@/lib/workspace-data"
import { rowsForDomain } from "@/lib/dataset-utils"
import { computeProjectIntelligence } from "@/lib/business-metrics"
import { detectWorkspaceSourceComposition } from "@/lib/provenance"
import ProjectsView from "@/components/investigate/ProjectsView"
import Breadcrumbs from "@/components/layout/Breadcrumbs"

export default async function ProjectsPage() {
  let result
  try {
    result = await getWorkspaceData()
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "AUTH_REQUIRED") redirect("/login")
    if (e instanceof Error && e.message === "BUSINESS_REQUIRED") redirect("/onboarding")
    throw e
  }

  const projectClassified = result.rows.filter((r) => r.datasetKind === "projects")
  const projectRows = rowsForDomain(result.rows, "projects")
  // Extract expense rows across finance domain and rows with explicit project_id
  const expenseRows = result.rows
    .filter((r) => r.datasetKind === "finance" || r.row.project_id || r.row.projectId)
    .map((r) => r.row)

  const metrics = computeProjectIntelligence(projectRows, expenseRows)
  const sourceComposition = detectWorkspaceSourceComposition(result.datasets, projectClassified)

  const viewData = {
    businessName: result.context.businessName,
    currencyCode: result.context.currencyCode,
    latestDate: null,
    datasets: result.datasets.map((d) => d.name),
    projects: metrics.projects,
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
            { label: "Projects & Initiatives" },
          ]}
        />
        <div className="mt-4 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-brand-action animate-pulse" />
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-link">
                Initiatives & Delivery
              </p>
            </div>
            <h1 className="mt-2 text-3xl font-extrabold text-text-primary tracking-tight sm:text-4xl">
              Project Intelligence
            </h1>
            <p className="text-text-muted mt-1.5 text-sm">
              Evidence-backed portfolio analysis, budget vs. actual spend, and timeline risk across all operational initiatives.
            </p>
          </div>
        </div>
      </div>

      <ProjectsView data={viewData} />
    </div>
  )
}
