import { redirect } from "next/navigation"
import { getWorkspaceData } from "@/lib/workspace-data"
import { rowsForDomain } from "@/lib/dataset-utils"
import {
  computeInventoryMetrics,
  computeMovementMetrics,
  computeReplenishmentIntelligence,
  computeSupplierMetrics,
  computePeriodComparison,
} from "@/lib/business-metrics"
import { detectWorkspaceSourceComposition } from "@/lib/provenance"
import InventoryView from "@/components/investigate/InventoryView"

export default async function InventoryPage() {
  let result
  try {
    result = await getWorkspaceData()
  } catch (e: unknown) {
    if (e instanceof Error && e.message === "AUTH_REQUIRED") redirect("/login")
    if (e instanceof Error && e.message === "BUSINESS_REQUIRED") redirect("/onboarding")
    throw e
  }

  const inventoryClassified = result.rows.filter((r) => r.datasetKind === "inventory")
  const inventoryRows = rowsForDomain(result.rows, "inventory")
  const salesRows = rowsForDomain(result.rows, "sales")
  const supplierRows = rowsForDomain(result.rows, "suppliers")

  const inventoryMetrics = computeInventoryMetrics(inventoryRows)
  const movementMetrics = computeMovementMetrics(inventoryRows)
  const supplierMetrics = computeSupplierMetrics(supplierRows)
  const replenishment = computeReplenishmentIntelligence(inventoryMetrics.items, salesRows, supplierMetrics)
  const comparison = computePeriodComparison(salesRows)
  const sourceComposition = detectWorkspaceSourceComposition(result.datasets, inventoryClassified)

  const data = {
    businessName: result.context.businessName,
    currencyCode: result.context.currencyCode,
    latestDate: comparison.latestDate,
    datasets: result.datasets.map((d) => d.name),
    metrics: inventoryMetrics,
    movements: movementMetrics,
    replenishment,
    sourceComposition,
  }

  return <InventoryView {...data} />
}
