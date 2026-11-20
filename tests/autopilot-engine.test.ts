import { describe, it, expect } from "vitest"
import {
  generateAutopilotActions,
  computeAutopilotOverview,
  filterAutopilotActions,
  executeSimulatedAction,
} from "@/lib/autopilot-engine"
import type { WorkspaceData } from "@/lib/workspace-data"
import type { RecommendationRecord } from "@/lib/recommendations-types"
import { getIndustryConfig } from "@/lib/industries"

const mockWorkspaceData: WorkspaceData = {
  datasets: [
    { id: "ds-inventory", name: "POS Inventory", fileName: "inv", rowCount: 2, status: "ready", createdAt: "2026-10-01" },
    { id: "ds-sales", name: "POS Sales", fileName: "sales", rowCount: 2, status: "ready", createdAt: "2026-10-01" },
  ],
  rows: [
    {
      datasetId: "ds-inventory",
      datasetKind: "inventory",
      row: { id: "prod-1", name: "Espresso Beans", stock_quantity: 4, reorder_level: 10, cost_price: 15, selling_price: 30 },
    },
    {
      datasetId: "ds-inventory",
      datasetKind: "inventory",
      row: { id: "prod-2", name: "Oat Milk", stock_quantity: 2, reorder_level: 8, cost_price: 3, selling_price: 6 },
    },
  ],
  context: {
    userId: "user-1",
    userEmail: "owner@coffee.com",
    businessId: "biz-test-1",
    businessName: "Acme Coffee",
    currencyCode: "USD",
    role: "owner",
    industry: "retail",
    businessType: null,
    industryConfig: getIndustryConfig("retail"),
  },
}

const mockRecommendations: RecommendationRecord[] = [
  {
    id: "rec-stockout-1",
    businessId: "biz-test-1",
    ruleId: "RULE_INVENTORY_STOCKOUT_RISK_V1",
    ruleVersion: "1.0.0",
    dedupeKey: "stockout:prod-1",
    title: "Reorder Espresso Beans to prevent stockout",
    shortDescription: "Stock level is below threshold with 4 units remaining.",
    category: "inventory",
    recommendedAction: "Submit replenishment PO for 25 units.",
    reasoning: "Current inventory covers fewer than 2 days of typical demand.",
    priority: "critical",
    priorityScore: 92,
    confidence: 95,
    potentialImpact: "Prevent $750 stockout revenue loss",
    impactValue: 750,
    estimatedEffort: "low",
    affectedEntities: [{ id: "prod-1", name: "Espresso Beans", type: "product" }],
    evidence: [
      {
        id: "ev-1",
        source: "inventory",
        type: "operational_record",
        label: "Current Stock",
        value: 4,
        availability: "available",
        detail: "Recorded in inventory ledger",
      },
    ],
    status: "pending",
    createdAt: "2026-10-25T10:00:00Z",
    updatedAt: "2026-10-25T10:00:00Z",
    lastEvaluatedAt: "2026-10-25T10:00:00Z",
  },
  {
    id: "rec-supplier-1",
    businessId: "biz-test-1",
    ruleId: "RULE_SUPPLIER_RELIABILITY_RISK_V1",
    ruleVersion: "1.0.0",
    dedupeKey: "supplier:sup-1",
    title: "Negotiate delivery buffer with Coffee Importers LLC",
    shortDescription: "On-time delivery dropped to 68%.",
    category: "supplier",
    recommendedAction: "Incorporate a 5-day lead-time buffer.",
    reasoning: "Late deliveries have created recurring supply bottlenecks.",
    priority: "high",
    priorityScore: 84,
    confidence: 88,
    potentialImpact: "Protect $4,200 in monthly scheduled order deliveries",
    impactValue: 4200,
    estimatedEffort: "medium",
    affectedEntities: [{ id: "sup-1", name: "Coffee Importers LLC", type: "supplier" }],
    evidence: [],
    status: "accepted",
    createdAt: "2026-10-24T10:00:00Z",
    updatedAt: "2026-10-24T10:00:00Z",
    lastEvaluatedAt: "2026-10-24T10:00:00Z",
  },
]

