"use client"

import React, { useState } from "react"
import Link from "next/link"
import {
  PackageSearch,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ArrowRight,
  Building2,
  Search,
  X,
  Info,
  DollarSign,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Layers,
  HelpCircle,
} from "lucide-react"
import { formatCurrency } from "@/lib/data-utils"
import type { SupplierMetrics, SupplierItem } from "@/lib/business-metrics"
import type { WorkspaceSourceComposition } from "@/lib/provenance"

type SuppliersData = {
  businessName: string
  currencyCode: string
  latestDate: string | null
  datasets: string[]
  metrics: SupplierMetrics
  sourceComposition?: WorkspaceSourceComposition
}

type RiskFilter = "all" | "verified" | "potential" | "low" | "insufficient" | "active"

function RiskBadge({ classification, level }: { classification?: SupplierItem["riskClassification"]; level: SupplierItem["riskLevel"] }) {
  if (classification === "Verified Risk" || (!classification && level === "High")) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300">
        <AlertTriangle size={12} />
        Verified Risk
      </span>
    )
  }
  if (classification === "Potential Risk" || (!classification && level === "Medium")) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
        <AlertTriangle size={12} />
        Potential Risk
      </span>
    )
  }
  if (classification === "Insufficient Evidence") {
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
      Low Risk
    </span>
  )
}

