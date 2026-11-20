import { redirect } from "next/navigation"
import type { Metadata } from "next"
import { createClient } from "@/lib/supabase/server"
import { getRecommendations } from "./actions"
import { getWorkspaceContext } from "@/lib/workspace-data"
import RecommendationsView from "@/components/recommendations/RecommendationsView"

export const metadata: Metadata = {
  title: "Operational Recommendations | Nexora",
  description:
    "Evidence-driven operational recommendations derived deterministically from confirmed business ledgers.",
  alternates: { canonical: "/recommendations" },
  robots: { index: false, follow: false },
}

export default async function RecommendationsPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  let currencyCode = "INR"
  try {
    const wsContext = await getWorkspaceContext()
    currencyCode = wsContext.currencyCode || "INR"
  } catch (err: unknown) {
    if (err instanceof Error) {
      if (err.message === "AUTH_REQUIRED") redirect("/login")
      if (err.message === "BUSINESS_REQUIRED") redirect("/onboarding")
    }
    throw err
  }

  const result = await getRecommendations()

  if (!result.success) {
    if (result.error === "AUTH_REQUIRED") redirect("/login")
    if (result.error === "BUSINESS_REQUIRED") redirect("/onboarding")
  }

  const initialRecommendations = result.success ? result.data.recommendations : []
  const initialOverview = result.success
    ? result.data.overview
    : {
        totalActive: 0,
        criticalCount: 0,
        highCount: 0,
        inProgressCount: 0,
        acceptedCount: 0,
        completedCount: 0,
        needsReviewCount: 0,
      }
  const initialError = !result.success ? result.error : null

  return (
    <RecommendationsView
      initialRecommendations={initialRecommendations}
      initialOverview={initialOverview}
      currencyCode={currencyCode}
      initialError={initialError}
    />
  )
}
