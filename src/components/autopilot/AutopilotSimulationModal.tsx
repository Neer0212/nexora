"use client"

import React, { useState } from "react"
import { PlayCircle, X, ShieldAlert, Sparkles, Sliders } from "lucide-react"
import type {
  AutopilotActionRecord,
  AutopilotSimulationParams,
  AutopilotInventorySimulationParams,
  AutopilotSupplierSimulationParams,
  AutopilotExpenseSimulationParams,
  AutopilotPricingSimulationParams,
} from "@/lib/autopilot-types"

interface AutopilotSimulationModalProps {
  action: AutopilotActionRecord | null
  isOpen: boolean
  onClose: () => void
  onConfirm: (actionId: string, params?: AutopilotSimulationParams) => Promise<void>
  isSubmitting: boolean
}

export default function AutopilotSimulationModal({
  action,
  isOpen,
  onClose,
  onConfirm,
  isSubmitting,
}: AutopilotSimulationModalProps) {
  const [params, setParams] = useState<AutopilotSimulationParams | null>(
    action?.simulationParameters || null
  )

  if (!isOpen || !action) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await onConfirm(action.id, params || undefined)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="simulation-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-5 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-400">
              <PlayCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 id="simulation-modal-title" className="text-base font-bold text-stone-900 dark:text-stone-100">
                Run Simulated Execution
              </h3>
              <p className="text-xs text-stone-500">
                Sandboxed Operational Projection
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Strict Safety Disclaimer Banner */}
          <div className="rounded-xl border border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-900 dark:text-emerald-300 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold uppercase tracking-wider text-[11px] text-emerald-800 dark:text-emerald-300">
                Safe Sandboxed Simulation
              </div>
              <div className="mt-0.5 text-emerald-800/90 dark:text-emerald-300">
                No actual business data will be modified. Real-world purchase orders, prices, supplier records, and accounting balances remain 100% unaltered.
              </div>
            </div>
          </div>

          {/* Action Overview */}
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-950/40 p-3.5 text-xs">
            <span className="text-[10px] uppercase font-semibold text-stone-400 tracking-wider">
              Approved Action
            </span>
            <div className="font-semibold text-stone-900 dark:text-stone-100 mt-1">
              {action.title}
            </div>
            <div className="text-stone-500 mt-0.5">{action.expectedImpact}</div>
          </div>

          {/* Parameter Configuration based on Action Type */}
          {params && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-800 dark:text-stone-200">
                <Sliders className="w-3.5 h-3.5 text-stone-400" />
                <span>Simulation Parameters</span>
              </div>

              {params.type === "inventory_reorder" && (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-stone-500 mb-1">
                      Reorder Quantity (Units)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={(params as AutopilotInventorySimulationParams).reorderQuantity}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          reorderQuantity: parseInt(e.target.value, 10) || 1,
                        } as AutopilotInventorySimulationParams)
                      }
                      className="w-full p-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-500 mb-1">
                      Unit Cost ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={(params as AutopilotInventorySimulationParams).unitCost}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          unitCost: parseFloat(e.target.value) || 1,
                        } as AutopilotInventorySimulationParams)
                      }
                      className="w-full p-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
              )}

              {params.type === "supplier_terms_adjustment" && (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-stone-500 mb-1">
                      Target On-Time Rate (%)
                    </label>
                    <input
                      type="number"
                      min="50"
                      max="100"
                      value={(params as AutopilotSupplierSimulationParams).targetOnTimeRate}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          targetOnTimeRate: parseFloat(e.target.value) || 90,
                        } as AutopilotSupplierSimulationParams)
                      }
                      className="w-full p-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-500 mb-1">
                      Reorder Buffer (Days)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={(params as AutopilotSupplierSimulationParams).reorderBufferDays}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          reorderBufferDays: parseInt(e.target.value, 10) || 5,
                        } as AutopilotSupplierSimulationParams)
                      }
                      className="w-full p-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
              )}

              {params.type === "expense_budget_cap" && (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-stone-500 mb-1">
                      Current Monthly Run Rate ($)
                    </label>
                    <input
                      type="number"
                      readOnly
                      value={(params as AutopilotExpenseSimulationParams).currentMonthlyRunRate}
                      className="w-full p-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-800 text-stone-500"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-500 mb-1">
                      Monthly Cap ($)
                    </label>
                    <input
                      type="number"
                      min="100"
                      value={(params as AutopilotExpenseSimulationParams).monthlyCap}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          monthlyCap: parseFloat(e.target.value) || 100,
                        } as AutopilotExpenseSimulationParams)
                      }
                      className="w-full p-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
              )}

              {params.type === "pricing_adjustment" && (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-stone-500 mb-1">
                      Proposed Price ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={(params as AutopilotPricingSimulationParams).proposedPrice}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          proposedPrice: parseFloat(e.target.value) || 1,
                        } as AutopilotPricingSimulationParams)
                      }
                      className="w-full p-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-500 mb-1">
                      Price Elasticity
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={(params as AutopilotPricingSimulationParams).estimatedElasticity}
                      onChange={(e) =>
                        setParams({
                          ...params,
                          estimatedElasticity: parseFloat(e.target.value) || -1,
                        } as AutopilotPricingSimulationParams)
                      }
                      className="w-full p-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-950/50 text-stone-900 dark:text-stone-100"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium rounded-xl border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-sky-700 hover:bg-sky-800 text-white cursor-pointer transition shadow-xs flex items-center gap-1.5 disabled:opacity-50"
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