export default function SuppliersView({ data }: { data: SuppliersData }) {
  const { metrics, currencyCode, sourceComposition } = data

  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<RiskFilter>("all")
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierItem | null>(null)

  if (metrics.count === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-zinc-200 shadow-sm text-center">
        <PackageSearch className="w-16 h-16 text-blue-200 mb-6" />
        <h2 className="text-2xl font-light text-zinc-950 mb-2">No supplier data connected yet</h2>
        <p className="text-zinc-500 mb-8 text-center max-w-md">
          Connect your supplier directory, vendor catalogs, or purchase orders to start tracking lead times, reliability, and risk.
        </p>
        <Link
          href="/data-hub"
          className="px-6 py-3 bg-zinc-950 text-white rounded-xl hover:bg-blue-800 transition-colors inline-flex items-center gap-2 font-medium"
        >
          Go to Data Hub <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    )
  }

  const q = search.trim().toLowerCase()

  const filteredSuppliers = (metrics.items || []).filter((s) => {
    const matchesSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      (s.code && s.code.toLowerCase().includes(q)) ||
      (s.contactName && s.contactName.toLowerCase().includes(q)) ||
      (s.location && s.location.toLowerCase().includes(q))

    if (!matchesSearch) return false

    if (filter === "verified") return s.riskClassification === "Verified Risk"
    if (filter === "potential") return s.riskClassification === "Potential Risk"
    if (filter === "low") return s.riskClassification === "Low Risk"
    if (filter === "insufficient") return s.riskClassification === "Insufficient Evidence"
    if (filter === "active") return s.status.toLowerCase() === "active"
    return true
  })

  const sourceBadgeClass =
    sourceComposition?.type === "operational"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : sourceComposition?.type === "hybrid"
      ? "bg-blue-50 text-blue-700 border-blue-200"
      : sourceComposition?.type === "sheets"
      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
      : sourceComposition?.type === "demo"
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : "bg-zinc-100 text-zinc-600 border-zinc-200"

  const verifiedRiskCount = metrics.items.filter((s) => s.riskClassification === "Verified Risk").length
  const potentialRiskCount = metrics.items.filter((s) => s.riskClassification === "Potential Risk").length
  const insufficientCount = metrics.items.filter((s) => s.riskClassification === "Insufficient Evidence").length

  return (
    <div className="space-y-6">
      {/* Source Provenance Badge */}
      {sourceComposition && (
        <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">Registry Source:</span>
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${sourceBadgeClass}`}>
              {sourceComposition.label}
            </span>
          </div>
          <span className="text-xs text-zinc-400">{sourceComposition.detail}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-zinc-50 rounded-lg text-blue-600">
              <Building2 className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold text-blue-600">Total Suppliers</h3>
          </div>
          <p className="text-3xl font-semibold text-zinc-950">{metrics.count}</p>
          <p className="mt-1.5 text-xs text-zinc-500">
            {metrics.activeSupplierCount ?? metrics.count} active in current directory.
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-zinc-50 rounded-lg text-blue-600">
              <DollarSign className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold text-blue-600">Total Procurement Spend</h3>
          </div>
          <p className="text-3xl font-semibold text-zinc-950">
            {metrics.totalProcurementSpend !== null && metrics.totalProcurementSpend !== undefined
              ? formatCurrency(metrics.totalProcurementSpend, currencyCode)
              : "Unavailable"}
          </p>
          <p className="mt-1.5 text-xs text-zinc-500">
            {metrics.totalProcurementSpend
              ? "Aggregated across connected purchase orders."
              : "No purchase volume recorded yet."}
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-zinc-50 rounded-lg text-blue-600">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold text-blue-600">Avg Lead Time</h3>
          </div>
          <p className="text-3xl font-semibold text-zinc-950">
            {metrics.averageLeadTime !== null ? `${metrics.averageLeadTime.toFixed(1)} days` : "Unavailable"}
          </p>
          <p className="mt-1.5 text-xs text-zinc-500">
            {metrics.leadTimeCoveragePercent
              ? `Coverage: ${metrics.leadTimeCoveragePercent}% of suppliers.`
              : "Lead time tracking unavailable."}
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-[#FFF5F5] rounded-lg text-rose-600">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-xs font-semibold text-rose-600">Elevated Risk</h3>
          </div>
          <p className="text-3xl font-semibold text-zinc-950">{metrics.riskyCount}</p>
          <p className="mt-1.5 text-xs text-zinc-500">
            {verifiedRiskCount > 0 ? `${verifiedRiskCount} verified` : "0 verified"} · {potentialRiskCount} potential risk
          </p>
        </div>
      </div>

      {/* Benchmark Transparency Disclosure */}
      <div className="bg-zinc-50 border border-zinc-200 p-4 rounded-2xl text-xs text-zinc-600 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-zinc-800">Deterministic Risk Assessment Methodology</p>
          <p>
            Supplier risk scores are derived strictly from verified operating evidence:
            Registry status keywords (+2), documented late deliveries (+2), lead time &ge; 10 days (+1), reliability &lt; 80% (+1),
            and single-supplier procurement concentration &ge; 40% (+1).
            Suppliers with no recorded purchase orders or performance history are classified as &ldquo;Insufficient Evidence&rdquo; rather than penalized.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
              filter === "all" ? "bg-zinc-950 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
            }`}
          >
            All ({metrics.count})
          </button>
          {verifiedRiskCount > 0 && (
            <button
              onClick={() => setFilter("verified")}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                filter === "verified" ? "bg-rose-600 text-white" : "bg-rose-50 text-rose-700 hover:bg-rose-100"
              }`}
            >
              Verified Risk ({verifiedRiskCount})
            </button>
          )}
          {potentialRiskCount > 0 && (
            <button
              onClick={() => setFilter("potential")}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                filter === "potential" ? "bg-amber-500 text-white" : "bg-amber-50 text-amber-700 hover:bg-amber-100"
              }`}
            >
              Potential Risk ({potentialRiskCount})
            </button>
          )}
          <button
            onClick={() => setFilter("low")}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
              filter === "low" ? "bg-emerald-600 text-white" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            }`}
          >
            Low Risk ({metrics.items.filter((s) => s.riskClassification === "Low Risk").length})
          </button>
          {insufficientCount > 0 && (
            <button
              onClick={() => setFilter("insufficient")}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                filter === "insufficient" ? "bg-zinc-700 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              Insufficient Evidence ({insufficientCount})
            </button>
          )}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={14} />
          <input
            type="text"
            placeholder="Search suppliers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-zinc-200 bg-white text-xs shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
        </div>
      </div>

      {/* Supplier Directory Table */}
      <div className="bg-white rounded-3xl border border-zinc-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-zinc-950">Supplier Directory</h3>
            <p className="text-xs text-zinc-500 mt-0.5">Click any supplier to view detailed procurement history and risk factors.</p>
          </div>
          <span className="text-xs text-zinc-400">
            Showing {filteredSuppliers.length} of {metrics.count} suppliers
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zinc-50 text-zinc-500">
              <tr>
                <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Supplier</th>
                <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Contact</th>
                <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Spend / Volume</th>
                <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Lead Time</th>
                <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">Reliability</th>
                <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-center">Status</th>
                <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-center">Risk Assessment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {filteredSuppliers.map((supplier, idx) => (
                <tr
                  key={supplier.id || `sup-${idx}`}
                  onClick={() => setSelectedSupplier(supplier)}
                  className="hover:bg-zinc-50 cursor-pointer transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="font-medium text-zinc-950">{supplier.name}</div>
                    <div className="flex items-center gap-2 mt-0.5">
                      {supplier.code && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600">
                          {supplier.code}
                        </span>
                      )}
                      {supplier.location && (
                        <span className="text-xs text-zinc-400 flex items-center gap-1">
                          <MapPin size={10} /> {supplier.location}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-6 py-4 text-xs text-zinc-500">
                    {supplier.contactName && <div className="text-zinc-700 font-medium">{supplier.contactName}</div>}
                    {supplier.email && <div className="text-zinc-500 truncate max-w-xs">{supplier.email}</div>}
                    {!supplier.contactName && !supplier.email && <span className="text-zinc-400">—</span>}
                  </td>

                  <td className="px-6 py-4 text-right">
                    <div className="font-medium text-zinc-950">
                      {supplier.totalSpend !== null && supplier.totalSpend !== undefined
                        ? formatCurrency(supplier.totalSpend, currencyCode)
                        : "—"}
                    </div>
                    {supplier.purchaseCount !== undefined && supplier.purchaseCount > 0 && (
                      <div className="text-[11px] text-zinc-400">
                        {supplier.purchaseCount} order{supplier.purchaseCount > 1 ? "s" : ""}
                        {supplier.procurementSharePercent !== null && supplier.procurementSharePercent !== undefined
                          ? ` (${supplier.procurementSharePercent}%)`
                          : ""}
                      </div>
                    )}
                  </td>

                  <td className="px-6 py-4 text-right">
                    <div className="font-medium text-zinc-950">
                      {supplier.leadTime !== null ? `${supplier.leadTime}d` : "—"}
                    </div>
                    {supplier.leadTimeBasis && supplier.leadTimeBasis !== "Unavailable" && (
                      <div className="text-[10px] text-zinc-400 capitalize">{supplier.leadTimeBasis}</div>
                    )}
                  </td>

                  <td className="px-6 py-4 text-right">
                    <div className="font-medium text-zinc-950">
                      {supplier.reliability !== null ? `${supplier.reliability}%` : "—"}
                    </div>
                  </td>

                  <td className="px-6 py-4 text-center">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-700 capitalize">
                      {supplier.status || "Active"}
                    </span>
                  </td>

                  <td className="px-6 py-4 text-center">
                    <RiskBadge classification={supplier.riskClassification} level={supplier.riskLevel} />
                  </td>
                </tr>
              ))}

              {filteredSuppliers.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-zinc-400 text-sm">
                    {search ? `No suppliers matching "${search}"` : "No suppliers match the selected filter."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Slide-over Modal */}
      {selectedSupplier && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-end">
          <div className="bg-white w-full max-w-lg h-full shadow-2xl p-8 flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-zinc-100">
                <div>
                  <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
                    Supplier Intelligence
                  </span>
                  <h3 className="text-2xl font-light text-zinc-950 mt-1">{selectedSupplier.name}</h3>
                </div>
                <button
                  onClick={() => setSelectedSupplier(null)}
                  className="p-2 rounded-full hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Status & Risk overview */}
              <div className="mt-6 flex items-center justify-between p-4 bg-zinc-50 rounded-2xl border border-zinc-100">
                <div>
                  <p className="text-xs text-zinc-500">Risk Assessment</p>
                  <div className="mt-1">
                    <RiskBadge classification={selectedSupplier.riskClassification} level={selectedSupplier.riskLevel} />
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-zinc-500">Deterministic Score</p>
                  <p className="text-lg font-semibold text-zinc-950">{selectedSupplier.riskScore} pts</p>
                </div>
              </div>

              {/* Risk Factors Audit Breakdown */}
              {selectedSupplier.riskFactors && selectedSupplier.riskFactors.length > 0 && (
                <div className="mt-4 p-4 bg-amber-50/60 rounded-2xl border border-amber-100 space-y-2">
                  <p className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
                    <Info size={12} /> Contributing Assessment Factors:
                  </p>
                  <ul className="space-y-1 text-xs text-amber-900/90 pl-4 list-disc">
                    {selectedSupplier.riskFactors.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Operational & Contact Fields */}
              <div className="mt-6 space-y-3">
                <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                  <span className="text-sm text-zinc-500">Supplier Code</span>
                  <span className="text-sm font-medium text-zinc-950 font-mono">
                    {selectedSupplier.code || "Not assigned"}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                  <span className="text-sm text-zinc-500">Operating Status</span>
                  <span className="text-sm font-medium text-zinc-950 capitalize">{selectedSupplier.status}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                  <span className="text-sm text-zinc-500">Location</span>
                  <span className="text-sm font-medium text-zinc-950 flex items-center gap-1">
                    {selectedSupplier.location ? (
                      <>
                        <MapPin size={13} className="text-zinc-400" />
                        {selectedSupplier.location}
                      </>
                    ) : (
                      "Unavailable"
                    )}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                  <span className="text-sm text-zinc-500">Contact Person</span>
                  <span className="text-sm font-medium text-zinc-950">
                    {selectedSupplier.contactName || "Unavailable"}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                  <span className="text-sm text-zinc-500">Email</span>
                  <span className="text-sm font-medium text-zinc-950 flex items-center gap-1">
                    {selectedSupplier.email ? (
                      <>
                        <Mail size={13} className="text-zinc-400" />
                        {selectedSupplier.email}
                      </>
                    ) : (
                      "Unavailable"
                    )}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                  <span className="text-sm text-zinc-500">Phone</span>
                  <span className="text-sm font-medium text-zinc-950 flex items-center gap-1">
                    {selectedSupplier.phone ? (
                      <>
                        <Phone size={13} className="text-zinc-400" />
                        {selectedSupplier.phone}
                      </>
                    ) : (
                      "Unavailable"
                    )}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                  <span className="text-sm text-zinc-500">Lead Time</span>
                  <span className="text-sm font-medium text-zinc-950">
                    {selectedSupplier.leadTime !== null ? `${selectedSupplier.leadTime} days (${selectedSupplier.leadTimeBasis})` : "Unavailable"}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                  <span className="text-sm text-zinc-500">Reliability Rating</span>
                  <span className="text-sm font-medium text-zinc-950">
                    {selectedSupplier.reliability !== null ? `${selectedSupplier.reliability}%` : "Unavailable"}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                  <span className="text-sm text-zinc-500">Total Purchase Volume</span>
                  <span className="text-sm font-medium text-zinc-950">
                    {selectedSupplier.totalSpend !== null && selectedSupplier.totalSpend !== undefined
                      ? formatCurrency(selectedSupplier.totalSpend, currencyCode)
                      : "No purchase volume recorded"}
                  </span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                  <span className="text-sm text-zinc-500">Purchase Orders</span>
                  <span className="text-sm font-medium text-zinc-950">
                    {selectedSupplier.purchaseCount ?? 0} orders
                  </span>
                </div>
                {selectedSupplier.lastPurchaseDate && (
                  <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                    <span className="text-sm text-zinc-500">Latest Purchase Date</span>
                    <span className="text-sm font-medium text-zinc-950 flex items-center gap-1">
                      <Calendar size={13} className="text-zinc-400" />
                      {selectedSupplier.lastPurchaseDate}
                    </span>
                  </div>
                )}
                {selectedSupplier.source && (
                  <div className="flex justify-between items-center pb-2 border-b border-zinc-100">
                    <span className="text-sm text-zinc-500">Data Provenance</span>
                    <span className="text-sm font-medium text-zinc-950 capitalize">{selectedSupplier.source}</span>
                  </div>
                )}
              </div>

              {/* Products Supplied */}
              {selectedSupplier.productsSupplied && selectedSupplier.productsSupplied.length > 0 && (
                <div className="mt-6 pt-4 border-t border-zinc-100">
                  <p className="text-xs font-semibold text-zinc-600 mb-2 flex items-center gap-1.5">
                    <Layers size={13} /> Associated Products ({selectedSupplier.productsSupplied.length}):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedSupplier.productsSupplied.map((prod, i) => (
                      <span key={i} className="text-xs px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-800">
                        {prod}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-8 border-t border-zinc-100">
              <Link
                href="/pos/suppliers"
                className="w-full bg-zinc-950 text-white py-3 rounded-xl font-medium hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2 group"
              >
                Open POS Supplier Manager
                <ArrowRight size={16} className="text-indigo-400 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
