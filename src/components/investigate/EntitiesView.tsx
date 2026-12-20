"use client"

import { useState } from "react"
import Link from "next/link"
import Breadcrumbs from "@/components/layout/Breadcrumbs"
import { formatCurrency } from "@/lib/data-utils"
import {
  Search,
  ArrowRight,
  Package,
  Users,
  Truck,
  BookOpen,
  AlertCircle,
  Info,
} from "lucide-react"
import type { CustomerItem, ProductItem, SupplierItem } from "@/lib/business-metrics"

type DirectEntity = {
  id: string
  type: string
  name: string
  code: string | null
  email: string | null
  phone: string | null
  location: string | null
  createdAt: string
}

type EntitiesData = {
  businessName: string
  currencyCode: string
  latestDate: string | null
  datasets: string[]
  customers: CustomerItem[]
  totalCustomerCount: number
  products: ProductItem[]
  totalProductCount: number
  suppliers: SupplierItem[]
  directEntities: DirectEntity[]
  directEntitiesTotal: number
  directEntitiesLimit: number
  directEntitiesError: string | null
}

type ActiveTab = "all" | "customers" | "products" | "suppliers" | "directory"

type SelectedEntity =
  | (CustomerItem & { entityKind: "Customer" })
  | (ProductItem & { entityKind: "Product" })
  | (SupplierItem & { entityKind: "Supplier" })
  | (DirectEntity & { entityKind: "Directory" })
  | null