describe("Autopilot Action Engine (Phase 3G)", () => {
  describe("generateAutopilotActions", () => {
    it("translates active recommendations into structured governed actions", () => {
      const actions = generateAutopilotActions(mockWorkspaceData, mockRecommendations)

      expect(actions).toHaveLength(2)
      // Sorted by priority score descending
      expect(actions[0].id).toBe("act-rec-stockout-1")
      expect(actions[0].domain).toBe("inventory")
      expect(actions[0].actionType).toBe("inventory_reorder")
      expect(actions[0].status).toBe("pending_approval")
      expect(actions[0].approvalStatus).toBe("pending")
      expect(actions[0].recommendationId).toBe("rec-stockout-1")
      expect(actions[0].ruleId).toBe("RULE_INVENTORY_STOCKOUT_RISK_V1")

      // Financial baselines/targets require explicit operator assumptions.
      expect(actions[0].simulationParameters).toBeNull()
      expect(actions[0].approvedBy).toBeNull()

      // Accepting a recommendation is not Autopilot approval.
      expect(actions[1].id).toBe("act-rec-supplier-1")
      expect(actions[1].domain).toBe("supplier")
      expect(actions[1].status).toBe("pending_approval")
      expect(actions[1].approvalStatus).toBe("pending")
    })

    it("links matching Decision Simulator scenarios when available", () => {
      const scenarios = [
        {
          id: "sc-101",
          name: "Coffee Importers supplier resilience",
          baselinePeriod: "trailing_30d",
          assumptions: {},
        },
      ]

      const actions = generateAutopilotActions(mockWorkspaceData, mockRecommendations, scenarios)
      const supplierAction = actions.find((a) => a.id === "act-rec-supplier-1")
      expect(supplierAction?.scenarioId).toBe("sc-101")
    })
  })

  describe("computeAutopilotOverview", () => {
    it("computes accurate governance status counts", () => {
      const actions = generateAutopilotActions(mockWorkspaceData, mockRecommendations)
      const overview = computeAutopilotOverview(actions)

      expect(overview.totalActions).toBe(2)
      expect(overview.pendingApprovalCount).toBe(2)
      expect(overview.approvedCount).toBe(0)
      expect(overview.simulatedCount).toBe(0)
      expect(overview.rejectedCount).toBe(0)
    })
  })

  describe("filterAutopilotActions", () => {
    it("filters actions by status, domain, and search query", () => {
      const actions = generateAutopilotActions(mockWorkspaceData, mockRecommendations)

      const pendingOnly = filterAutopilotActions(actions, { status: "pending_approval" })
      expect(pendingOnly).toHaveLength(2)
      expect(pendingOnly[0].id).toBe("act-rec-stockout-1")

      const supplierOnly = filterAutopilotActions(actions, { domain: "supplier" })
      expect(supplierOnly).toHaveLength(1)
      expect(supplierOnly[0].domain).toBe("supplier")

      const searchResult = filterAutopilotActions(actions, { searchQuery: "Espresso" })
      expect(searchResult).toHaveLength(1)
      expect(searchResult[0].title).toContain("Espresso")
    })
  })

  describe("executeSimulatedAction", () => {
    it("strictly rejects simulated execution on unapproved actions", () => {
      const actions = generateAutopilotActions(mockWorkspaceData, mockRecommendations)
      const pendingAction = actions[0] // status === 'pending_approval'

      expect(() => executeSimulatedAction(pendingAction)).toThrow(
        /Action must be in "approved" state/
      )
    })

    it("safely executes simulation on approved actions and outputs non-mutation disclaimer", () => {
      const actions = generateAutopilotActions(mockWorkspaceData, mockRecommendations)
      const approvedAction = { ...actions[1], status: "approved" as const, approvalStatus: "approved" as const }

      const { updatedAction, events } = executeSimulatedAction(approvedAction, {
        type: "supplier_terms_adjustment", supplierName: "Coffee Importers LLC", currentOnTimeRate: 68,
        targetOnTimeRate: 90, reorderBufferDays: 5, totalDeliveries: 20, avgOrderValue: 200,
      })

      expect(updatedAction.status).toBe("simulated")
      expect(updatedAction.executionStatus).toBe("simulated")
      expect(updatedAction.simulationResult).toBeDefined()
      expect(updatedAction.simulationResult?.isSimulated).toBe(true)
      expect(updatedAction.simulationResult?.disclaimer).toBe(
        "Simulated Projection — No Actual Business Data Modified"
      )

      expect(events).toHaveLength(2)
      expect(events[0].eventType).toBe("simulation_started")
      expect(events[1].eventType).toBe("simulation_completed")

      // Safe execution verification: verify original approvedAction object was not mutated
      expect(approvedAction.status).toBe("approved")
      expect(approvedAction.simulationResult).toBeNull()

      // Verify workspace data remains untouched
      expect(mockWorkspaceData.rows[0].row.stock_quantity).toBe(4)
      expect(mockWorkspaceData.rows[1].row.stock_quantity).toBe(2)
    })

    it("strictly isolates simulations across all domains with zero mutations to source operational records", () => {
      // Snapshot full workspace data before any operations
      const snapshotBefore = JSON.parse(JSON.stringify(mockWorkspaceData))

      const actions = generateAutopilotActions(mockWorkspaceData, mockRecommendations)

      // Test simulation of inventory reorder
      const invAction = { ...actions[0], status: "approved" as const }
      const invSim = executeSimulatedAction(invAction, {
        type: "inventory_reorder",
        reorderQuantity: 100,
        unitCost: 15,
        retailPrice: 30,
        currentStock: 4,
        avgDailySales: 2,
      })
      expect(invSim.updatedAction.status).toBe("simulated")
      expect(invSim.updatedAction.simulationResult?.disclaimer).toBe(
        "Simulated Projection — No Actual Business Data Modified"
      )

      // Test simulation of supplier terms
      const supAction = { ...actions[1], status: "approved" as const }
      const supSim = executeSimulatedAction(supAction, {
        type: "supplier_terms_adjustment",
        supplierName: "Coffee Importers LLC",
        currentOnTimeRate: 68,
        targetOnTimeRate: 90,
        reorderBufferDays: 5,
        totalDeliveries: 20,
        avgOrderValue: 200,
      })
      expect(supSim.updatedAction.status).toBe("simulated")

      // Verify workspace data after simulations is identical to snapshotBefore
      expect(mockWorkspaceData).toEqual(snapshotBefore)
    })
  })
})

