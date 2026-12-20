"use client"

import React, { useState, useTransition } from "react"
import Link from "next/link"
import type { DecisionScenarioWithCalculations } from "@/app/simulator/types"
import {
  createScenario,
  updateScenario,
  deleteScenario,
  duplicateScenario,
} from "@/app/simulator/actions"
import {
  calculateScenario,
  type ScenarioAssumptions,
  type ScenarioResult,
} from "@/lib/simulator-calc"
import { SectionHeader } from "@/components/ui/section-header"
import { ProvenancePill } from "@/components/ui/badge"
import { EvidenceDrawer, type EvidenceItem } from "@/components/ui/evidence-drawer"
import { EmptyState } from "@/components/ui/empty-state"
import { ScenarioWorkspaceList } from "./ScenarioWorkspaceList"
import { AssumptionControls } from "./AssumptionControls"
import { ProjectionResults } from "./ProjectionResults"
import { SlidersHorizontal, AlertCircle, Info, Bot } from "lucide-react"

export interface SimulatorViewProps {
  initialScenarios: DecisionScenarioWithCalculations[]
  initialError?: string | null
  defaultEvidenceOpen?: boolean
}

export default function SimulatorView({
  initialScenarios,
  initialError,
  defaultEvidenceOpen = false,
}: SimulatorViewProps) {
  const [scenarios, setScenarios] = useState<DecisionScenarioWithCalculations[]>(initialScenarios)
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | null>(
    initialScenarios.length > 0 ? initialScenarios[0].id : null
  )

  const [errorMessage, setErrorMessage] = useState<string | null>(initialError ?? null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  // Track draft assumptions for the currently selected scenario
  const currentScenario = scenarios.find((s) => s.id === selectedScenarioId) ?? null

  const [draftAssumptions, setDraftAssumptions] = useState<ScenarioAssumptions>(
    currentScenario ? currentScenario.assumptions : { priceDelta: 0, volumeDelta: 0, unitCostDelta: 0, expenseDelta: 0 }
  )

  // Track if current draft assumptions differ from saved assumptions
  const isDirty = currentScenario
    ? draftAssumptions.priceDelta !== currentScenario.assumptions.priceDelta ||
      draftAssumptions.volumeDelta !== currentScenario.assumptions.volumeDelta ||
      draftAssumptions.unitCostDelta !== currentScenario.assumptions.unitCostDelta ||
      draftAssumptions.expenseDelta !== currentScenario.assumptions.expenseDelta
    : false

  // Switch scenarios with dirty-state confirmation
  const handleSelectScenario = (scenarioId: string) => {
    if (scenarioId === selectedScenarioId) return

    if (isDirty) {
      const confirmDiscard = window.confirm(
        "You have unsaved assumption changes on the current scenario. Discard changes and switch?"
      )
      if (!confirmDiscard) return
    }

    const target = scenarios.find((s) => s.id === scenarioId)
    if (target) {
      setSelectedScenarioId(target.id)
      setDraftAssumptions(target.assumptions)
      setErrorMessage(null)
      setSuccessMessage(null)
    }
  }

  // Pure dynamic recalculation from frozen baseline and current draft assumptions
  const liveCalculation: ScenarioResult | null = currentScenario
    ? calculateScenario(currentScenario.baseline_snapshot.baseline, draftAssumptions)
    : null

  // ── Server Action Handlers ──────────────────────────────────────────────────

  const handleCreateScenario = async (name: string, description?: string): Promise<boolean> => {
    setErrorMessage(null)
    setSuccessMessage(null)

    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await createScenario({ name, description })
        if (res.success) {
          setScenarios((prev) => [res.data, ...prev])
          setSelectedScenarioId(res.data.id)
          setDraftAssumptions(res.data.assumptions)
          setSuccessMessage(`Scenario "${res.data.name}" created with fresh 30-day baseline.`)
          resolve(true)
        } else {
          setErrorMessage(res.error)
          resolve(false)
        }
      })
    })
  }

  const handleSaveAssumptions = async () => {
    if (!currentScenario) return
    setErrorMessage(null)
    setSuccessMessage(null)

    startTransition(async () => {
      const res = await updateScenario({
        id: currentScenario.id,
        assumptions: draftAssumptions,
      })
      if (res.success) {
        setScenarios((prev) =>
          prev.map((s) => (s.id === res.data.id ? res.data : s))
        )
        setSuccessMessage("Scenario assumptions saved successfully.")
      } else {
        setErrorMessage(res.error)
      }
    })
  }

  const handleResetAssumptions = () => {
    const zeroAssumptions: ScenarioAssumptions = {
      priceDelta: 0,
      volumeDelta: 0,
      unitCostDelta: 0,
      expenseDelta: 0,
    }
    setDraftAssumptions(zeroAssumptions)
  }

  const handleRenameScenario = async (scenarioId: string, newName: string): Promise<boolean> => {
    setErrorMessage(null)
    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await updateScenario({ id: scenarioId, name: newName })
        if (res.success) {
          setScenarios((prev) =>
            prev.map((s) => (s.id === res.data.id ? res.data : s))
          )
          resolve(true)
        } else {
          setErrorMessage(res.error)
          resolve(false)
        }
      })
    })
  }

  const handleDuplicateScenario = async (scenarioId: string): Promise<boolean> => {
    setErrorMessage(null)
    setSuccessMessage(null)

    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await duplicateScenario({ sourceScenarioId: scenarioId })
        if (res.success) {
          setScenarios((prev) => [res.data, ...prev])
          setSelectedScenarioId(res.data.id)
          setDraftAssumptions(res.data.assumptions)
          setSuccessMessage(`Duplicated scenario created: "${res.data.name}".`)
          resolve(true)
        } else {
          setErrorMessage(res.error)
          resolve(false)
        }
      })
    })
  }

  const handleDeleteScenario = async (scenarioId: string): Promise<boolean> => {
    setErrorMessage(null)
    setSuccessMessage(null)

    return new Promise((resolve) => {
      startTransition(async () => {
        const res = await deleteScenario(scenarioId)
        if (res.success) {
          const remaining = scenarios.filter((s) => s.id !== scenarioId)
          setScenarios(remaining)
          if (selectedScenarioId === scenarioId) {
            const nextSelected = remaining.length > 0 ? remaining[0] : null
            setSelectedScenarioId(nextSelected ? nextSelected.id : null)
            if (nextSelected) {
              setDraftAssumptions(nextSelected.assumptions)
            }
          }
          setSuccessMessage("Scenario deleted.")
          resolve(true)
        } else {
          setErrorMessage(res.error)
          resolve(false)
        }
      })
    })
  }

  // ── Evidence Drawer Items ───────────────────────────────────────────────────

  const evidenceItems: EvidenceItem[] = currentScenario
    ? [
        {
          metric: "Baseline Gross Sales",
          value:
            currentScenario.baseline_snapshot.baseline.grossSales !== null &&
            currentScenario.baseline_snapshot.baseline.grossSales !== undefined
              ? `${currentScenario.baseline_snapshot.currencyCode} ${currentScenario.baseline_snapshot.baseline.grossSales.toLocaleString()}`
              : "Unavailable",
          period: `${currentScenario.baseline_snapshot.windowStart} to ${currentScenario.baseline_snapshot.windowEnd}`,
          source: "orders (total_amount > 0)",
          explanation: "Original sale records confirmed in trailing 30 days.",
        },
        {
          metric: "Baseline Returns",
          value:
            currentScenario.baseline_snapshot.baseline.returns !== null &&
            currentScenario.baseline_snapshot.baseline.returns !== undefined
              ? `${currentScenario.baseline_snapshot.currencyCode} ${currentScenario.baseline_snapshot.baseline.returns.toLocaleString()}`
              : "Unavailable",
          period: `${currentScenario.baseline_snapshot.windowStart} to ${currentScenario.baseline_snapshot.windowEnd}`,
          source: "orders (total_amount < 0)",
          explanation: "Refund mirror orders created by return workflows.",
        },
        {
          metric: "Baseline Units Sold",
          value:
            currentScenario.baseline_snapshot.baseline.unitsSold !== null &&
            currentScenario.baseline_snapshot.baseline.unitsSold !== undefined
              ? `${currentScenario.baseline_snapshot.baseline.unitsSold.toLocaleString()} units`
              : "Unavailable",
          period: "Trailing 30 Days",
          source: "order_items (positive quantity)",
          explanation: "Aggregate unit volume sold across line items.",
        },
        {
          metric: "Estimated COGS Coverage",
          value: currentScenario.baseline_snapshot.sourceAvailability.products === "available"
            ? "100% Product Cost Coverage"
            : currentScenario.baseline_snapshot.sourceAvailability.products === "partial"
            ? "Partial Unit Cost Coverage"
            : "No Cost Records Connected",
          period: "Trailing 30 Days",
          source: "products (unit_cost)",
          explanation:
            "Estimated from current catalog unit costs multiplied by product units sold in window.",
        },
        {
          metric: "Operating Expenses",
          value:
            currentScenario.baseline_snapshot.baseline.operatingExpenses !== null &&
            currentScenario.baseline_snapshot.baseline.operatingExpenses !== undefined
              ? `${currentScenario.baseline_snapshot.currencyCode} ${currentScenario.baseline_snapshot.baseline.operatingExpenses.toLocaleString()}`
              : "Unavailable",
          period: "Trailing 30 Days",
          source: "expenses (category-level records)",
          explanation: "Recorded operational overhead and operating expenditures.",
        },
        {
          metric: "Calculation Model Version",
          value: `v${currentScenario.model_version}`,
          period: "Deterministic Pure Engine",
          source: "src/lib/simulator-calc.ts",
          explanation: "Frozen mathematical formulas; zero heuristic or AI distortion.",
        },
      ]
    : []

  return (
    <div className="space-y-6">
      {/* ── Page Header ──────────────────────────────────────────────────── */}
      <SectionHeader
        eyebrow="Decide & Assist"
        title="Decision Simulator"
        description="Model the deterministic financial and operational impact of pricing, volume, supplier cost, and expense adjustments against frozen business baselines."
        badge={
          <div className="flex items-center gap-2">
            <ProvenancePill variant="accent">
              Trailing 30-Day Frozen Baseline
            </ProvenancePill>
            <Link
              href="/autopilot"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-status-info-border dark:border-status-info-border bg-status-info-bg dark:bg-status-info-bg/40 text-[11px] font-semibold text-status-info-text dark:text-status-info-text hover:bg-status-info-bg dark:hover:bg-status-info-bg/40 transition"
            >
              <Bot className="w-3 h-3" />
              <span>Autopilot</span>
            </Link>
          </div>
        }
      />

      {/* ── Global Alerts ────────────────────────────────────────────────── */}
      {errorMessage && (
        <div
          role="alert"
          aria-live="assertive"
          aria-atomic="true"
          className="flex items-center gap-2.5 rounded-xl border border-status-danger-border bg-status-danger-bg p-4 text-xs font-medium text-status-danger-text shadow-xs"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-status-danger-text" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="flex items-center gap-2.5 rounded-xl border border-status-success-border bg-status-success-bg p-4 text-xs font-medium text-status-success-text shadow-xs"
        >
          <Info className="h-4 w-4 shrink-0 text-status-success-text" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* ── Main Workspace ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Left Column: Scenario Workspace List */}
        <div className="lg:col-span-1">
          <ScenarioWorkspaceList
            scenarios={scenarios}
            selectedScenarioId={selectedScenarioId}
            onSelect={handleSelectScenario}
            onCreate={handleCreateScenario}
            onRename={handleRenameScenario}
            onDuplicate={handleDuplicateScenario}
            onDelete={handleDeleteScenario}
            isBusy={isPending}
          />
        </div>

        {/* Right Column: Scenario Content / Controls / Projections */}
        <div className="lg:col-span-3 space-y-8">
          {!currentScenario ? (
            <>
              <EmptyState
                icon={<SlidersHorizontal className="h-7 w-7 text-text-secondary" />}
                title="No Scenario Selected"
                description="Create a scenario to capture a server-verified 30-day operational baseline and simulate pricing, cost, and volume outcomes."
                ctaLabel="Create First Scenario"
                onAction={() => handleCreateScenario("Base Model")}
              />
              <div className="text-center">
                <Link href="/simulator?sample=1" prefetch={false} className="rounded text-sm font-semibold text-text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
                  Try a sample scenario without saving
                </Link>
              </div>
            </>
          ) : (
            <>
              {/* Active Scenario Header Banner */}
              <div className="rounded-xl border border-border-default bg-surface p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-semibold text-text-primary">{currentScenario.name}</h2>
                    {isDirty && (
                      <span className="inline-flex items-center text-[10px] font-semibold text-status-warning-text bg-status-warning-bg px-2 py-0.5 rounded-full border border-status-warning-border">
                        Unsaved Changes
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-secondary mt-0.5">
                    {currentScenario.description || "Deterministic scenario workspace"} • Model v{currentScenario.model_version}
                  </p>
                </div>
                <div className="text-xs text-text-secondary">
                  Frozen Window:{" "}
                  <strong className="text-text-primary font-medium">
                    {currentScenario.baseline_snapshot.windowStart} to {currentScenario.baseline_snapshot.windowEnd}
                  </strong>
                </div>
              </div>

              {/* Frozen Trailing-30d Baseline Context Strip */}
              <div className="rounded-xl border border-border-default bg-surface p-4 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 mb-3 border-b border-border-default gap-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-text-primary">
                      Frozen Trailing-30d Baseline Context
                    </h3>
                    <p className="text-[11px] text-text-secondary">
                      Snapshot captured for window {currentScenario.baseline_snapshot.windowStart} to {currentScenario.baseline_snapshot.windowEnd}.
                    </p>
                  </div>
                  <span className="text-[11px] font-mono font-medium text-text-secondary">
                    {currentScenario.baseline_snapshot.currencyCode}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                  <div>
                    <span className="text-text-secondary block text-[10px] uppercase">Gross Sales</span>
                    <span className="font-semibold text-text-primary font-mono">
                      {currentScenario.baseline_snapshot.baseline.grossSales !== null &&
                      currentScenario.baseline_snapshot.baseline.grossSales !== undefined
                        ? `${currentScenario.baseline_snapshot.currencyCode} ${currentScenario.baseline_snapshot.baseline.grossSales.toLocaleString("en-US")}`
                        : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block text-[10px] uppercase">Returns</span>
                    <span className="font-semibold text-text-primary font-mono">
                      {currentScenario.baseline_snapshot.baseline.returns !== null &&
                      currentScenario.baseline_snapshot.baseline.returns !== undefined
                        ? `${currentScenario.baseline_snapshot.currencyCode} ${currentScenario.baseline_snapshot.baseline.returns.toLocaleString("en-US")}`
                        : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block text-[10px] uppercase">Net Sales</span>
                    <span className="font-semibold text-text-primary font-mono">
                      {currentScenario.baseline_snapshot.baseline.grossSales !== null &&
                      currentScenario.baseline_snapshot.baseline.grossSales !== undefined &&
                      currentScenario.baseline_snapshot.baseline.returns !== null &&
                      currentScenario.baseline_snapshot.baseline.returns !== undefined
                        ? `${currentScenario.baseline_snapshot.currencyCode} ${(currentScenario.baseline_snapshot.baseline.grossSales - currentScenario.baseline_snapshot.baseline.returns).toLocaleString("en-US")}`
                        : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block text-[10px] uppercase">Units Sold</span>
                    <span className="font-semibold text-text-primary font-mono">
                      {currentScenario.baseline_snapshot.baseline.unitsSold !== null &&
                      currentScenario.baseline_snapshot.baseline.unitsSold !== undefined
                        ? currentScenario.baseline_snapshot.baseline.unitsSold.toLocaleString("en-US")
                        : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block text-[10px] uppercase">Est. COGS</span>
                    <span className="font-semibold text-text-primary font-mono">
                      {liveCalculation?.baseline.estimatedCOGS.status === "available"
                        ? `${currentScenario.baseline_snapshot.currencyCode} ${liveCalculation.baseline.estimatedCOGS.value.toLocaleString("en-US")}`
                        : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block text-[10px] uppercase">OpEx</span>
                    <span className="font-semibold text-text-primary font-mono">
                      {currentScenario.baseline_snapshot.baseline.operatingExpenses !== null &&
                      currentScenario.baseline_snapshot.baseline.operatingExpenses !== undefined
                        ? `${currentScenario.baseline_snapshot.currencyCode} ${currentScenario.baseline_snapshot.baseline.operatingExpenses.toLocaleString("en-US")}`
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Assumption Controls */}
              <AssumptionControls
                assumptions={draftAssumptions}
                onChange={setDraftAssumptions}
                onSave={handleSaveAssumptions}
                onReset={handleResetAssumptions}
                isDirty={isDirty}
                isSaving={isPending}
              />

              {/* Projection Results */}
              {liveCalculation && (
                <ProjectionResults
                  calculation={liveCalculation}
                  snapshot={currentScenario.baseline_snapshot}
                  currencyCode={currentScenario.baseline_snapshot.currencyCode}
                />
              )}

              {/* Provenance & Audit Drawer */}
              <EvidenceDrawer
                items={evidenceItems}
                title="Verified Baseline Provenance & Model Audit"
                badgeText="Server Snapshot"
                defaultOpen={defaultEvidenceOpen}
              />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
