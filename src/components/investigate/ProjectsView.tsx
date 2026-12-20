"use client"

import React, { useState } from "react"
import Link from "next/link"
import {
  FolderOpen,
  ArrowRight,
  Clock,
  AlertTriangle,
  Briefcase,
  Search,
  X,
  Layers,
  HelpCircle,
  ShieldCheck,
  TrendingDown,
  Info,
  DollarSign,
  Calendar,
} from "lucide-react"
import { formatCurrency } from "@/lib/data-utils"
import type {
  ProjectItem,
  ProjectIntelligenceMetrics,
} from "@/lib/business-metrics"
import type { WorkspaceSourceComposition } from "@/lib/provenance"

type ProjectsData = {
  businessName: string
  currencyCode: string
  latestDate: string | null
  datasets: string[]
  projects: ProjectItem[]
  metrics?: ProjectIntelligenceMetrics
  sourceComposition?: WorkspaceSourceComposition
}

type ProjectFilter =
  | "all"
  | "overdue"
  | "over_budget"
  | "in_progress"
  | "completed"
  | "insufficient"

function RiskBadge({
  classification,
  level,
}: {
  classification?: ProjectItem["riskClassification"]
  level?: ProjectItem["riskLevel"]
}) {
  if (classification === "Verified Issue" || level === "High") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-status-danger-bg text-status-danger-text border border-status-danger-border">
        <AlertTriangle size={12} />
        Verified Issue
      </span>
    )
  }
  if (classification === "Potential Risk" || level === "Medium") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-status-warning-bg text-status-warning-text border border-status-warning-border">
        <AlertTriangle size={12} />
        Potential Risk
      </span>
    )
  }
  if (classification === "Insufficient Evidence" || level === "Insufficient Evidence") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-surface-subtle text-text-secondary border border-border-default">
        <HelpCircle size={12} />
        Insufficient Evidence
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-status-success-bg text-status-success-text border border-status-success-border">
      <ShieldCheck size={12} />
      On Track
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase()
  if (s === "completed" || s === "done" || s === "finished") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-status-success-bg text-status-success-text border border-status-success-border">
        Completed
      </span>
    )
  }
  if (s === "in_progress" || s === "in progress" || s === "active") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-brand-wash text-brand-link border border-status-info-border">
        In Progress
      </span>
    )
  }
  if (s === "on_hold" || s === "on hold" || s === "paused") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-status-warning-bg text-status-warning-text border border-status-warning-border">
        On Hold
      </span>
    )
  }
  if (s === "planning") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-status-info-bg text-status-info-text border border-status-info-border">
        Planning
      </span>
    )
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-surface-subtle text-text-secondary border border-border-default capitalize">
      {status || "—"}
    </span>
  )
}