describe("Phase 2.5 proposal and simulation integrity", () => {
  it("never generates proposals for terminal recommendations or invents approval", () => {
    const recs = ["completed", "dismissed", "expired", "accepted", "in_progress"].map((status) => ({
      ...mockRecommendations[0], status: status as RecommendationRecord["status"],
    }))
    const result = generateAutopilotActions(mockWorkspaceData, recs)
    expect(result).toHaveLength(2)
    expect(result.every((action) => action.status === "pending_approval" && action.approvedBy === null && action.simulatedAt === null)).toBe(true)
  })

  it("preserves nullable confidence and historical object evidence", () => {
    const rec = { ...mockRecommendations[0], confidence: null, legacyEvidence: { original: { value: 12 } } }
    expect(generateAutopilotActions(mockWorkspaceData, [rec])[0]).toMatchObject({ confidence: null, legacyEvidence: rec.legacyEvidence })
  })

  it("rejects cross-workspace source records", () => {
    expect(() => generateAutopilotActions(mockWorkspaceData, [{ ...mockRecommendations[0], businessId: "foreign" }])).toThrow("active workspace")
  })

  it("requires missing baselines and rejects invalid or mismatched simulation inputs", () => {
    const action = { ...generateAutopilotActions(mockWorkspaceData, mockRecommendations)[0], status: "approved" as const }
    expect(() => executeSimulatedAction(action)).toThrow("Missing simulation")
    expect(() => executeSimulatedAction(action, { type: "inventory_reorder", reorderQuantity: 20, unitCost: 5, retailPrice: 10 })).toThrow("current stock")
    const valid = { type: "inventory_reorder" as const, reorderQuantity: 20, unitCost: 5, retailPrice: 10, currentStock: 3, avgDailySales: 2 }
    for (const unitCost of [-1, NaN, Infinity]) expect(() => executeSimulatedAction(action, { ...valid, unitCost })).toThrow("unit cost")
    expect(() => executeSimulatedAction(action, { type: "general_investigation", parameters: {} })).toThrow("approved action type")
    const result = executeSimulatedAction(action, { ...valid, currentStock: 0, avgDailySales: 0, unitCost: 0 })
    expect(result.updatedAction.simulationResult?.projectedMetrics[0].baselineValue).toBe(0)
    expect(result.updatedAction.simulationResult?.financialImpact.estimatedCapitalOutlay).toBe(0)
  })
})
