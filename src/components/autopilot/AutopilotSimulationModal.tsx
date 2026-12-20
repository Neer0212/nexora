"use client"

import React, { useState } from "react"
import { PlayCircle, X, ShieldAlert, Sparkles, Sliders } from "lucide-react"
import type {
  AutopilotActionRecord,
  AutopilotSimulationParams,
} from "@/lib/autopilot-types"

import { SIMULATION_FIELDS, validateSimulationParameters } from "@/lib/autopilot-simulation"

interface AutopilotSimulationModalProps {
  action: AutopilotActionRecord | null
  isOpen: boolean
  onClose: () => void
  onConfirm: (actionId: string, params?: AutopilotSimulationParams) => Promise<void>
  isSubmitting: boolean
  errorMessage?: string | null
  currencyCode?: string
}

export default function AutopilotSimulationModal({
  action,
  isOpen,
  onClose,
  onConfirm,
  isSubmitting,
  errorMessage,
  currencyCode = "USD",
}: AutopilotSimulationModalProps) {
  const fields = action ? SIMULATION_FIELDS[action.actionType] : []
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(
    fields.map((field) => {
      const value = (action?.simulationParameters as unknown as Record<string, unknown> | null)?.[field.key]
      return [field.key, typeof value === "number" && Number.isFinite(value) ? String(value) : ""]
    })
  ))
  const [validationError, setValidationError] = useState<string | null>(null)

  if (!isOpen || !action) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setValidationError(null)
    try {
      if (fields.some((field) => !values[field.key]?.trim())) throw new Error("Enter all required assumptions before simulating.")
      const numericValues = Object.fromEntries(fields.map((field) => [field.key, Number(values[field.key])]))
      const params = {
        type: action.actionType, ...numericValues,
        supplierName: action.entityName || action.title,
        category: action.entityName || action.title,
        product: action.entityName || action.title,
        priceChangePct: numericValues.currentPrice ? ((numericValues.proposedPrice - numericValues.currentPrice) / numericValues.currentPrice) * 100 : 0,
        targetReductionPct: numericValues.currentMonthlyRunRate ? ((numericValues.currentMonthlyRunRate - numericValues.monthlyCap) / numericValues.currentMonthlyRunRate) * 100 : 0,
        parameters: { scope: action.title },
      } as AutopilotSimulationParams
      validateSimulationParameters(params, action.actionType)
      await onConfirm(action.id, params)
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : "Failed to simulate action.")
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="simulation-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-border-default dark:border-border-strong bg-surface dark:bg-surface shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-5 border-b border-border-subtle dark:border-border-strong">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-status-info-bg dark:bg-status-info-bg/50 text-status-info-text dark:text-status-info-text">
              <PlayCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="simulation-modal-title" className="text-base font-bold text-text-primary dark:text-text-primary">
                Run Simulated Execution
              </h3>
              <p className="text-xs text-text-muted">
                Sandboxed Operational Projection
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-text-muted hover:text-text-secondary dark:hover:text-text-primary hover:bg-surface-subtle dark:hover:bg-surface transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMessage && <p role="alert" className="text-sm text-status-danger-text">{errorMessage}</p>}
          {/* Strict Safety Disclaimer Banner */}
          <div className="rounded-xl border border-status-success-border dark:border-status-success-border/80 bg-status-success-bg/70 dark:bg-status-success-bg/30 p-3.5 text-xs text-status-success-text dark:text-status-success-text flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-status-success-text dark:text-status-success-text shrink-0 mt-0.5" />
            <div>
              <div className="font-bold uppercase tracking-wider text-[11px] text-status-success-text dark:text-status-success-text">
                Safe Sandboxed Simulation
              </div>
              <div className="mt-0.5 text-status-success-text/90 dark:text-status-success-text">
                No actual business data will be modified. Real-world purchase orders, prices, supplier records, and accounting balances remain 100% unaltered.
              </div>
            </div>
          </div>

          {/* Action Overview */}
          <div className="rounded-xl border border-border-default dark:border-border-strong bg-canvas/60 dark:bg-surface/40 p-3.5 text-xs">
            <span className="text-[10px] uppercase font-semibold text-text-muted tracking-wider">
              Approved Action
            </span>
            <div className="font-semibold text-text-primary dark:text-text-primary mt-1">
              {action.title}
            </div>
            <div className="text-text-muted mt-0.5">{action.expectedImpact}</div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary dark:text-text-primary">
              <Sliders className="w-3.5 h-3.5" />
              <span>Simulation assumptions</span>
            </div>
            <p className="text-xs text-text-muted">
              Enter observed baselines and your proposed targets. These inputs are assumptions for this simulation, not verified business measurements.
              {" "}Monetary assumptions use {currencyCode}.
              {fields.length === 0 && " This action supports a qualitative review only; no financial projection will be generated."}
            </p>
            {validationError && <p role="alert" className="text-sm text-status-danger-text">{validationError}</p>}
            <div className="grid grid-cols-2 gap-3 text-xs">
              {fields.map((field) => <label key={field.key} className="block text-text-muted">
                {field.label}
                <input required type="number" min={field.min} max={field.max} step={field.integer ? 1 : "any"}
                  value={values[field.key] ?? ""}
                  onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-border-default bg-canvas p-2 text-xs text-text-primary dark:border-border-strong dark:bg-surface dark:text-text-primary" />
              </label>)}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium rounded-xl border border-border-default dark:border-border-strong hover:bg-canvas dark:hover:bg-surface text-text-secondary dark:text-text-primary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-10 rounded-lg bg-brand-action px-4 py-2 text-xs font-semibold text-brand-action-ink hover:bg-brand-action-hover cursor-pointer transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isSubmitting ? "Executing Simulation..." : "Confirm Simulated Execution"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
