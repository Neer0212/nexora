"use client"

import React, { useState } from "react"
import type { DecisionScenarioWithCalculations } from "@/app/simulator/types"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Plus, Copy, Trash2, Edit2, Check, X } from "lucide-react"

export interface ScenarioWorkspaceListProps {
  scenarios: DecisionScenarioWithCalculations[]
  selectedScenarioId: string | null
  onSelect: (scenarioId: string) => void
  onCreate: (name: string, desc?: string) => Promise<boolean>
  onRename: (scenarioId: string, newName: string) => Promise<boolean>
  onDuplicate: (scenarioId: string) => Promise<boolean>
  onDelete: (scenarioId: string) => Promise<boolean>
  isBusy: boolean
}

export function ScenarioWorkspaceList({
  scenarios,
  selectedScenarioId,
  onSelect,
  onCreate,
  onRename,
  onDuplicate,
  onDelete,
  isBusy,
}: ScenarioWorkspaceListProps) {
  const [isCreating, setIsCreating] = useState(false)
  const [newName, setNewName] = useState("")
  const [newDesc, setNewDesc] = useState("")

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState("")

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim() || isBusy) return
    const success = await onCreate(newName.trim(), newDesc.trim() || undefined)
    if (success) {
      setNewName("")
      setNewDesc("")
      setIsCreating(false)
    }
  }

  const handleRenameSubmit = async (scenarioId: string) => {
    if (!editName.trim() || isBusy) return
    const success = await onRename(scenarioId, editName.trim())
    if (success) {
      setEditingId(null)
      setEditName("")
    }
  }

  const handleDeleteConfirm = async (scenarioId: string) => {
    if (isBusy) return
    const success = await onDelete(scenarioId)
    if (success) {
      setConfirmDeleteId(null)
    }
  }

  return (
    <div className="rounded-xl border border-border-default bg-surface p-4 shadow-xs flex flex-col h-full">
      <div className="flex items-center justify-between pb-3 border-b border-border-default mb-3">
        <div>
          <h2 className="text-sm font-semibold text-text-primary">Saved Scenarios</h2>
          <p className="text-[11px] text-text-secondary">{scenarios.length} available</p>
        </div>
        {!isCreating && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setIsCreating(true)}
            disabled={isBusy}
            className="flex items-center gap-1 text-xs"
            aria-label="Create new scenario"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </Button>
        )}
      </div>

      {/* Inline Create Form */}
      {isCreating && (
        <form onSubmit={handleCreateSubmit} className="mb-3 rounded-lg border border-border-default/80 bg-surface-subtle/60 p-3 space-y-2">
          <div>
            <label className="text-[11px] font-semibold text-text-primary block mb-1">Scenario Name</label>
            <input
              type="text"
              required
              maxLength={120}
              placeholder="e.g. Q4 Price Increase"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded border border-border-default bg-surface px-2.5 py-1.5 text-xs text-text-primary outline-none focus:ring-1 focus:ring-focus-ring"
              autoFocus
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-text-secondary block mb-1">Description (optional)</label>
            <input
              type="text"
              maxLength={500}
              placeholder="e.g. Test +10% price across inventory"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full rounded border border-border-default bg-surface px-2.5 py-1.5 text-xs text-text-primary outline-none focus:ring-1 focus:ring-focus-ring"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setIsCreating(false)
                setNewName("")
                setNewDesc("")
              }}
              disabled={isBusy}
              className="text-xs py-1 h-7"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isBusy || !newName.trim()}
              className="text-xs py-1 h-7"
            >
              {isBusy ? "Capturing..." : "Capture Baseline"}
            </Button>
          </div>
        </form>
      )}

      {/* Scenario List */}
      <div className="space-y-1.5 overflow-y-auto flex-1 max-h-[500px]">
        {scenarios.length === 0 ? (
          <div className="py-8 text-center text-xs text-text-secondary">
            No scenarios saved. Create one to capture a 30-day baseline.
          </div>
        ) : (
          scenarios.map((sc) => {
            const isSelected = sc.id === selectedScenarioId
            const isEditing = editingId === sc.id
            const isConfirmingDelete = confirmDeleteId === sc.id

            return (
              <div
                key={sc.id}
                className={`group rounded-lg border p-2.5 transition-all text-xs ${
                  isSelected
                    ? "border-border-default bg-surface-subtle/80 font-medium text-text-primary shadow-xs"
                    : "border-transparent bg-surface hover:bg-surface-subtle/40 text-text-primary"
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 rounded border border-border-default bg-surface px-2 py-1 text-xs text-text-primary outline-none focus:ring-1 focus:ring-focus-ring"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => handleRenameSubmit(sc.id)}
                      disabled={isBusy || !editName.trim()}
                      className="p-1 hover:text-status-success-text text-text-primary"
                      title="Save name"
                      aria-label="Save name"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="p-1 hover:text-status-danger-text text-text-secondary"
                      title="Cancel rename"
                      aria-label="Cancel rename"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : isConfirmingDelete ? (
                  <div
                    role="alertdialog"
                    aria-label="Confirm deleting scenario"
                    aria-describedby={`delete-confirm-${sc.id}`}
                    className="flex items-center justify-between p-1 bg-status-danger-bg border border-status-danger-border rounded"
                  >
                    <span id={`delete-confirm-${sc.id}`} className="text-[11px] text-status-danger-text font-medium">
                      Delete scenario?
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDeleteConfirm(sc.id)}
                        disabled={isBusy}
                        className="rounded border border-status-danger-border bg-status-danger-bg px-2 py-0.5 text-[10px] text-status-danger-text hover:border-status-danger-text"
                        aria-label={`Confirm deleting ${sc.name}`}
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-1.5 py-0.5 text-[10px] text-text-secondary hover:text-text-primary"
                        aria-label="Cancel deletion"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelect(sc.id)}
                      className="flex-1 text-left min-w-0"
                      aria-label={`Select scenario ${sc.name}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-semibold text-text-primary">{sc.name}</span>
                        {isSelected && (
                          <Badge variant="accent" className="text-[10px] py-0 px-1.5 border-border-default bg-surface">
                            Active
                          </Badge>
                        )}
                      </div>
                      {sc.description && (
                        <p className="truncate text-[11px] text-text-secondary mt-0.5">{sc.description}</p>
                      )}
                      <p className="text-[10px] text-text-secondary/70 mt-1">
                        Snapshot: {sc.baseline_snapshot.windowStart} to {sc.baseline_snapshot.windowEnd}
                      </p>
                    </button>

                    <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(sc.id)
                          setEditName(sc.name)
                        }}
                        disabled={isBusy}
                        className="p-1 text-text-secondary hover:text-text-primary rounded"
                        title="Rename"
                        aria-label={`Rename ${sc.name}`}
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicate(sc.id)}
                        disabled={isBusy}
                        className="p-1 text-text-secondary hover:text-text-primary rounded"
                        title="Duplicate scenario"
                        aria-label={`Duplicate ${sc.name}`}
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(sc.id)}
                        disabled={isBusy}
                        className="p-1 text-text-secondary hover:text-status-danger-text rounded"
                        title="Delete scenario"
                        aria-label={`Delete ${sc.name}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
