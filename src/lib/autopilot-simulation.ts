import type { AutopilotActionType, AutopilotSimulationParams } from "./autopilot-types"

export interface SimulationField { key: string; label: string; min?: number; max?: number; integer?: boolean }
/** Required assumptions are shared by the form and the server-side calculation boundary. */
export const SIMULATION_FIELDS: Record<AutopilotActionType, SimulationField[]> = {
  inventory_reorder: [
    { key: "currentStock", label: "Current stock (units)", min: 0, integer: true },
    { key: "avgDailySales", label: "Average daily unit sales", min: 0 },
    { key: "reorderQuantity", label: "Reorder quantity (units)", min: 1, integer: true },
    { key: "unitCost", label: "Unit cost", min: 0 },
    { key: "retailPrice", label: "Retail price", min: 0 },
  ],
  supplier_terms_adjustment: [
    { key: "currentOnTimeRate", label: "Current on-time rate (%)", min: 0, max: 100 },
    { key: "targetOnTimeRate", label: "Target on-time rate (%)", min: 0, max: 100 },
    { key: "reorderBufferDays", label: "Additional reorder buffer (days)", min: 0, integer: true },
    { key: "totalDeliveries", label: "Historical deliveries in period", min: 0, integer: true },
    { key: "avgOrderValue", label: "Average order value in period", min: 0 },
  ],
  expense_budget_cap: [
    { key: "currentMonthlyRunRate", label: "Current monthly run rate", min: 0 },
    { key: "monthlyCap", label: "Monthly cap", min: 0 },
  ],
  pricing_adjustment: [
    { key: "currentPrice", label: "Current unit price", min: 0.01 },
    { key: "proposedPrice", label: "Proposed unit price", min: 0.01 },
    { key: "estimatedElasticity", label: "Estimated price elasticity", max: 0 },
    { key: "baselineMonthlyUnits", label: "Baseline monthly unit sales", min: 0, integer: true },
  ],
  customer_outreach: [],
  general_investigation: [],
}

export function validateSimulationParameters(params: AutopilotSimulationParams, actionType: AutopilotActionType): void {
  if (!params || params.type !== actionType || !Object.hasOwn(SIMULATION_FIELDS, actionType)) {
    throw new Error("Simulation parameters must match the approved action type.")
  }
  const values = params as unknown as Record<string, unknown>
  for (const field of SIMULATION_FIELDS[actionType]) {
    const value = values[field.key]
    if (typeof value !== "number" || !Number.isFinite(value) ||
        (field.min !== undefined && value < field.min) || (field.max !== undefined && value > field.max) ||
        (field.integer && !Number.isSafeInteger(value))) {
      throw new Error(`Enter a valid explicit assumption for ${field.label.toLowerCase()}.`)
    }
  }
  if (params.type === "supplier_terms_adjustment" && params.targetOnTimeRate < params.currentOnTimeRate) {
    throw new Error("Target on-time rate must be at least the current rate.")
  }
  if (params.type === "expense_budget_cap" && params.monthlyCap > params.currentMonthlyRunRate) {
    throw new Error("Monthly cap must not exceed the current run rate.")
  }
}