export default function ProjectsView({ data }: { data: ProjectsData }) {
  const {
    projects = [],
    metrics,
    currencyCode = "USD",
    sourceComposition,
  } = data

  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<ProjectFilter>("all")
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null)

  if (projects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-surface rounded-3xl border border-border-default shadow-sm text-center">
        <FolderOpen className="w-16 h-16 text-status-info-text mb-6" />
        <h2 className="text-2xl font-light text-text-primary mb-2">
          No project data connected yet
        </h2>
        <p className="text-text-muted mb-8 text-center max-w-md">
          Connect your project management data, initiatives register, or operational ledger to track progress, budgets, and milestones.
        </p>
        <Link
          href="/data-hub"
          className="px-6 py-3 bg-surface-inverse text-text-inverse rounded-xl hover:bg-brand-action-hover transition-colors inline-flex items-center gap-2 font-medium"
        >
          Connect Data <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    )
  }

  // Aggregate metrics
  const total = metrics?.totalProjects ?? projects.length
  const completed =
    metrics?.completedCount ??
    projects.filter((p) => p.healthStatus === "Completed" || p.status.toLowerCase() === "completed").length
  const overdue = metrics?.overdueCount ?? projects.filter((p) => p.isOverdue).length
  const overBudget = metrics?.overBudgetCount ?? projects.filter((p) => p.isOverBudget).length
  const totalBudget = metrics?.totalBudget ?? null
  const totalActualSpend = metrics?.totalActualSpend ?? null

  const q = search.trim().toLowerCase()

  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.code && p.code.toLowerCase().includes(q)) ||
      (p.owner && p.owner.toLowerCase().includes(q))

    if (!matchesSearch) return false

    if (filter === "overdue") return p.isOverdue
    if (filter === "over_budget") return p.isOverBudget
    if (filter === "in_progress") {
      const s = p.status.toLowerCase()
      return s === "in_progress" || s === "in progress" || s === "active"
    }
    if (filter === "completed") {
      const s = p.status.toLowerCase()
      return s === "completed" || s === "done" || s === "finished" || p.healthStatus === "Completed"
    }
    if (filter === "insufficient") {
      return p.riskClassification === "Insufficient Evidence"
    }
    return true
  })

  return (
    <div className="space-y-8">
      {/* Source Provenance Banner */}
      {sourceComposition && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-canvas rounded-2xl border border-border-default">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-brand-wash text-brand-link rounded-xl">
              <Layers size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Data Provenance:
                </span>
                <span className="text-xs font-bold text-text-primary bg-surface px-2 py-0.5 rounded-full border border-border-default">
                  {sourceComposition.label}
                </span>
              </div>
              <p className="text-xs text-text-muted mt-0.5">
                {sourceComposition.detail}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-text-muted bg-surface px-3 py-1.5 rounded-xl border border-border-default">
            <Info size={14} className="text-text-muted" />
            <span>Strict Project Expense Attribution</span>
          </div>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-canvas rounded-lg text-brand-link">
              <Briefcase className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Total Projects
            </h3>
          </div>
          <p className="text-3xl font-extrabold text-text-primary">{total}</p>
          <p className="text-xs text-text-muted mt-2">
            {total - completed} active initiatives · {completed} completed
          </p>
        </div>

        <div
          className={`p-6 rounded-2xl border shadow-sm ${
            overdue > 0
              ? "bg-status-danger-bg/40 border-status-danger-border"
              : "bg-surface border-border-default"
          }`}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-status-danger-bg rounded-lg text-status-danger-text">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Overdue
            </h3>
          </div>
          <p
            className={`text-3xl font-extrabold ${
              overdue > 0 ? "text-status-danger-text" : "text-text-primary"
            }`}
          >
            {overdue}
          </p>
          <p className="text-xs text-text-muted mt-2">
            {overdue > 0
              ? "Deadline passed & initiative incomplete"
              : "All scheduled milestones on time"}
          </p>
        </div>

        <div
          className={`p-6 rounded-2xl border shadow-sm ${
            overBudget > 0
              ? "bg-status-warning-bg/40 border-status-warning-border"
              : "bg-surface border-border-default"
          }`}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-status-warning-bg rounded-lg text-status-warning-text">
              <TrendingDown className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Over Budget
            </h3>
          </div>
          <p
            className={`text-3xl font-extrabold ${
              overBudget > 0 ? "text-status-warning-text" : "text-text-primary"
            }`}
          >
            {overBudget}
          </p>
          <p className="text-xs text-text-muted mt-2">
            {overBudget > 0
              ? "Actual spend exceeds allocated budget"
              : "Expenditure within planned budgets"}
          </p>
        </div>

        <div className="bg-surface p-6 rounded-2xl border border-border-default shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-status-success-bg rounded-lg text-status-success-text">
              <DollarSign className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Portfolio Spend vs Budget
            </h3>
          </div>
          <p className="text-xl font-bold text-text-primary truncate">
            {totalActualSpend !== null
              ? formatCurrency(totalActualSpend, currencyCode)
              : "No costs tracked"}
          </p>
          <p className="text-xs text-text-muted mt-2 truncate">
            {totalBudget !== null
              ? `of ${formatCurrency(totalBudget, currencyCode)} planned budget`
              : "Budget baseline not configured"}
          </p>
        </div>
      </div>

      {/* Disclosures Note */}
      <div className="flex items-center gap-2 px-4 py-3 bg-brand-wash/50 rounded-xl border border-status-info-border text-xs text-brand-link">
        <Info size={16} className="text-brand-link shrink-0" />
        <span>
          <strong>Audit Safeguard:</strong> General business expenses are strictly excluded from project costs unless explicitly assigned with a project identifier (<code className="bg-brand-wash/60 px-1 py-0.5 rounded font-mono">project_id</code>).
        </span>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: `All (${projects.length})` },
              { id: "overdue", label: `Overdue (${overdue})` },
              { id: "over_budget", label: `Over Budget (${overBudget})` },
              {
                id: "in_progress",
                label: `In Progress (${
                  projects.filter((p) => {
                    const s = p.status.toLowerCase()
                    return s === "in_progress" || s === "in progress" || s === "active"
                  }).length
                })`,
              },
              { id: "completed", label: `Completed (${completed})` },
              {
                id: "insufficient",
                label: `Insufficient Evidence (${
                  projects.filter((p) => p.riskClassification === "Insufficient Evidence").length
                })`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                filter === tab.id
                  ? "bg-surface-inverse text-text-inverse"
                  : "bg-surface text-text-secondary hover:bg-surface-subtle border border-border-default"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by project, code, or owner..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-8 py-1.5 text-xs bg-surface rounded-lg border border-border-default focus:outline-none focus:ring-2 focus:ring-focus-ring/20 focus:border-status-info-border"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Projects Table */}
      <div className="bg-surface rounded-2xl border border-border-default shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-canvas border-b border-border-default">
              <tr>
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Project
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Timeline
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Budget & Spend
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Progress
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider">
                  Risk Assessment
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-text-muted uppercase tracking-wider text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {filteredProjects.map((project, idx) => {
                const hasBudget = project.budget !== null
                const hasSpend = project.actualCost !== null
                const progressPct = project.progress

                return (
                  <tr
                    key={project.id || idx}
                    onClick={() => setSelectedProject(project)}
                    className="hover:bg-canvas/70 transition-colors cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <div className="font-medium text-text-primary text-sm">
                        {project.name}
                      </div>
                      <div className="text-xs text-text-muted flex items-center gap-2 mt-0.5">
                        {project.code && (
                          <span className="font-mono bg-surface-subtle px-1.5 py-0.2 rounded text-[11px] text-text-secondary">
                            {project.code}
                          </span>
                        )}
                        <span>Owner: {project.owner || "Unassigned"}</span>
                      </div>
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusBadge status={project.status} />
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap text-xs">
                      {project.deadline ? (
                        <div>
                          <div className="flex items-center gap-1.5 font-medium text-text-primary">
                            <Calendar size={13} className="text-text-muted" />
                            {project.deadline}
                          </div>
                          <div className="mt-0.5">
                            {project.isOverdue ? (
                              <span className="text-status-danger-text font-semibold flex items-center gap-1">
                                <Clock size={11} />
                                Overdue by{" "}
                                {project.daysRemaining !== null
                                  ? Math.abs(project.daysRemaining)
                                  : "—"}{" "}
                                days
                              </span>
                            ) : project.daysRemaining !== null &&
                              project.daysRemaining >= 0 ? (
                              <span
                                className={
                                  project.daysRemaining <= 7
                                    ? "text-status-warning-text font-medium"
                                    : "text-text-muted"
                                }
                              >
                                {project.daysRemaining} days remaining
                              </span>
                            ) : (
                              <span className="text-text-muted">Scheduled</span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-text-muted italic">No deadline set</span>
                      )}
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap text-xs">
                      <div>
                        <span className="font-semibold text-text-primary">
                          {hasSpend
                            ? formatCurrency(project.actualCost!, currencyCode)
                            : "—"}
                        </span>
                        <span className="text-text-muted">
                          {" "}
                          /{" "}
                          {hasBudget
                            ? formatCurrency(project.budget!, currencyCode)
                            : "No budget"}
                        </span>
                      </div>
                      {project.isOverBudget && (
                        <div className="text-status-danger-text font-semibold text-[11px] mt-0.5 flex items-center gap-0.5">
                          <AlertTriangle size={10} />
                          Over budget
                        </div>
                      )}
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 min-w-[120px]">
                        <div className="w-full bg-surface-subtle rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              project.isOverBudget
                                ? "bg-status-danger-bg"
                                : project.isOverdue
                                ? "bg-status-warning-bg"
                                : "bg-brand-action"
                            }`}
                            style={{ width: `${Math.min(progressPct ?? 0, 100)}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono text-text-secondary w-8 text-right">
                          {progressPct !== null ? `${progressPct}%` : "—"}
                        </span>
                      </div>
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <RiskBadge
                        classification={project.riskClassification}
                        level={project.riskLevel}
                      />
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedProject(project)
                        }}
                        className="text-xs font-medium text-brand-link hover:text-brand-link transition-colors"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                )
              })}

              {filteredProjects.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-text-muted text-sm">
                    No projects match the selected criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-over Drawer for Project Details */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-surface-inverse/40 backdrop-blur-sm flex justify-end">
          <div
            className="w-full max-w-2xl bg-surface h-full shadow-2xl flex flex-col overflow-y-auto transform transition-transform"
            role="dialog"
            aria-modal="true"
          >
            {/* Drawer Header */}
            <div className="p-6 border-b border-border-default flex items-start justify-between bg-canvas/50">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs bg-surface-subtle/70 text-text-secondary px-2 py-0.5 rounded">
                    {selectedProject.code || "NO CODE"}
                  </span>
                  <StatusBadge status={selectedProject.status} />
                  <RiskBadge
                    classification={selectedProject.riskClassification}
                    level={selectedProject.riskLevel}
                  />
                </div>
                <h2 className="text-xl font-bold text-text-primary mt-2">
                  {selectedProject.name}
                </h2>
                <p className="text-xs text-text-muted mt-1">
                  Owner: {selectedProject.owner || "Unassigned"} · Priority:{" "}
                  {selectedProject.priority || "Normal"}
                </p>
              </div>
              <button
                onClick={() => setSelectedProject(null)}
                className="p-2 text-text-muted hover:text-text-secondary hover:bg-surface-subtle rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="p-6 space-y-6 flex-1">
              {/* Financial Snapshot */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3">
                  Financial Performance
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 bg-canvas rounded-xl border border-border-default">
                    <span className="text-[11px] text-text-muted block">
                      Planned Budget
                    </span>
                    <span className="text-sm font-bold text-text-primary mt-0.5 block">
                      {selectedProject.budget !== null
                        ? formatCurrency(selectedProject.budget, currencyCode)
                        : "Unavailable"}
                    </span>
                  </div>
                  <div className="p-3 bg-canvas rounded-xl border border-border-default">
                    <span className="text-[11px] text-text-muted block">
                      Tracked Spend
                    </span>
                    <span className="text-sm font-bold text-text-primary mt-0.5 block">
                      {selectedProject.actualCost !== null
                        ? formatCurrency(selectedProject.actualCost, currencyCode)
                        : "Unavailable"}
                    </span>
                  </div>
                  <div className="p-3 bg-canvas rounded-xl border border-border-default">
                    <span className="text-[11px] text-text-muted block">
                      Remaining
                    </span>
                    <span
                      className={`text-sm font-bold mt-0.5 block ${
                        selectedProject.remainingBudget !== null &&
                        selectedProject.remainingBudget < 0
                          ? "text-status-danger-text"
                          : "text-text-primary"
                      }`}
                    >
                      {selectedProject.remainingBudget !== null
                        ? formatCurrency(
                            selectedProject.remainingBudget,
                            currencyCode
                          )
                        : "Unavailable"}
                    </span>
                  </div>
                  <div className="p-3 bg-canvas rounded-xl border border-border-default">
                    <span className="text-[11px] text-text-muted block">
                      Utilization
                    </span>
                    <span className="text-sm font-bold text-text-primary mt-0.5 block">
                      {selectedProject.budgetUtilizationPercent !== null
                        ? `${selectedProject.budgetUtilizationPercent}%`
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Timeline Snapshot */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3">
                  Timeline & Milestones
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-canvas rounded-xl border border-border-default">
                    <span className="text-[11px] text-text-muted block">
                      Start Date
                    </span>
                    <span className="text-xs font-medium text-text-primary mt-0.5 block">
                      {selectedProject.startDate || "—"}
                    </span>
                  </div>
                  <div className="p-3 bg-canvas rounded-xl border border-border-default">
                    <span className="text-[11px] text-text-muted block">
                      Target Deadline
                    </span>
                    <span className="text-xs font-medium text-text-primary mt-0.5 block">
                      {selectedProject.deadline || "—"}
                    </span>
                  </div>
                  <div className="p-3 bg-canvas rounded-xl border border-border-default">
                    <span className="text-[11px] text-text-muted block">
                      Schedule Status
                    </span>
                    <span
                      className={`text-xs font-semibold mt-0.5 block ${
                        selectedProject.isOverdue
                          ? "text-status-danger-text"
                          : "text-text-primary"
                      }`}
                    >
                      {selectedProject.isOverdue
                        ? `Overdue (${Math.abs(
                            selectedProject.daysRemaining ?? 0
                          )} days)`
                        : selectedProject.daysRemaining !== null
                        ? `${selectedProject.daysRemaining} days left`
                        : "No deadline"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Risk Factors & Audit Flags */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-3">
                  Audit Findings & Health Assessment
                </h3>
                <div className="p-4 bg-canvas rounded-xl border border-border-default space-y-2">
                  {selectedProject.riskFactors.map((factor, fIdx) => (
                    <div
                      key={fIdx}
                      className="flex items-start gap-2 text-xs text-text-secondary"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-action mt-1.5 shrink-0" />
                      <span>{factor}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Attributed Expenses Ledger */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Project-Attributed Expenses (
                    {selectedProject.expenses.length})
                  </h3>
                  <span className="text-[11px] text-text-muted">
                    Linked via project_id
                  </span>
                </div>

                {selectedProject.expenses.length > 0 ? (
                  <div className="border border-border-default rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-canvas border-b border-border-default text-text-muted font-medium">
                        <tr>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2">Category</th>
                          <th className="px-3 py-2">Description</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200">
                        {selectedProject.expenses.map((exp) => (
                          <tr key={exp.id} className="hover:bg-canvas">
                            <td className="px-3 py-2 text-text-secondary whitespace-nowrap">
                              {exp.date || "—"}
                            </td>
                            <td className="px-3 py-2 font-medium text-text-primary">
                              {exp.category}
                            </td>
                            <td className="px-3 py-2 text-text-secondary truncate max-w-[180px]">
                              {exp.description || "—"}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-medium text-text-primary whitespace-nowrap">
                              {formatCurrency(exp.amount, currencyCode)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-4 bg-canvas rounded-xl border border-border-default text-center text-xs text-text-muted">
                    No expense records are explicitly linked to this project. General business expenses without a project ID are excluded.
                  </div>
                )}
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-border-default bg-canvas/50 flex justify-end">
              <button
                onClick={() => setSelectedProject(null)}
                className="px-4 py-2 bg-surface-inverse text-text-inverse rounded-lg text-xs font-medium hover:bg-brand-action-hover transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