function RiskBadge({ level }: { level: "High" | "Medium" | "Low" | "Insufficient Evidence" }) {
  const cls =
    level === "High"
      ? "bg-status-danger-bg text-status-danger-text border border-status-danger-border"
      : level === "Medium"
      ? "bg-status-warning-bg text-status-warning-text border border-status-warning-border"
      : level === "Insufficient Evidence"
      ? "bg-surface-subtle text-text-secondary border border-border-default"
      : "bg-status-success-bg text-status-success-text border border-status-success-border"
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${cls}`}>
      {level}
    </span>
  )
}

function PartialNotice({ showing, total, noun }: { showing: number; total: number; noun: string }) {
  if (showing >= total) return null
  return (
    <div className="flex items-center gap-2 px-4 py-2 bg-brand-wash border border-status-info-border rounded-xl text-xs text-brand-link">
      <Info size={13} className="shrink-0" />
      Showing top {showing} of {total} {noun}. All records are used for calculations.
    </div>
  )
}

export default function EntitiesView(props: EntitiesData) {
  const [tab, setTab] = useState<ActiveTab>("all")
  const [search, setSearch] = useState("")
  const [selectedEntity, setSelectedEntity] = useState<SelectedEntity>(null)

  const q = search.toLowerCase()

  const filteredCustomers = props.customers.filter((c) => c.name.toLowerCase().includes(q))
  const filteredProducts = props.products.filter((p) => p.name.toLowerCase().includes(q))
  const filteredSuppliers = props.suppliers.filter((s) => s.name.toLowerCase().includes(q))
  const filteredDirectory = props.directEntities.filter(
    (e) =>
      e.name.toLowerCase().includes(q) ||
      (e.type && e.type.toLowerCase().includes(q)) ||
      (e.location && e.location.toLowerCase().includes(q))
  )

  const totalInView =
    props.customers.length +
    props.products.length +
    props.suppliers.length +
    props.directEntities.length

  const hasAnyData = totalInView > 0 || props.directEntitiesTotal > 0

  if (!hasAnyData) {
    return (
      <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <Breadcrumbs
          items={[
            { label: "Overview", href: "/dashboard" },
            { label: "Investigate", href: "/autopsy" },
            { label: "Entity Intelligence" },
          ]}
        />
        <div className="mt-12 flex flex-col items-center justify-center min-h-[50vh] text-center">
          <Users size={48} className="text-status-info-text mb-6" />
          <h2 className="text-2xl font-light text-text-primary mb-2">No entity data connected yet</h2>
          <p className="text-text-muted mb-8">
            Connect your customer or product datasets, or add supplier records, to view entity intelligence.
          </p>
          <Link
            href="/data-hub"
            className="bg-surface-inverse text-text-inverse px-6 py-3 rounded-xl hover:bg-brand-action-hover transition-colors"
          >
            Go to Data Hub
          </Link>
        </div>
      </div>
    )
  }

  const showCustomersTab = tab === "all" || tab === "customers"
  const showProductsTab = tab === "all" || tab === "products"
  const showSuppliersTab = tab === "all" || tab === "suppliers"
  const showDirectoryTab = tab === "all" || tab === "directory"

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-8">
      {/* Header */}
      <div>
        <Breadcrumbs
          items={[
            { label: "Overview", href: "/dashboard" },
            { label: "Investigate", href: "/autopsy" },
            { label: "Entity Intelligence" },
          ]}
        />
        <div className="mt-4 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-status-info-bg animate-pulse" />
              <p className="text-xs font-semibold uppercase tracking-wider text-status-info-text">
                Accounts &amp; Catalogue
              </p>
            </div>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-text-primary sm:text-4xl">
              Entity Intelligence
            </h1>
            <p className="mt-1.5 text-sm text-text-muted">
              Intelligence into customers, products, suppliers, and registered entities for{" "}
              <span className="font-semibold text-text-primary">{props.businessName}</span>.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" size={16} />
              <input
                type="text"
                placeholder="Search entities..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 pr-4 py-2.5 rounded-xl border border-border-default bg-surface shadow-sm focus:outline-none focus:ring-2 focus:ring-focus-ring text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border-default pb-4">
        <button
          onClick={() => setTab("all")}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
            tab === "all" ? "bg-surface-inverse text-text-inverse" : "bg-canvas text-text-muted hover:bg-surface-subtle"
          }`}
        >
          All ({totalInView})
        </button>
        {props.customers.length > 0 && (
          <button
            onClick={() => setTab("customers")}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center gap-2 ${
              tab === "customers" ? "bg-surface-inverse text-text-inverse" : "bg-canvas text-text-muted hover:bg-surface-subtle"
            }`}
          >
            <Users size={14} /> Customers ({props.customers.length}
            {props.totalCustomerCount > props.customers.length ? ` of ${props.totalCustomerCount}` : ""})
          </button>
        )}
        {props.products.length > 0 && (
          <button
            onClick={() => setTab("products")}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center gap-2 ${
              tab === "products" ? "bg-surface-inverse text-text-inverse" : "bg-canvas text-text-muted hover:bg-surface-subtle"
            }`}
          >
            <Package size={14} /> Products ({props.products.length}
            {props.totalProductCount > props.products.length ? ` of ${props.totalProductCount}` : ""})
          </button>
        )}
        {props.suppliers.length > 0 && (
          <button
            onClick={() => setTab("suppliers")}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center gap-2 ${
              tab === "suppliers" ? "bg-surface-inverse text-text-inverse" : "bg-canvas text-text-muted hover:bg-surface-subtle"
            }`}
          >
            <Truck size={14} /> Suppliers ({props.suppliers.length})
          </button>
        )}
        {(props.directEntities.length > 0 || props.directEntitiesTotal > 0) && (
          <button
            onClick={() => setTab("directory")}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center gap-2 ${
              tab === "directory" ? "bg-surface-inverse text-text-inverse" : "bg-canvas text-text-muted hover:bg-surface-subtle"
            }`}
          >
            <BookOpen size={14} /> Directory ({props.directEntitiesTotal})
          </button>
        )}
      </div>

      {/* Partial notices */}
      <div className="space-y-2">
        {(tab === "all" || tab === "customers") && (
          <PartialNotice
            showing={props.customers.length}
            total={props.totalCustomerCount}
            noun="customers"
          />
        )}
        {(tab === "all" || tab === "products") && (
          <PartialNotice
            showing={props.products.length}
            total={props.totalProductCount}
            noun="products"
          />
        )}
        {(tab === "all" || tab === "directory") &&
          props.directEntities.length < props.directEntitiesTotal && (
            <PartialNotice
              showing={props.directEntities.length}
              total={props.directEntitiesTotal}
              noun="directory entries"
            />
          )}
        {props.directEntitiesError && (
          <div className="flex items-center gap-2 px-4 py-2 bg-status-danger-bg border border-status-danger-border rounded-xl text-xs text-status-danger-text">
            <AlertCircle size={13} className="shrink-0" />
            Directory records unavailable: {props.directEntitiesError}
          </div>
        )}
      </div>

      <div className="flex gap-8 items-start">
        {/* List Panel */}
        <div className="flex-1 bg-surface rounded-3xl border border-border-default shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-canvas text-text-muted">
                <tr>
                  <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Name</th>
                  <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em]">Type</th>
                  <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">
                    Revenue / Value
                  </th>
                  <th className="px-6 py-4 font-medium uppercase text-[10px] tracking-[0.18em] text-right">
                    Orders / Risk
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* Customers */}
                {showCustomersTab &&
                  filteredCustomers.map((c) => (
                    <tr
                      key={`c-${c.id}`}
                      onClick={() => setSelectedEntity({ ...c, entityKind: "Customer" })}
                      className="border-b border-border-default hover:bg-canvas cursor-pointer transition-colors"
                    >
                      <td className="px-6 py-4 text-text-primary font-medium">{c.name}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-status-info-bg text-status-info-text text-[11px] font-medium border border-status-info-border">
                          <Users size={10} /> Customer
                        </span>
                      </td>
                      <td className="px-6 py-4 text-text-primary text-right">
                        {formatCurrency(c.revenue, props.currencyCode)}
                      </td>
                      <td className="px-6 py-4 text-text-muted text-right">{c.orders}</td>
                    </tr>
                  ))}

                {/* Products */}
                {showProductsTab &&
                  filteredProducts.map((p) => (
                    <tr
                      key={`p-${p.id}`}
                      onClick={() => setSelectedEntity({ ...p, entityKind: "Product" })}
                      className="border-b border-border-default hover:bg-canvas cursor-pointer transition-colors"
                    >
                      <td className="px-6 py-4 text-text-primary font-medium">{p.name}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-wash text-brand-link text-[11px] font-medium border border-status-info-border">
                          <Package size={10} /> Product
                        </span>
                      </td>
                      <td className="px-6 py-4 text-text-primary text-right">
                        {formatCurrency(p.revenue, props.currencyCode)}
                      </td>
                      <td className="px-6 py-4 text-text-muted text-right">{p.orders}</td>
                    </tr>
                  ))}

                {/* Suppliers */}
                {showSuppliersTab &&
                  filteredSuppliers.map((s, i) => (
                    <tr
                      key={`s-${i}`}
                      onClick={() => setSelectedEntity({ ...s, entityKind: "Supplier" })}
                      className="border-b border-border-default hover:bg-canvas cursor-pointer transition-colors"
                    >
                      <td className="px-6 py-4 text-text-primary font-medium">{s.name}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-status-info-bg text-status-info-text text-[11px] font-medium border border-status-info-border">
                          <Truck size={10} /> Supplier
                        </span>
                      </td>
                      <td className="px-6 py-4 text-text-muted text-right">
                        {s.leadTime !== null ? `${s.leadTime}d lead` : "—"}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <RiskBadge level={s.riskLevel} />
                      </td>
                    </tr>
                  ))}

                {/* Directory entries */}
                {showDirectoryTab &&
                  filteredDirectory.map((e) => (
                    <tr
                      key={`d-${e.id}`}
                      onClick={() => setSelectedEntity({ ...e, entityKind: "Directory" })}
                      className="border-b border-border-default hover:bg-canvas cursor-pointer transition-colors"
                    >
                      <td className="px-6 py-4 text-text-primary font-medium">{e.name}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-subtle text-text-secondary text-[11px] font-medium border border-border-default capitalize">
                          <BookOpen size={10} /> {e.type}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-text-muted text-right">{e.location ?? "—"}</td>
                      <td className="px-6 py-4 text-text-muted text-right">{e.code ?? "—"}</td>
                    </tr>
                  ))}

                {/* Empty state for filtered search */}
                {filteredCustomers.length === 0 &&
                  filteredProducts.length === 0 &&
                  filteredSuppliers.length === 0 &&
                  filteredDirectory.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-6 py-10 text-center text-text-muted text-sm">
                        {search
                          ? `No entities matching "${search}"`
                          : "No entity records available for this view."}
                      </td>
                    </tr>
                  )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail Panel */}
        {selectedEntity && (
          <div className="w-1/3 min-w-[300px] bg-surface rounded-3xl border border-border-default shadow-sm p-8 sticky top-8">
            <p className="text-xs font-semibold text-brand-link mb-2">{selectedEntity.entityKind}</p>
            <h3 className="text-2xl font-light text-text-primary mb-6">{selectedEntity.name}</h3>

            <div className="space-y-3 mb-8">
              {selectedEntity.entityKind === "Customer" && (
                <>
                  <DetailRow label="Total Revenue" value={formatCurrency(selectedEntity.revenue, props.currencyCode)} />
                  <DetailRow label="Total Orders" value={String(selectedEntity.orders)} />
                  <DetailRow label="Total Units" value={String(selectedEntity.units)} />
                  <DetailRow label="AOV" value={formatCurrency(selectedEntity.averageOrderValue, props.currencyCode)} />
                  <DetailRow label="Revenue Share" value={`${selectedEntity.share.toFixed(1)}%`} />
                </>
              )}

              {selectedEntity.entityKind === "Product" && (
                <>
                  <DetailRow label="Total Revenue" value={formatCurrency(selectedEntity.revenue, props.currencyCode)} />
                  <DetailRow label="Orders" value={String(selectedEntity.orders)} />
                  <DetailRow label="Units Sold" value={String(selectedEntity.units)} />
                  <DetailRow label="Revenue Share" value={`${selectedEntity.share.toFixed(1)}%`} />
                  {selectedEntity.category && (
                    <DetailRow label="Category" value={selectedEntity.category} />
                  )}
                </>
              )}

              {selectedEntity.entityKind === "Supplier" && (
                <>
                  <DetailRow
                    label="Lead Time"
                    value={selectedEntity.leadTime !== null ? `${selectedEntity.leadTime} days` : "Not available"}
                  />
                  <DetailRow
                    label="Reliability"
                    value={selectedEntity.reliability !== null ? `${selectedEntity.reliability}%` : "Not available"}
                  />
                  <DetailRow label="Status" value={selectedEntity.status || "Unknown"} />
                  <DetailRow label="Risk Level" value={selectedEntity.riskLevel} />
                  <p className="text-[11px] text-text-muted pt-2 border-t border-border-subtle">
                    Risk score based on lead time and reliability data available in connected datasets.
                    Threshold: lead time ≥ 10 days or reliability &lt; 80%.
                  </p>
                </>
              )}

              {selectedEntity.entityKind === "Directory" && (
                <>
                  <DetailRow label="Type" value={selectedEntity.type} />
                  {selectedEntity.code && <DetailRow label="Code" value={selectedEntity.code} />}
                  {selectedEntity.email && <DetailRow label="Email" value={selectedEntity.email} />}
                  {selectedEntity.phone && <DetailRow label="Phone" value={selectedEntity.phone} />}
                  {selectedEntity.location && <DetailRow label="Location" value={selectedEntity.location} />}
                  <DetailRow
                    label="Added"
                    value={new Date(selectedEntity.createdAt).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  />
                </>
              )}
            </div>

            <Link
              href={
                selectedEntity.entityKind === "Customer"
                  ? "/customers"
                  : selectedEntity.entityKind === "Supplier"
                  ? "/suppliers"
                  : selectedEntity.entityKind === "Product"
                  ? "/products"
                  : "/entities"
              }
              className="w-full bg-canvas text-text-primary py-3 rounded-xl font-medium hover:bg-surface-subtle transition-colors flex items-center justify-center gap-2 group"
            >
              Investigate {selectedEntity.entityKind}s{" "}
              <ArrowRight size={16} className="text-brand-link group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center pb-2 border-b border-border-subtle">
      <span className="text-text-muted text-sm">{label}</span>
      <span className="text-text-primary font-medium text-sm">{value}</span>
    </div>
  )
}
