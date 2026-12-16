/**
 * Comprehensive tests for Project Intelligence (/projects):
 * - Operational project integration with actual Supabase schema
 * - Uploaded project datasets from Data Hub & alternate column mappings
 * - Mixed provenance handling (operational + uploaded)
 * - Workspace isolation (records from other businesses excluded)
 * - Empty state with clear call-to-action when no project data exists
 * - Missing budget handling (null/unavailable, not fabricated $0)
 * - Genuine zero budget handling (budget = 0 preserved, not treated as missing)
 * - Budget-vs-actual calculation with variance and remaining budget
 * - Project-attributed expenses linking (only expenses with project_id === project.id included; general expenses excluded)
 * - Missing deadline handling (no false "overdue" alerts when deadline is null)
 * - Overdue detection (strictly deadline < today && status !== 'completed')
 * - Insufficient Evidence classification when project has no dates, budget, or costs
 * - Database query failures surfaced instead of incomplete project metrics
 */

import { describe, it, expect, vi } from "vitest"
import {
  computeProjectIntelligence,
  computeProjectMetrics,
} from "../src/lib/business-metrics"
import { detectWorkspaceSourceComposition } from "../src/lib/provenance"

describe("Project Intelligence Architecture", () => {
  // -------------------------------------------------------------------------
  // 1. Operational project integration with actual Supabase schema
  // -------------------------------------------------------------------------
  it("integrates operational projects with actual Supabase schema fields", () => {
    // Keep this integration fixture in the future regardless of when CI runs.
    const futureDeadline = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const operationalRows = [
      {
        id: "proj-101",
        project_id: "proj-101",
        name: "POS Terminal Modernization",
        code: "PRJ-POS-01",
        status: "in_progress",
        start_date: "2026-01-15",
        deadline: futureDeadline,
        expected_end_date: futureDeadline,
        budget: 50000,
        estimated_cost: 50000,
        contract_value: 65000,
        actual_cost: 32000,
        spend: 32000,
        owner: "Marcus Vance",
        source: "operational-ledger",
      },
    ]

    const metrics = computeProjectIntelligence(operationalRows)
    expect(metrics.totalProjects).toBe(1)
    expect(metrics.activeCount).toBe(1)
    expect(metrics.completedCount).toBe(0)
    expect(metrics.overdueCount).toBe(0)
    expect(metrics.overBudgetCount).toBe(0)
    expect(metrics.totalBudget).toBe(50000)
    expect(metrics.totalActualSpend).toBe(32000)

    const p = metrics.projects[0]
    expect(p.id).toBe("proj-101")
    expect(p.name).toBe("POS Terminal Modernization")
    expect(p.code).toBe("PRJ-POS-01")
    expect(p.status).toBe("in_progress")
    expect(p.owner).toBe("Marcus Vance")
    expect(p.budget).toBe(50000)
    expect(p.actualCost).toBe(32000)
    expect(p.remainingBudget).toBe(18000)
    expect(p.budgetUtilizationPercent).toBe(64)
    expect(p.isOverBudget).toBe(false)
    expect(p.isOverdue).toBe(false)
    expect(p.riskClassification).toBe("On Track")
  })

  // -------------------------------------------------------------------------
  // 2. Uploaded project datasets from Data Hub & alternate column mappings
  // -------------------------------------------------------------------------
  it("processes uploaded project spreadsheets with alternative column mappings", () => {
    const uploadedRows = [
      {
        work_order: "WO-9902",
        assigned_to: "Elena Gomez",
        state: "planning",
        commenced: "2026-03-01",
        target_date: "2026-12-15",
        planned_cost: 12000,
        spend: 4000,
      },
    ]

    const metrics = computeProjectIntelligence(uploadedRows)
    expect(metrics.totalProjects).toBe(1)

    const p = metrics.projects[0]
    expect(p.name).toBe("WO-9902")
    expect(p.owner).toBe("Elena Gomez")
    expect(p.status).toBe("planning")
    expect(p.startDate).toBe("2026-03-01")
    expect(p.deadline).toBe("2026-12-15")
    expect(p.budget).toBe(12000)
    expect(p.actualCost).toBe(4000)
    expect(p.remainingBudget).toBe(8000)
    expect(p.budgetUtilizationPercent).toBe(33)
  })

  // -------------------------------------------------------------------------
  // 3. Mixed provenance handling (operational + uploaded)
  // -------------------------------------------------------------------------
  it("correctly identifies mixed provenance across operational and uploaded datasets", () => {
    const datasets = [
      { id: "pos-projects", name: "Operational Projects", fileName: "operational-ledger", rowCount: 1, status: "ready", createdAt: "2026-10-01" },
      { id: "ds-uploaded-projects", name: "Q4 Initiatives.xlsx", fileName: "Q4 Initiatives.xlsx", rowCount: 1, status: "ready", createdAt: "2026-10-05" },
    ]
    const classifiedRows = [
      { datasetId: "pos-projects", rowNumber: 0, datasetKind: "projects" as const, row: { name: "Op Proj" } },
      { datasetId: "ds-uploaded-projects", rowNumber: 1, datasetKind: "projects" as const, row: { name: "Upload Proj" } },
    ]

    const comp = detectWorkspaceSourceComposition(datasets, classifiedRows)
    expect(comp.type).toBe("hybrid")
    expect(comp.label).toContain("Hybrid")
  })

  // -------------------------------------------------------------------------
  // 4. Workspace isolation
  // -------------------------------------------------------------------------
  it("enforces strict workspace isolation in pos-integration queries", async () => {
    const fromMock = vi.fn()
    const selectMock = vi.fn()
    const eqMock = vi.fn()

    const supabaseMock = {
      from: fromMock.mockReturnValue({
        select: selectMock.mockReturnValue({
          eq: eqMock.mockResolvedValue({ data: [], error: null }),
        }),
      }),
    }

    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn().mockResolvedValue(supabaseMock),
    }))

    const { appendOperationalData } = await import("@/lib/pos-integration")
    const businessId = "target-biz-777"
    await appendOperationalData(businessId, [])

    // Ensure all queries filtered explicitly by business_id
    expect(eqMock).toHaveBeenCalledWith("business_id", businessId)
  })

  // -------------------------------------------------------------------------
  // 5. Empty state handling
  // -------------------------------------------------------------------------
  it("returns zero counts and null totals when no project data exists", () => {
    const metrics = computeProjectIntelligence([])
    expect(metrics.totalProjects).toBe(0)
    expect(metrics.activeCount).toBe(0)
    expect(metrics.completedCount).toBe(0)
    expect(metrics.overdueCount).toBe(0)
    expect(metrics.overBudgetCount).toBe(0)
    expect(metrics.totalBudget).toBeNull()
    expect(metrics.totalActualSpend).toBeNull()
    expect(metrics.hasFinancialBaselines).toBe(false)
  })

  // -------------------------------------------------------------------------
  // 6. Missing budget handling (null/unavailable, not fabricated $0)
  // -------------------------------------------------------------------------
  it("preserves null for projects with no budget and does not fabricate $0", () => {
    const rows = [
      {
        id: "p-no-budget",
        name: "Website Redesign",
        status: "in_progress",
        deadline: "2026-12-01",
        // No budget field provided
        actual_cost: 5000,
      },
    ]

    const metrics = computeProjectIntelligence(rows)
    const p = metrics.projects[0]
    expect(p.budget).toBeNull()
    expect(p.actualCost).toBe(5000)
    expect(p.remainingBudget).toBeNull()
    expect(p.budgetUtilizationPercent).toBeNull()
    expect(p.isOverBudget).toBe(false)
    expect(metrics.totalBudget).toBeNull() // Missing budget baseline
    expect(metrics.totalActualSpend).toBe(5000)
  })

  // -------------------------------------------------------------------------
  // 7. Genuine zero budget handling
  // -------------------------------------------------------------------------
  it("preserves genuine zero budgets and flags over-budget when spend occurs", () => {
    const rows = [
      {
        id: "p-zero-budget",
        name: "Zero-Cost Internal Audit",
        status: "in_progress",
        budget: 0,
        actual_cost: 850,
      },
    ]

    const metrics = computeProjectIntelligence(rows)
    const p = metrics.projects[0]
    expect(p.budget).toBe(0)
    expect(p.actualCost).toBe(850)
    expect(p.remainingBudget).toBe(-850)
    expect(p.isOverBudget).toBe(true)
    expect(p.riskClassification).toBe("Verified Issue")
    expect(p.riskFactors).toContain("Over budget by 850")
  })

  // -------------------------------------------------------------------------
  // 8. Budget-vs-actual calculation with variance and remaining budget
  // -------------------------------------------------------------------------
  it("computes accurate budget variance, utilization, and over-budget flags", () => {
    const rows = [
      {
        id: "p-over",
        name: "Cloud Migration",
        budget: 40000,
        actual_cost: 45000,
        status: "in_progress",
      },
      {
        id: "p-under",
        name: "Office Renovation",
        budget: 20000,
        actual_cost: 15000,
        status: "in_progress",
      },
    ]

    const metrics = computeProjectIntelligence(rows)
    expect(metrics.overBudgetCount).toBe(1)
    expect(metrics.totalBudget).toBe(60000)
    expect(metrics.totalActualSpend).toBe(60000)

    const overProj = metrics.projects.find((p) => p.id === "p-over")!
    expect(overProj.remainingBudget).toBe(-5000)
    expect(overProj.budgetUtilizationPercent).toBe(113)
    expect(overProj.isOverBudget).toBe(true)
    expect(overProj.riskClassification).toBe("Verified Issue")

    const underProj = metrics.projects.find((p) => p.id === "p-under")!
    expect(underProj.remainingBudget).toBe(5000)
    expect(underProj.budgetUtilizationPercent).toBe(75)
    expect(underProj.isOverBudget).toBe(false)
  })

  // -------------------------------------------------------------------------
  // 9. Project-attributed expenses linking (general expenses strictly excluded)
  // -------------------------------------------------------------------------
  it("links expenses explicitly attributed via project_id and excludes general expenses", () => {
    const projectRows = [
      {
        id: "proj-alpha",
        name: "Alpha Implementation",
        budget: 10000,
        status: "in_progress",
      },
    ]

    const expenseRows = [
      // Attributed to proj-alpha
      {
        id: "exp-1",
        project_id: "proj-alpha",
        category: "Software Licenses",
        amount: 2500,
        date: "2026-05-10",
        description: "Dev environment licenses",
      },
      // Attributed to proj-alpha
      {
        id: "exp-2",
        project_id: "proj-alpha",
        category: "Consulting",
        amount: 1500,
        date: "2026-06-01",
        description: "Architecture review",
      },
      // General business expense (project_id is null) - MUST NOT BE LINKED
      {
        id: "exp-general-1",
        project_id: null,
        category: "Office Supplies",
        amount: 900,
        date: "2026-05-12",
      },
      // General business expense (project_id is undefined) - MUST NOT BE LINKED
      {
        id: "exp-general-2",
        category: "Utilities",
        amount: 1200,
        date: "2026-05-15",
      },
    ]

    const metrics = computeProjectIntelligence(projectRows, expenseRows)
    const p = metrics.projects[0]

    expect(p.expenses).toHaveLength(2)
    expect(p.expenses.map((e) => e.id)).toEqual(["exp-1", "exp-2"])
    expect(p.actualCost).toBe(4000) // 2500 + 1500 (general 900 and 1200 excluded!)
    expect(p.remainingBudget).toBe(6000) // 10000 - 4000
    expect(p.budgetUtilizationPercent).toBe(40)
    expect(p.hasExpenseTracking).toBe(true)
  })

  // -------------------------------------------------------------------------
  // 10. Missing deadline handling (no false overdue alerts)
  // -------------------------------------------------------------------------
  it("does not flag projects as overdue when deadline is missing or malformed", () => {
    const rows = [
      {
        id: "p-no-date",
        name: "Research Initiative",
        status: "in_progress",
        deadline: null,
      },
      {
        id: "p-bad-date",
        name: "Exploratory Pilot",
        status: "in_progress",
        deadline: "TBD",
      },
    ]

    const metrics = computeProjectIntelligence(rows)
    expect(metrics.overdueCount).toBe(0)
    expect(metrics.projects[0].isOverdue).toBe(false)
    expect(metrics.projects[0].daysRemaining).toBeNull()
    expect(metrics.projects[1].isOverdue).toBe(false)
    expect(metrics.projects[1].daysRemaining).toBeNull()
  })

  // -------------------------------------------------------------------------
  // 11. Overdue detection (strictly deadline < today && status !== completed)
  // -------------------------------------------------------------------------
  it("detects overdue projects deterministically and ignores completed projects", () => {
    const rows = [
      {
        id: "p-past-due",
        name: "Overdue Delivery",
        status: "in_progress",
        deadline: "2025-01-01", // in the past
      },
      {
        id: "p-completed-past",
        name: "Finished Migration",
        status: "completed",
        deadline: "2025-01-01", // in the past, but completed
      },
      {
        id: "p-future",
        name: "Upcoming Rollout",
        status: "in_progress",
        deadline: "2027-01-01", // in the future
      },
    ]

    const metrics = computeProjectIntelligence(rows)
    expect(metrics.overdueCount).toBe(1)

    const overdue = metrics.projects.find((p) => p.id === "p-past-due")!
    expect(overdue.isOverdue).toBe(true)
    expect(overdue.riskClassification).toBe("Verified Issue")

    const finished = metrics.projects.find((p) => p.id === "p-completed-past")!
    expect(finished.isOverdue).toBe(false)
    expect(finished.healthStatus).toBe("Completed")

    const future = metrics.projects.find((p) => p.id === "p-future")!
    expect(future.isOverdue).toBe(false)
  })

  // -------------------------------------------------------------------------
  // 12. Insufficient Evidence classification
  // -------------------------------------------------------------------------
  it("classifies projects with no baseline dates, budgets, or costs as Insufficient Evidence", () => {
    const rows = [
      {
        name: "Vague Idea",
        owner: "Unknown",
        // No budget, no actual_cost, no deadline, no start_date, no progress
      },
    ]

    const metrics = computeProjectIntelligence(rows)
    expect(metrics.insufficientEvidenceCount).toBe(1)

    const p = metrics.projects[0]
    expect(p.riskLevel).toBe("Insufficient Evidence")
    expect(p.riskClassification).toBe("Insufficient Evidence")
    expect(p.riskFactors).toContain(
      "Insufficient baseline data: no budget, deadline, or costs on record"
    )
    // Insufficient evidence must NOT be counted as over budget or overdue
    expect(p.isOverdue).toBe(false)
    expect(p.isOverBudget).toBe(false)
  })

  // -------------------------------------------------------------------------
  // 13. Explicit database query failures
  // -------------------------------------------------------------------------
  it("surfaces database query failures instead of reporting incomplete projects", async () => {
    vi.resetModules()
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    const failingSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            data: null,
            error: { message: "relation projects does not exist" },
          }),
        }),
      }),
    }

    vi.doMock("@/lib/supabase/server", () => ({
      createClient: vi.fn().mockResolvedValue(failingSupabase),
    }))

    const { appendOperationalData } = await import("@/lib/pos-integration")
    await expect(appendOperationalData("test-biz", [])).rejects.toThrow("relation projects does not exist")
    expect(errorSpy).not.toHaveBeenCalled()
    errorSpy.mockRestore()
  })

  // -------------------------------------------------------------------------
  // Backward compatibility test for computeProjectMetrics
  // -------------------------------------------------------------------------
  it("computeProjectMetrics maintains full backward compatibility", () => {
    const rows = [
      {
        project: "Legacy System Maintenance",
        owner: "David K.",
        status: "active",
        progress: 85,
        deadline: "2026-12-31",
      },
    ]

    const items = computeProjectMetrics(rows)
    expect(items).toHaveLength(1)
    expect(items[0].name).toBe("Legacy System Maintenance")
    expect(items[0].owner).toBe("David K.")
    expect(items[0].progress).toBe(85)
    expect(items[0].isOverdue).toBe(false)
  })

  // -------------------------------------------------------------------------
  // Methodology regressions: strict ID matching, budget separation, no inferred progress
  // -------------------------------------------------------------------------
  it("strictly attributes expenses by project_id and never by name or code", () => {
    const projectRows = [
      {
        id: "proj-uuid-1",
        name: "Solar Installation",
        code: "SOL-2026",
      },
    ]

    const expenseRows = [
      // Matches explicit project_id
      { id: "e1", project_id: "proj-uuid-1", amount: 500 },
      // Matches name only - must NOT be linked
      { id: "e2", project_id: "Solar Installation", amount: 700 },
      // Matches code only - must NOT be linked
      { id: "e3", project_id: "SOL-2026", amount: 900 },
    ]

    const metrics = computeProjectIntelligence(projectRows, expenseRows)
    const p = metrics.projects[0]
    expect(p.expenses).toHaveLength(1)
    expect(p.expenses[0].id).toBe("e1")
    expect(p.actualCost).toBe(500)
  })

  it("preserves estimated_cost as cost budget without substituting contract_value", () => {
    const projectRows = [
      {
        id: "proj-revenue-only",
        name: "Client Build",
        contract_value: 80000,
        // estimated_cost is missing
        actual_cost: 20000,
      },
    ]

    const metrics = computeProjectIntelligence(projectRows)
    const p = metrics.projects[0]
    expect(p.budget).toBeNull() // Cost budget is unknown, NOT 80000!
    expect(p.contractValue).toBe(80000)
    expect(p.actualCost).toBe(20000)
    expect(p.remainingBudget).toBeNull()
  })

  it("never infers progress percentage when progress field is absent", () => {
    const projectRows = [
      {
        id: "proj-no-prog",
        name: "Server Relocation",
        estimated_cost: 10000,
        actual_cost: 8000,
        status: "in_progress",
        // progress is missing
      },
    ]

    const metrics = computeProjectIntelligence(projectRows)
    const p = metrics.projects[0]
    expect(p.progress).toBeNull() // Not inferred as 80%!
    expect(p.budgetUtilizationPercent).toBe(80) // Separate financial metric
  })
})
