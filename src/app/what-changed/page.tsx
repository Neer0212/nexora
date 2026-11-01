import { redirect } from "next/navigation"
import { getWorkspaceData } from "@/lib/workspace-data"
import { evaluateWhatChanged } from "@/lib/what-changed-engine"
import WhatChangedView from "@/components/what-changed/WhatChangedView"
import Breadcrumbs from "@/components/layout/Breadcrumbs"

export const metadata = {
  title: "What Changed | Nexora",
  description:
    "Evidence-first variance analysis tracking business performance across revenue, inventory, suppliers, expenditures, and customers.",
}

export default async function WhatChangedPage() {
  let wsData
  try {
    wsData = await getWorkspaceData()
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "AUTH_REQUIRED") redirect("/login")
    if (e instanceof Error && e.message === "BUSINESS_REQUIRED") redirect("/onboarding")
    throw e
  }

  const { changes, overview, relatedObservations } = evaluateWhatChanged(wsData)

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-8">
      <Breadcrumbs
        items={[
          { label: "Overview", href: "/dashboard" },
          { label: "Intelligence", href: "/brain" },
          { label: "What Changed" },
        ]}
      />
      <WhatChangedView
        initialChanges={changes}
        overview={overview}
        relatedObservations={relatedObservations}
        currencyCode={wsData.context.currencyCode || "USD"}
        businessName={wsData.context.businessName}
      />
    </div>
  )
}
