import { redirect } from "next/navigation"
import type { Metadata } from "next"
import { createClient } from "@/lib/supabase/server"
import { getScenarios } from "./actions"
import SimulatorView from "@/components/simulator/SimulatorView"

export const metadata: Metadata = {
  title: "Decision Simulator | Nexora",
  description:
    "Model operational and financial scenarios deterministically against verified trailing-30-day business baselines.",
  alternates: { canonical: "/simulator" },
  robots: { index: false, follow: false },
}

export default async function SimulatorPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  // Load scenarios for the authenticated workspace context
  const scenariosResult = await getScenarios()

  // If unauthenticated or no business, handle redirects safely
  if (!scenariosResult.success) {
    if (scenariosResult.error === "AUTH_REQUIRED") {
      redirect("/login")
    }
    if (scenariosResult.error === "BUSINESS_REQUIRED") {
      redirect("/onboarding")
    }
  }

  const initialScenarios = scenariosResult.success ? scenariosResult.data : []
  const initialError = !scenariosResult.success ? scenariosResult.error : null

  return (
    <SimulatorView
      initialScenarios={initialScenarios}
      initialError={initialError}
    />
  )
}
