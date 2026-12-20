"use client"

import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { Plus, Search, Filter, X, Trash2, Package, Ban, FileText } from "lucide-react"
import { createPurchase, cancelPurchase, receivePurchase } from "./actions"
import { requestKeyFor, type RequestIntent } from "../request-key"

export type Purchase = {
  id: string
  purchase_number: string
  order_date: string
  expected_date: string | null
  status: string
  payment_status: string
  total_amount: number
  supplier?: { id: string, name: string }
  items: { id: string; product_id: string; quantity_ordered: number; quantity_received: number; unit_cost: number }[]
}

type Product = {
  id: string
  name: string
  sku: string
  barcode: string
  unit_cost: number
  stock_quantity: number
}

type Supplier = {
  id: string
  name: string
}

export default function PurchasesClient({ businessId, purchases, products, suppliers }: { businessId: string, purchases: Purchase[], products: Product[], suppliers: Supplier[] }) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  
  const [supplierId, setSupplierId] = useState("")
  const [expectedDate, setExpectedDate] = useState("")
  const [notes, setNotes] = useState("")
  const [items, setItems] = useState([{ product_id: "", quantity: 1, unit_cost: 0 }])

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [receiving, setReceiving] = useState<Purchase | null>(null)
  const [receiveQuantities, setReceiveQuantities] = useState<Record<string, number>>({})
  const createIntent = useRef<RequestIntent | null>(null)
  const receiveIntent = useRef<RequestIntent | null>(null)

  const filteredPurchases = purchases.filter(p => {
    const matchesSearch = p.purchase_number.toLowerCase().includes(search.toLowerCase()) || 
                          (p.supplier?.name || "").toLowerCase().includes(search.toLowerCase())
    const matchesStatus = statusFilter === "all" || p.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft': return <span className="inline-flex items-center rounded-full bg-status-info-bg px-2.5 py-0.5 text-xs font-medium text-status-info-text">Draft</span>
      case 'ordered': return <span className="inline-flex items-center rounded-full bg-brand-wash px-2.5 py-0.5 text-xs font-medium text-brand-link">Ordered</span>
      case 'partial': return <span className="inline-flex items-center rounded-full bg-status-warning-bg px-2.5 py-0.5 text-xs font-medium text-status-warning-text">Partial</span>
      case 'received': return <span className="inline-flex items-center rounded-full bg-status-success-bg px-2.5 py-0.5 text-xs font-medium text-status-success-text">Received</span>
      case 'cancelled': return <span className="inline-flex items-center rounded-full bg-status-danger-bg px-2.5 py-0.5 text-xs font-medium text-status-danger-text">Cancelled</span>
      default: return <span className="inline-flex items-center rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-text-primary">{status}</span>
    }
  }

  const handleAddItem = () => {
    setItems([...items, { product_id: "", quantity: 1, unit_cost: 0 }])
  }

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  const handleItemChange = (index: number, field: string, value: string | number) => {
    const newItems = [...items]
    if (field === "product_id") {
      const prod = products.find(p => p.id === String(value))
      newItems[index] = { ...newItems[index], product_id: String(value), unit_cost: prod ? prod.unit_cost : 0 }
    } else {
      newItems[index] = { ...newItems[index], [field]: value }
    }
    setItems(newItems)
  }

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading || !supplierId || items.some(i => !i.product_id || i.quantity <= 0)) return
    
    setLoading(true)
    setError(null)
    const payload = {
      supplier_id: supplierId,
      expected_date: expectedDate,
      notes,
      items
    }
    createIntent.current = requestKeyFor(createIntent.current, { businessId, ...payload })
    try {
      const res = await createPurchase(businessId, { ...payload, idempotency_key: createIntent.current.key })
      if (res.success) {
        setIsCreateModalOpen(false)
        setSupplierId("")
        setExpectedDate("")
        setNotes("")
        setItems([{ product_id: "", quantity: 1, unit_cost: 0 }])
        createIntent.current = null
        router.refresh()
      } else {
        setError(res.error || "Purchase creation failed")
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Purchase creation failed. Retry the same request safely.") }
    finally { setLoading(false) }
  }

  const handleCancelPurchase = async (purchaseId: string) => {
    if (loading) return
    if (confirm("Are you sure you want to cancel this purchase?")) {
      setLoading(true)
      setError(null)
      try {
        const res = await cancelPurchase(businessId, purchaseId)
        if (res.success) {
          router.refresh()
        } else {
          setError(res.error || "Cancellation failed")
        }
      } catch (cause) { setError(cause instanceof Error ? cause.message : "Cancellation failed") }
      finally { setLoading(false) }
    }
  }

  const openReceiving = (purchase: Purchase) => {
    setError(null)
    setReceiving(purchase)
    setReceiveQuantities(Object.fromEntries(purchase.items.map(item => [item.product_id, Math.max(0, Number(item.quantity_ordered) - Number(item.quantity_received))])))
  }

  const handleReceive = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!receiving || loading) return
    const payload = receiving.items.map(item => ({ product_id: item.product_id, quantity_received: receiveQuantities[item.product_id] ?? 0, unit_cost: Number(item.unit_cost) })).filter(item => item.quantity_received > 0)
    if (!payload.length || receiving.items.some(item => !Number.isFinite(receiveQuantities[item.product_id]) || receiveQuantities[item.product_id] < 0 || receiveQuantities[item.product_id] > Number(item.quantity_ordered) - Number(item.quantity_received))) {
      setError("Choose at least one quantity within the remaining amount to receive.")
      return
    }
    receiveIntent.current = requestKeyFor(receiveIntent.current, { businessId, purchaseId: receiving.id, items: payload })
    setLoading(true)
    setError(null)
    try {
      const res = await receivePurchase(businessId, receiving.id, payload, receiveIntent.current.key)
      if (!res.success) { setError(res.error || "Receiving failed"); return }
      receiveIntent.current = null
      setReceiving(null)
      router.refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Receiving failed. Retry the same request safely.") }
    finally { setLoading(false) }
  }

  return (
    <div className="space-y-6">
      {error && !isCreateModalOpen && !receiving && <p role="alert" className="rounded-xl border border-status-danger-border bg-status-danger-bg p-4 text-sm text-status-danger-text">{error}</p>}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xs font-medium text-brand-link">Stock-In</h2>
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl mt-1">Purchase Orders</h1>
        </div>
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="inline-flex items-center gap-2 bg-surface-inverse text-text-inverse px-4 py-2.5 rounded-xl hover:bg-brand-action-hover transition-colors active:scale-[0.98]"
        >
          <span title="Create PO"><Plus className="h-4 w-4" /></span>
          New Purchase Order
        </button>
      </div>

      <div className="bg-surface rounded-xl border border-border-default shadow-sm overflow-hidden">
        <div className="p-6 border-b border-border-default flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <span title="Search" className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
              <Search className="h-5 w-5" />
            </span>
            <input
              type="text"
              placeholder="Search by PO number or supplier..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-border-strong rounded-xl focus:border-brand-terracotta focus:ring-1 focus:ring-focus-ring outline-none"
            />
          </div>
          <div className="relative min-w-[200px]">
            <span title="Filter" className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
              <Filter className="h-5 w-5" />
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-border-strong rounded-xl focus:border-brand-terracotta focus:ring-1 focus:ring-focus-ring outline-none appearance-none bg-surface"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="ordered">Ordered</option>
              <option value="partial">Partial</option>
              <option value="received">Received</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-canvas border-b border-border-default text-text-muted">
              <tr>
                <th className="px-6 py-4 font-semibold">PO Number</th>
                <th className="px-6 py-4 font-semibold">Supplier</th>
                <th className="px-6 py-4 font-semibold">Date</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold">Total</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {filteredPurchases.map((purchase) => (
                <tr key={purchase.id} className="hover:bg-canvas/50">
                  <td className="px-6 py-4 font-medium text-text-primary">
                    {purchase.purchase_number}
                  </td>
                  <td className="px-6 py-4 text-text-muted">
                    {purchase.supplier?.name || "Unknown"}
                  </td>
                  <td className="px-6 py-4 text-text-muted">
                    {new Date(purchase.order_date).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4">
                    {getStatusBadge(purchase.status)}
                  </td>
                  <td className="px-6 py-4 font-medium text-text-primary">
                    ₹{purchase.total_amount.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    {['draft', 'ordered', 'partial'].includes(purchase.status) && (
                      <button 
                        title="Receive Items"
                        disabled={loading}
                        onClick={() => openReceiving(purchase)}
                        className="p-2 text-status-success-text hover:bg-status-success-bg/10 rounded-lg transition-colors inline-flex active:scale-[0.98]"
                      >
                        <span title="Receive"><Package className="h-4 w-4" /></span>
                      </button>
                    )}
                    {(purchase.status === 'draft' || purchase.status === 'ordered') && (
                      <button 
                        title="Cancel Purchase"
                        disabled={loading}
                        onClick={() => handleCancelPurchase(purchase.id)}
                        className="p-2 text-status-danger-text hover:bg-status-danger-bg/10 rounded-lg transition-colors inline-flex active:scale-[0.98]"
                      >
                        <span title="Cancel"><Ban className="h-4 w-4" /></span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filteredPurchases.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-text-muted">
                    <div className="flex flex-col items-center justify-center">
                      <span title="Empty"><FileText className="h-10 w-10 text-text-muted mb-3" /></span>
                      <p className="font-medium text-text-primary">No purchase orders found</p>
                      <p className="text-sm mt-1">Try adjusting your filters or create a new one.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-surface rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="p-6 border-b border-border-default flex justify-between items-center bg-canvas">
              <h3 className="text-xl font-semibold text-text-primary">Create Purchase Order</h3>
              <button 
                onClick={() => setIsCreateModalOpen(false)}
                className="text-text-muted hover:text-text-primary transition-colors p-1"
              >
                <span title="Close"><X className="h-5 w-5" /></span>
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              {error && <p role="alert" className="mb-4 text-sm text-status-danger-text">{error}</p>}
              <form id="create-po-form" onSubmit={handleCreateSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-text-primary mb-2">Supplier *</label>
                    <select
                      required
                      value={supplierId}
                      onChange={(e) => setSupplierId(e.target.value)}
                      className="w-full px-4 py-2 border border-border-strong rounded-xl focus:border-brand-terracotta focus:ring-1 focus:ring-focus-ring outline-none bg-surface"
                    >
                      <option value="">Select a supplier</option>
                      {suppliers.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-text-primary mb-2">Expected Date</label>
                    <input
                      type="date"
                      value={expectedDate}
                      onChange={(e) => setExpectedDate(e.target.value)}
                      className="w-full px-4 py-2 border border-border-strong rounded-xl focus:border-brand-terracotta focus:ring-1 focus:ring-focus-ring outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-primary mb-2">Notes</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    className="w-full px-4 py-2 border border-border-strong rounded-xl focus:border-brand-terracotta focus:ring-1 focus:ring-focus-ring outline-none resize-none"
                    placeholder="Optional notes for this purchase..."
                  />
                </div>

                <div className="mt-8">
                  <div className="flex justify-between items-center mb-4">
                    <h4 className="text-lg font-semibold text-text-primary">Order Items</h4>
                    <button
                      type="button"
                      onClick={handleAddItem}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-link hover:text-brand-link"
                    >
                      <span title="Add"><Plus className="h-4 w-4" /></span>
                      Add Item
                    </button>
                  </div>
                  
                  <div className="space-y-3">
                    {items.map((item, index) => (
                      <div key={index} className="flex gap-3 items-end p-4 bg-canvas rounded-xl border border-border-default">
                        <div className="flex-1">
                          <label className="block text-xs font-medium text-text-muted mb-1">Product *</label>
                          <select
                            required
                            value={item.product_id}
                            onChange={(e) => handleItemChange(index, "product_id", e.target.value)}
                            className="w-full px-3 py-2 border border-border-strong rounded-lg focus:border-brand-terracotta focus:ring-1 focus:ring-focus-ring outline-none bg-surface text-sm"
                          >
                            <option value="">Select product</option>
                            {products.map(p => (
                              <option key={p.id} value={p.id}>{p.name} (Stock: {p.stock_quantity})</option>
                            ))}
                          </select>
                        </div>
                        <div className="w-24">
                          <label className="block text-xs font-medium text-text-muted mb-1">Quantity *</label>
                          <input
                            type="number"
                            required
                            min="0.001"
                            step="0.001"
                            value={item.quantity}
                            onChange={(e) => handleItemChange(index, "quantity", Number(e.target.value))}
                            className="w-full px-3 py-2 border border-border-strong rounded-lg focus:border-brand-terracotta focus:ring-1 focus:ring-focus-ring outline-none text-sm"
                          />
                        </div>
                        <div className="w-32">
                          <label className="block text-xs font-medium text-text-muted mb-1">Unit Cost (₹) *</label>
                          <input
                            type="number"
                            required
                            min="0"
                            step="0.01"
                            value={item.unit_cost}
                            onChange={(e) => handleItemChange(index, "unit_cost", parseFloat(e.target.value) || 0)}
                            className="w-full px-3 py-2 border border-border-strong rounded-lg focus:border-brand-terracotta focus:ring-1 focus:ring-focus-ring outline-none text-sm"
                          />
                        </div>
                        <div className="w-28 bg-surface px-3 py-2 border border-border-default rounded-lg text-sm font-medium text-text-primary flex items-center h-[38px]">
                          ₹{(item.quantity * item.unit_cost).toFixed(2)}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(index)}
                          disabled={items.length === 1}
                          className="p-2 text-text-muted hover:text-status-danger-text disabled:opacity-30 transition-colors h-[38px] flex items-center justify-center"
                        >
                          <span title="Remove"><Trash2 className="h-5 w-5" /></span>
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 flex justify-end">
                    <div className="bg-canvas px-6 py-4 rounded-xl border border-border-default flex items-center gap-4">
                      <span className="text-text-muted font-medium">Total Amount:</span>
                      <span className="text-2xl font-semibold text-text-primary">
                        ₹{items.reduce((sum, item) => sum + (item.quantity * item.unit_cost), 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </form>
            </div>
            
            <div className="p-6 border-t border-border-default bg-canvas flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-5 py-2.5 text-text-muted font-medium hover:text-text-primary transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="create-po-form"
                disabled={loading}
                className="bg-surface-inverse text-text-inverse px-6 py-2.5 rounded-xl font-medium hover:bg-brand-action-hover transition-colors disabled:opacity-70 flex items-center gap-2 active:scale-[0.98]"
              >
                {loading ? "Creating..." : "Create Purchase Order"}
              </button>
            </div>
          </div>
        </div>
      )}
      {receiving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <form onSubmit={handleReceive} className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-surface p-6 shadow-2xl space-y-4">
            <h3 className="text-xl font-semibold">Receive {receiving.purchase_number}</h3>
            <p className="text-sm text-text-muted">Enter the quantities received now. Leave zero for items still outstanding.</p>
            {error && <p role="alert" className="text-sm text-status-danger-text">{error}</p>}
            {receiving.items.map(item => {
              const remaining = Math.max(0, Number(item.quantity_ordered) - Number(item.quantity_received))
              const name = products.find(product => product.id === item.product_id)?.name || item.product_id
              return <label key={item.id} className="flex items-center justify-between gap-3 text-sm">
                <span>{name}<span className="block text-xs text-text-muted">{remaining} outstanding · ₹{Number(item.unit_cost).toFixed(2)} per unit</span></span>
                <input aria-label={`Receive quantity for ${name}`} type="number" min="0" max={remaining} step="0.001" disabled={loading || remaining === 0} value={receiveQuantities[item.product_id] ?? 0} onChange={e => setReceiveQuantities(prev => ({ ...prev, [item.product_id]: Number(e.target.value) }))} className="w-24 rounded-lg border border-border-strong p-2" />
              </label>
            })}
            <div className="flex justify-end gap-3">
              <button type="button" disabled={loading} onClick={() => setReceiving(null)} className="rounded-xl border border-border-strong px-4 py-2">Cancel</button>
              <button type="submit" disabled={loading} className="rounded-xl bg-surface-inverse px-4 py-2 text-text-inverse disabled:opacity-50">{loading ? "Receiving..." : "Confirm Receiving"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
