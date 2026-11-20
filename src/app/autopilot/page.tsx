import { redirect } from "next/navigation"
import { getAutopilotData } from "./actions"
import { getWorkspaceContext } from "@/lib/workspace-data"
import AutopilotView from "@/components/autopilot/AutopilotView"
import Breadcrumbs from "@/components/layout/Breadcrumbs"

export const metadata = {
  title: "Autopilot | Nexora",
  description:
    "Governed action command center orchestrating recommendations, decision simulations, and operational evidence with sandboxed execution.",
}

export default async function AutopilotPage() {
  let context
  try {
    context = await getWorkspaceContext()
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "AUTH_REQUIRED") redirect("/login")
    if (e instanceof Error && e.message === "BUSINESS_REQUIRED") redirect("/onboarding")
    throw e
  }

  const result = await getAutopilotData()
  const actions = result.success ? result.data.actions : []
  const overview = result.success
    ? result.data.overview
    : {
        totalActions: 0,
        pendingApprovalCount: 0,
        approvedCount: 0,
        simulatedCount: 0,
        rejectedCount: 0,
        recentActivity: [],
      }

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-8">
      <Breadcrumbs
        items={[
          { label: "Overview", href: "/dashboard" },
          { label: "Decide", href: "/recommendations" },
          { label: "Autopilot" },
        ]}
      />
      <AutopilotView
        initialActions={actions}
        overview={overview}
        initialError={result.success ? null : result.error}
        currencyCode={context.currencyCode || "USD"}
        businessName={context.businessName}
      />
    </div>
  )
}
