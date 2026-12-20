"use client"

import React, { useState, useId } from "react"
import {
  type ScenarioAssumptions,
  ASSUMPTION_BOUNDS,
  validateAssumptions,
} from "@/lib/simulator-calc"
import { Button } from "@/components/ui/button"
import { RotateCcw, Save, AlertCircle } from "lucide-react"

export interface AssumptionControlsProps {
  assumptions: ScenarioAssumptions
  onChange: (updated: ScenarioAssumptions) => void
  onSave?: () => void
  onReset: () => void
  isDirty?: boolean
  isSaving?: boolean
  disabled?: boolean
}

interface SliderRowProps {
  label: string
  description: string
  field: keyof ScenarioAssumptions
  value: number
  onChange: (val: number) => void
  disabled?: boolean
}

function SliderRow({
  label,
  description,
  value,
  onChange,
  disabled = false,
}: SliderRowProps) {
  const inputId = useId()
  // Value is -0.50 to +0.50 -> display as -50% to +50%
  const percentValue = Math.round(value * 100)

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = parseFloat(e.target.value)
    if (!Number.isFinite(rawVal)) return
    // Convert -50..+50 to -0.50..+0.50
    const normalized = Math.max(-0.5, Math.min(0.5, rawVal / 100))
    onChange(normalized)
  }

  const handleDirectInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = parseFloat(e.target.value)
    if (!Number.isFinite(rawVal)) return
    const normalized = Math.max(-0.5, Math.min(0.5, rawVal / 100))
    onChange(normalized)
  }

  const handleQuickStep = (stepDelta: number) => {
    const nextVal = Math.max(-0.5, Math.min(0.5, Math.round((value + stepDelta) * 100) / 100))
    onChange(nextVal)
  }

  return (
    <div className="rounded-xl border border-border-default bg-surface p-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-2">
        <div>
          <label htmlFor={inputId} className="text-sm font-semibold text-text-primary">
            {label}
          </label>
          <p className="text-xs text-text-secondary leading-relaxed">{description}</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => handleQuickStep(-0.05)}
            disabled={disabled || value <= ASSUMPTION_BOUNDS.MIN_DELTA}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-border-default bg-surface-subtle text-xs font-medium text-text-primary hover:bg-surface-subtle/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title="Decrease 5%"
            aria-label={`Decrease ${label} by 5%`}
          >
            -5%
          </button>
          <div className="flex items-center rounded-md border border-border-default bg-surface-subtle/60 px-2.5 py-1">
            <input
              type="number"
              min="-50"
              max="50"
              step="1"
              value={percentValue}
              onChange={handleDirectInput}
              disabled={disabled}
              className="w-12 bg-transparent text-right text-sm font-semibold text-text-primary outline-none focus:ring-1 focus:ring-focus-ring rounded"
              aria-label={`${label} percentage`}
            />
            <span className="text-sm font-medium text-text-secondary ml-0.5" aria-hidden="true">%</span>
          </div>
          <button
            type="button"
            onClick={() => handleQuickStep(0.05)}
            disabled={disabled || value >= ASSUMPTION_BOUNDS.MAX_DELTA}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-border-default bg-surface-subtle text-xs font-medium text-text-primary hover:bg-surface-subtle/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title="Increase 5%"
            aria-label={`Increase ${label} by 5%`}
          >
            +5%
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-4">
        <span className="text-[11px] font-medium text-text-secondary w-8 text-left" aria-hidden="true">-50%</span>
        <input
          id={inputId}
          type="range"
          min="-50"
          max="50"
          step="1"
          value={percentValue}
          onChange={handleSliderChange}
          disabled={disabled}
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-surface-subtle/70 accent-shadow outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-50"
          aria-valuemin={-50}
          aria-valuemax={50}
          aria-valuenow={percentValue}
          aria-label={`${label} slider`}
        />
        <span className="text-[11px] font-medium text-text-secondary w-8 text-right" aria-hidden="true">+50%</span>
      </div>
    </div>
  )
}

export function AssumptionControls({
  assumptions,
  onChange,
  onSave,
  onReset,
  isDirty = false,
  isSaving = false,
  disabled = false,
}: AssumptionControlsProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleFieldChange = (field: keyof ScenarioAssumptions, val: number) => {
    try {
      setErrorMsg(null)
      const nextAssumptions = { ...assumptions, [field]: val }
      const validated = validateAssumptions(nextAssumptions)
      onChange(validated)
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMsg(err.message)
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border-default">
        <div>
          <h2 className="text-base font-semibold text-text-primary">Assumption Controls</h2>
          <p className="text-xs text-text-secondary">
            Simulate independent operational levers from -50% to +50% against the frozen baseline.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            disabled={disabled || (!isDirty && Object.values(assumptions).every((v) => v === 0))}
            className="flex items-center gap-1.5"
            aria-label="Reset all assumption controls to 0%"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset (0%)</span>
          </Button>
          {onSave && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={onSave}
              disabled={disabled || !isDirty || isSaving}
              className="flex items-center gap-1.5"
              aria-label="Save scenario assumptions"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{isSaving ? "Saving..." : "Save Assumptions"}</span>
            </Button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-status-danger-border bg-status-danger-bg p-3 text-xs text-status-danger-text"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-status-danger-text" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SliderRow
          label="Price Adjustment"
          description="Scales gross sales revenue per unit sold; leaves unit sales volume unchanged."
          field="priceDelta"
          value={assumptions.priceDelta}
          onChange={(val) => handleFieldChange("priceDelta", val)}
          disabled={disabled || isSaving}
        />

        <SliderRow
          label="Volume Adjustment"
          description="Scales unit demand, sales returns, and baseline estimated COGS proportionally."
          field="volumeDelta"
          value={assumptions.volumeDelta}
          onChange={(val) => handleFieldChange("volumeDelta", val)}
          disabled={disabled || isSaving}
        />

        <SliderRow
          label="Unit Cost Adjustment"
          description="Models supplier cost fluctuations across product unit costs; affects COGS only."
          field="unitCostDelta"
          value={assumptions.unitCostDelta}
          onChange={(val) => handleFieldChange("unitCostDelta", val)}
          disabled={disabled || isSaving}
        />

        <SliderRow
          label="Operating Expense Adjustment"
          description="Adjusts fixed and discretionary operational expenditures; affects operating profit only."
          field="expenseDelta"
          value={assumptions.expenseDelta}
          onChange={(val) => handleFieldChange("expenseDelta", val)}
          disabled={disabled || isSaving}
        />
      </div>
    </div>
  )
}
