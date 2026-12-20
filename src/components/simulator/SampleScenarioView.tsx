"use client"

import { useState } from "react"
import Link from "next/link"
import { SectionHeader } from "@/components/ui/section-header"
import { calculateScenario, type ScenarioAssumptions, type ScenarioBaselineInput } from "@/lib/simulator-calc"
import { AssumptionControls } from "./AssumptionControls"
import { ProjectionResults } from "./ProjectionResults"

const baseline = {
  grossSales: 240_000,
  returns: 0,
  unitsSold: 200,
  operatingExpenses: 55_000,
  currencyCode: "INR",
  products: [{
    productId: "illustrative-product",
    productName: "Sample product",
    baselineUnitsSold: 200,
    currentProductUnitCost: 700,
    currentStock: 250,
  }],
} satisfies ScenarioBaselineInput

const baselineAssumptions: ScenarioAssumptions = {
  priceDelta: 0,
  volumeDelta: 0,
  unitCostDelta: 0,
  expenseDelta: 0,
}

export default function SampleScenarioView() {
  const [assumptions, setAssumptions] = useState(baselineAssumptions)
  const calculation = calculateScenario(baseline, assumptions)

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Illustrative data"
        title="Sample scenario"
        description="Try price, volume, cost, and expense changes against a fictional store. This does not use your workspace data. Nothing is saved."
        actions={
          <Link href="/simulator" prefetch={false} className="rounded text-sm font-semibold text-text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
            Back to your scenarios
          </Link>
        }
      />
      <AssumptionControls assumptions={assumptions} onChange={setAssumptions} onReset={() => setAssumptions(baselineAssumptions)} />
      <ProjectionResults calculation={calculation} snapshot={baseline} currencyCode={baseline.currencyCode} />
    </div>
  )
}
