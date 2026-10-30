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
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300">
        <AlertTriangle size={12} />
        Verified Issue
      </span>
    )
  }
  if (classification === "Potential Risk" || level === "Medium") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
        <AlertTriangle size={12} />
        Potential Risk
      </span>
    )
  }
  if (classification === "Insufficient Evidence" || level === "Insufficient Evidence") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-600 border border-zinc-200">
        <HelpCircle size={12} />
        Insufficient Evidence
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
      <ShieldCheck size={12} />
      On Track
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase()
  if (s === "completed" || s === "done" || s === "finished") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-[#F0FFF4] text-emerald-700 border border-emerald-200">
        Completed
      </span>
    )
  }
  if (s === "in_progress" || s === "in progress" || s === "active") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
        In Progress
      </span>
    )
  }
  if (s === "on_hold" || s === "on hold" || s === "paused") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
        On Hold
      </span>
    )
  }
  if (s === "planning") {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200">
        Planning
      </span>
    )
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-zinc-100 text-zinc-700 border border-zinc-200 capitalize">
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
      <div className="flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-zinc-200 shadow-sm text-center">
        <FolderOpen className="w-16 h-16 text-blue-200 mb-6" />
        <h2 className="text-2xl font-light text-zinc-950 mb-2">
          No project data connected yet
        </h2>
        <p className="text-zinc-500 mb-8 text-center max-w-md">
          Connect your project management data, initiatives register, or operational ledger to track progress, budgets, and milestones.
        </p>
        <Link
          href="/data-hub"
          className="px-6 py-3 bg-zinc-950 text-white rounded-xl hover:bg-blue-800 transition-colors inline-flex items-center gap-2 font-medium"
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
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-zinc-50 rounded-2xl border border-zinc-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
              <Layers size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Data Provenance:
                </span>
                <span className="text-xs font-bold text-zinc-900 bg-white px-2 py-0.5 rounded-full border border-zinc-200">
                  {sourceComposition.label}
                </span>
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                {sourceComposition.detail}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 bg-white px-3 py-1.5 rounded-xl border border-zinc-200">
            <Info size={14} className="text-zinc-400" />
            <span>Strict Project Expense Attribution</span>
          </div>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-zinc-50 rounded-lg text-blue-600">
              <Briefcase className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Total Projects
            </h3>
          </div>
          <p className="text-3xl font-extrabold text-zinc-950">{total}</p>
          <p className="text-xs text-zinc-500 mt-2">
            {total - completed} active initiatives · {completed} completed
          </p>
        </div>

        <div
          className={`p-6 rounded-2xl border shadow-sm ${
            overdue > 0
              ? "bg-rose-50/40 border-rose-200"
              : "bg-white border-zinc-200"
          }`}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-rose-100 rounded-lg text-rose-600">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Overdue
            </h3>
          </div>
          <p
            className={`text-3xl font-extrabold ${
              overdue > 0 ? "text-rose-600" : "text-zinc-950"
            }`}
          >
            {overdue}
          </p>
          <p className="text-xs text-zinc-500 mt-2">
            {overdue > 0
              ? "Deadline passed & initiative incomplete"
              : "All scheduled milestones on time"}
          </p>
        </div>

        <div
          className={`p-6 rounded-2xl border shadow-sm ${
            overBudget > 0
              ? "bg-amber-50/40 border-amber-200"
              : "bg-white border-zinc-200"
          }`}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-amber-100 rounded-lg text-amber-700">
              <TrendingDown className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Over Budget
            </h3>
          </div>
          <p
            className={`text-3xl font-extrabold ${
              overBudget > 0 ? "text-amber-700" : "text-zinc-950"
            }`}
          >
            {overBudget}
          </p>
          <p className="text-xs text-zinc-500 mt-2">
            {overBudget > 0
              ? "Actual spend exceeds allocated budget"
              : "Expenditure within planned budgets"}
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
              <DollarSign className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Portfolio Spend vs Budget
            </h3>
          </div>
          <p className="text-xl font-bold text-zinc-950 truncate">
            {totalActualSpend !== null
              ? formatCurrency(totalActualSpend, currencyCode)
              : "No costs tracked"}
          </p>
          <p className="text-xs text-zinc-500 mt-2 truncate">
            {totalBudget !== null
              ? `of ${formatCurrency(totalBudget, currencyCode)} planned budget`
              : "Budget baseline not configured"}
          </p>
        </div>
      </div>

      {/* Disclosures Note */}
      <div className="flex items-center gap-2 px-4 py-3 bg-blue-50/50 rounded-xl border border-blue-100 text-xs text-blue-900">
        <Info size={16} className="text-blue-600 shrink-0" />
        <span>
          <strong>Audit Safeguard:</strong> General business expenses are strictly excluded from project costs unless explicitly assigned with a project identifier (<code className="bg-blue-100/60 px-1 py-0.5 rounded font-mono">project_id</code>).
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
                  ? "bg-zinc-900 text-white"
                  : "bg-white text-zinc-600 hover:bg-zinc-100 border border-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by project, code, or owner..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-8 py-1.5 text-xs bg-white rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Projects Table */}
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-zinc-50 border-b border-zinc-200">
              <tr>
                <th className="px-6 py-4 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                  Project
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                  Timeline
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                  Budget & Spend
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                  Progress
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                  Risk Assessment
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-zinc-500 uppercase tracking-wider text-right">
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
                    className="hover:bg-zinc-50/70 transition-colors cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <div className="font-medium text-zinc-900 text-sm">
                        {project.name}
                      </div>
                      <div className="text-xs text-zinc-500 flex items-center gap-2 mt-0.5">
                        {project.code && (
                          <span className="font-mono bg-zinc-100 px-1.5 py-0.2 rounded text-[11px] text-zinc-600">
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
                          <div className="flex items-center gap-1.5 font-medium text-zinc-900">
                            <Calendar size={13} className="text-zinc-400" />
                            {project.deadline}
                          </div>
                          <div className="mt-0.5">
                            {project.isOverdue ? (
                              <span className="text-rose-600 font-semibold flex items-center gap-1">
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
                                    ? "text-amber-600 font-medium"
                                    : "text-zinc-500"
                                }
                              >
                                {project.daysRemaining} days remaining
                              </span>
                            ) : (
                              <span className="text-zinc-500">Scheduled</span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-zinc-400 italic">No deadline set</span>
                      )}
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap text-xs">
                      <div>
                        <span className="font-semibold text-zinc-900">
                          {hasSpend
                            ? formatCurrency(project.actualCost!, currencyCode)
                            : "—"}
                        </span>
                        <span className="text-zinc-400">
                          {" "}
                          /{" "}
                          {hasBudget
                            ? formatCurrency(project.budget!, currencyCode)
                            : "No budget"}
                        </span>
                      </div>
                      {project.isOverBudget && (
                        <div className="text-rose-600 font-semibold text-[11px] mt-0.5 flex items-center gap-0.5">
                          <AlertTriangle size={10} />
                          Over budget
                        </div>
                      )}
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 min-w-[120px]">
                        <div className="w-full bg-zinc-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              project.isOverBudget
                                ? "bg-rose-500"
                                : project.isOverdue
                                ? "bg-amber-500"
                                : "bg-blue-600"
                            }`}
                            style={{ width: `${Math.min(progressPct ?? 0, 100)}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono text-zinc-600 w-8 text-right">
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
                        className="text-xs font-medium text-blue-600 hover:text-blue-800 transition-colors"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                )
              })}

              {filteredProjects.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-zinc-500 text-sm">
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
        <div className="fixed inset-0 z-50 overflow-hidden bg-zinc-950/40 backdrop-blur-sm flex justify-end">
          <div
            className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-y-auto transform transition-transform"
            role="dialog"
            aria-modal="true"
          >
            {/* Drawer Header */}
            <div className="p-6 border-b border-zinc-200 flex items-start justify-between bg-zinc-50/50">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs bg-zinc-200/70 text-zinc-700 px-2 py-0.5 rounded">
                    {selectedProject.code || "NO CODE"}
                  </span>
                  <StatusBadge status={selectedProject.status} />
                  <RiskBadge
                    classification={selectedProject.riskClassification}
                    level={selectedProject.riskLevel}
                  />
                </div>
                <h2 className="text-xl font-bold text-zinc-950 mt-2">
                  {selectedProject.name}
                </h2>
                <p className="text-xs text-zinc-500 mt-1">
                  Owner: {selectedProject.owner || "Unassigned"} · Priority:{" "}
                  {selectedProject.priority || "Normal"}
                </p>
              </div>
              <button
                onClick={() => setSelectedProject(null)}
                className="p-2 text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="p-6 space-y-6 flex-1">
              {/* Financial Snapshot */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">
                  Financial Performance
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200">
                    <span className="text-[11px] text-zinc-500 block">
                      Planned Budget
                    </span>
                    <span className="text-sm font-bold text-zinc-900 mt-0.5 block">
                      {selectedProject.budget !== null
                        ? formatCurrency(selectedProject.budget, currencyCode)
                        : "Unavailable"}
                    </span>
                  </div>
                  <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200">
                    <span className="text-[11px] text-zinc-500 block">
                      Tracked Spend
                    </span>
                    <span className="text-sm font-bold text-zinc-900 mt-0.5 block">
                      {selectedProject.actualCost !== null
                        ? formatCurrency(selectedProject.actualCost, currencyCode)
                        : "Unavailable"}
                    </span>
                  </div>
                  <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200">
                    <span className="text-[11px] text-zinc-500 block">
                      Remaining
                    </span>
                    <span
                      className={`text-sm font-bold mt-0.5 block ${
                        selectedProject.remainingBudget !== null &&
                        selectedProject.remainingBudget < 0
                          ? "text-rose-600"
                          : "text-zinc-900"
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
                  <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200">
                    <span className="text-[11px] text-zinc-500 block">
                      Utilization
                    </span>
                    <span className="text-sm font-bold text-zinc-900 mt-0.5 block">
                      {selectedProject.budgetUtilizationPercent !== null
                        ? `${selectedProject.budgetUtilizationPercent}%`
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Timeline Snapshot */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">
                  Timeline & Milestones
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200">
                    <span className="text-[11px] text-zinc-500 block">
                      Start Date
                    </span>
                    <span className="text-xs font-medium text-zinc-900 mt-0.5 block">
                      {selectedProject.startDate || "—"}
                    </span>
                  </div>
                  <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200">
                    <span className="text-[11px] text-zinc-500 block">
                      Target Deadline
                    </span>
                    <span className="text-xs font-medium text-zinc-900 mt-0.5 block">
                      {selectedProject.deadline || "—"}
                    </span>
                  </div>
                  <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200">
                    <span className="text-[11px] text-zinc-500 block">
                      Schedule Status
                    </span>
                    <span
                      className={`text-xs font-semibold mt-0.5 block ${
                        selectedProject.isOverdue
                          ? "text-rose-600"
                          : "text-zinc-900"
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
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">
                  Audit Findings & Health Assessment
                </h3>
                <div className="p-4 bg-zinc-50 rounded-xl border border-zinc-200 space-y-2">
                  {selectedProject.riskFactors.map((factor, fIdx) => (
                    <div
                      key={fIdx}
                      className="flex items-start gap-2 text-xs text-zinc-700"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                      <span>{factor}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Attributed Expenses Ledger */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Project-Attributed Expenses (
                    {selectedProject.expenses.length})
                  </h3>
                  <span className="text-[11px] text-zinc-400">
                    Linked via project_id
                  </span>
                </div>

                {selectedProject.expenses.length > 0 ? (
                  <div className="border border-zinc-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-medium">
                        <tr>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2">Category</th>
                          <th className="px-3 py-2">Description</th>
                          <th className="px-3 py-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200">
                        {selectedProject.expenses.map((exp) => (
                          <tr key={exp.id} className="hover:bg-zinc-50">
                            <td className="px-3 py-2 text-zinc-600 whitespace-nowrap">
                              {exp.date || "—"}
                            </td>
                            <td className="px-3 py-2 font-medium text-zinc-900">
                              {exp.category}
                            </td>
                            <td className="px-3 py-2 text-zinc-600 truncate max-w-[180px]">
                              {exp.description || "—"}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-medium text-zinc-900 whitespace-nowrap">
                              {formatCurrency(exp.amount, currencyCode)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-4 bg-zinc-50 rounded-xl border border-zinc-200 text-center text-xs text-zinc-500">
                    No expense records are explicitly linked to this project. General business expenses without a project ID are excluded.
                  </div>
                )}
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-zinc-200 bg-zinc-50/50 flex justify-end">
              <button
                onClick={() => setSelectedProject(null)}
                className="px-4 py-2 bg-zinc-900 text-white rounded-lg text-xs font-medium hover:bg-zinc-800 transition-colors"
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
