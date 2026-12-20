"use client"

import { useState, useTransition, useMemo, useRef } from "react"
import { useRouter } from "next/navigation"
import { Search, Calendar, Printer, X, ShoppingBag, RotateCcw, Loader2, AlertCircle, CheckCircle, CreditCard } from "lucide-react"
import { processReturn } from "./actions"
import ReceiptTemplate from "@/components/shared/ReceiptTemplate"
import { requestKeyFor, type RequestIntent } from "../request-key"

type OrderItem = {
  id: string
  product_name_snapshot: string
  sku_snapshot: string | null
  quantity: number
  returned_quantity: number
  unit_price: number
  discount: number
  tax: number
  total_amount: number
}

export type Order = {
  id: string
  order_number: string
  status: string
  order_date: string
  created_at: string
  subtotal: number
  discount: number
  tax_amount: number
  total_amount: number
  payment_method: string | null
  payment_status: string
  customer: { id: string; name: string; phone: string | null; email: string | null } | null
  items: OrderItem[]
}

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  confirmed: { bg: "bg-status-success-bg", text: "text-status-success-text", label: "Completed" },
  completed: { bg: "bg-status-success-bg", text: "text-status-success-text", label: "Completed" },
  returned: { bg: "bg-status-danger-bg", text: "text-status-danger-text", label: "Returned" },
  draft: { bg: "bg-surface-subtle", text: "text-brand-link", label: "Draft" },
}

export default function OrdersClient({ orders, businessId, businessName }: {
  orders: Order[]
  businessId: string
  businessName: string
}) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [paymentMethod, setPaymentMethod] = useState("all")

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [confirmReturn, setConfirmReturn] = useState<Order | null>(null)
  const [isPending, startTransition] = useTransition()
  const [returnResult, setReturnResult] = useState<{ success: boolean; message: string } | null>(null)
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({})
  const [returnReason, setReturnReason] = useState("")
  const returnIntent = useRef<RequestIntent | null>(null)

  const uniquePaymentMethods = useMemo(() => {
    const methods = new Set(orders.map(o => o.payment_method).filter(Boolean))
    return Array.from(methods) as string[]
  }, [orders])

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      const searchMatch = o.order_number.toLowerCase().includes(search.toLowerCase()) || 
        (o.customer?.name?.toLowerCase().includes(search.toLowerCase()))
      
      let dateMatch = true
      if (startDate) {
        const oDate = new Date(o.created_at)
        const sDate = new Date(startDate)
        sDate.setHours(0, 0, 0, 0)
        if (oDate < sDate) dateMatch = false
      }
      if (endDate) {
        const oDate = new Date(o.created_at)
        const eDate = new Date(endDate)
        eDate.setHours(23, 59, 59, 999)
        if (oDate > eDate) dateMatch = false
      }

      let payMatch = true
      if (paymentMethod !== "all") {
        if ((o.payment_method || "").toLowerCase() !== paymentMethod.toLowerCase()) {
          payMatch = false
        }
      }

      return searchMatch && dateMatch && payMatch
    })
  }, [orders, search, startDate, endDate, paymentMethod])

  const handlePrint = () => {
    window.print()
  }

  const handleReturn = (order: Order) => {
    setSelectedOrder(null)
    setReturnResult(null)
    setReturnReason("")
    setReturnQuantities(Object.fromEntries(order.items.map(item => [item.id, Math.max(0, Number(item.quantity) - Number(item.returned_quantity))])))
    setConfirmReturn(order)
  }

  const confirmProcessReturn = () => {
    if (!confirmReturn || isPending) return
    const items = confirmReturn.items.map(item => ({ order_item_id: item.id, quantity: returnQuantities[item.id] ?? 0 })).filter(item => item.quantity > 0)
    if (!items.length || confirmReturn.items.some(item => !Number.isFinite(returnQuantities[item.id]) || returnQuantities[item.id] < 0 || returnQuantities[item.id] > Number(item.quantity) - Number(item.returned_quantity))) {
      setReturnResult({ success: false, message: "Choose at least one quantity within the remaining returnable amount." })
      return
    }
    const reason = returnReason.trim() || "Customer return"
    returnIntent.current = requestKeyFor(returnIntent.current, { businessId, orderId: confirmReturn.id, reason, items })
    const key = returnIntent.current.key
    startTransition(async () => {
      try {
        const res = await processReturn(businessId, confirmReturn.id, reason, key, items)
        if (res.success) {
          setReturnResult({ success: true, message: `Return processed. Stock re-credited.` })
          setConfirmReturn(null)
          returnIntent.current = null
          router.refresh()
        } else {
          setReturnResult({ success: false, message: res.error || "Return failed" })
        }
      } catch (cause) {
        setReturnResult({ success: false, message: cause instanceof Error ? cause.message : "Return failed. Retry the same request safely." })
      }
    })
  }

  const statusStyle = (status: string) => STATUS_STYLES[status] || STATUS_STYLES["draft"]

  // Build receipt data
  const receiptData = selectedOrder ? {
    businessName,
    orderNumber: selectedOrder.order_number,
    orderDate: new Date(selectedOrder.created_at).toLocaleString(),
    customerName: selectedOrder.customer?.name || undefined,
    items: selectedOrder.items.map(item => ({
      name: item.product_name_snapshot,
      quantity: item.quantity,
      price: Number(item.unit_price),
      tax: Number(item.tax),
      total: Number(item.total_amount)
    })),
    subtotal: Number(selectedOrder.subtotal),
    discount: Number(selectedOrder.discount),
    tax: Number(selectedOrder.tax_amount),
    total: Number(selectedOrder.total_amount),
    paymentMethod: selectedOrder.payment_method || "Unknown",
    paymentStatus: selectedOrder.payment_status
  } : null

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-brand-link">Operations</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-text-primary sm:text-4xl">Order History</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-text-muted">View past transactions, reprint receipts, and process returns.</p>
        </div>
      </div>

      {returnResult && (
        <div className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-sm ${returnResult.success ? "border-status-success-border/20 bg-status-success-bg text-status-success-text" : "border-status-danger-border/20 bg-status-danger-bg text-status-danger-text"}`}>
          <div className="flex items-center gap-2">
            {returnResult.success ? <CheckCircle className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {returnResult.message}
          </div>
          <button onClick={() => setReturnResult(null)}><X className="h-4 w-4" /></button>
        </div>
      )}

      {/* Filters Section */}
      <div className="flex flex-col gap-4 bg-surface p-4 rounded-2xl border border-border-default shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <input 
              type="text"
              placeholder="Search by order or customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-canvas border border-border-default rounded-xl focus:ring-2 focus:ring-focus-ring/20 text-sm text-text-primary placeholder-zinc-400 outline-none transition-all"
            />
          </div>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <input 
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-canvas border border-border-default rounded-xl focus:ring-2 focus:ring-focus-ring/20 text-sm text-text-primary outline-none transition-all"
              title="Start Date"
            />
          </div>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <input 
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-canvas border border-border-default rounded-xl focus:ring-2 focus:ring-focus-ring/20 text-sm text-text-primary outline-none transition-all"
              title="End Date"
            />
          </div>
          <div className="relative">
            <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-canvas border border-border-default rounded-xl focus:ring-2 focus:ring-focus-ring/20 text-sm text-text-primary outline-none transition-all appearance-none"
            >
              <option value="all">All Payment Methods</option>
              {uniquePaymentMethods.map(pm => (
                <option key={pm} value={pm}>{pm}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border-default shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-canvas border-b border-border-default">
              <tr>
                <th className="px-6 py-4 font-semibold text-text-muted">Order No.</th>
                <th className="px-6 py-4 font-semibold text-text-muted">Date & Time</th>
                <th className="px-6 py-4 font-semibold text-text-muted">Customer</th>
                <th className="px-6 py-4 font-semibold text-text-muted text-right">Total</th>
                <th className="px-6 py-4 font-semibold text-text-muted">Payment</th>
                <th className="px-6 py-4 font-semibold text-text-muted">Status</th>
                <th className="px-6 py-4 font-semibold text-text-muted"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-text-muted">
                    <ShoppingBag className="mx-auto h-8 w-8 text-status-info-text mb-3" />
                    <p className="font-medium text-text-primary">No orders found</p>
                  </td>
                </tr>
              ) : (
                filteredOrders.map(o => {
                  const style = statusStyle(o.status)
                  return (
                    <tr key={o.id} className="hover:bg-canvas/50 transition-colors">
                      <td className="px-6 py-4 font-medium text-text-primary">{o.order_number}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-text-muted" />
                          <span>{new Date(o.created_at).toLocaleDateString()}</span>
                          <span className="text-xs text-text-muted ml-1">{new Date(o.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {o.customer ? (
                          <div>
                            <p className="font-medium text-text-primary">{o.customer.name}</p>
                            {o.customer.phone && <p className="text-xs text-text-muted">{o.customer.phone}</p>}
                          </div>
                        ) : (
                          <span className="text-text-muted italic">Walk-in</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-text-primary">
                        ₹{Number(o.total_amount).toLocaleString()}
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-text-primary">{o.payment_method || "—"}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider ${style.bg} ${style.text}`}>
                          {style.label}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => setSelectedOrder(o)} 
                            className="text-brand-link hover:text-brand-link text-xs font-medium px-3 py-1.5 rounded-lg hover:bg-surface-subtle transition-colors border border-transparent hover:border-border-default"
                          >
                            View Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Spacious Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface-inverse/30 backdrop-blur-sm print:hidden overflow-y-auto">
          <div className="bg-surface rounded-xl shadow-2xl w-full max-w-4xl overflow-hidden border border-border-default max-h-[90vh] flex flex-col my-auto">
            <div className="px-6 py-5 border-b border-border-default bg-canvas/50 flex items-center justify-between sticky top-0 z-10">
              <div>
                <h2 className="text-xl font-bold text-text-primary">Order Details</h2>
                <p className="text-sm text-text-muted mt-1">Order #{selectedOrder.order_number}</p>
              </div>
              <div className="flex gap-2">
                {["confirmed", "completed"].includes(selectedOrder.status) && (
                  <button onClick={() => handleReturn(selectedOrder)} className="px-4 py-2 text-sm font-medium text-status-danger-text bg-status-danger-bg rounded-xl hover:bg-status-danger-bg flex items-center gap-2 transition-colors">
                    <RotateCcw className="w-4 h-4" /> Process Return
                  </button>
                )}
                <button onClick={handlePrint} className="px-4 py-2 text-sm font-medium text-brand-link bg-surface-subtle rounded-xl hover:bg-status-neutral-bg flex items-center gap-2 transition-colors" title="Print Receipt">
                  <Printer className="w-4 h-4" /> Print Receipt
                </button>
                <button onClick={() => setSelectedOrder(null)} className="p-2 text-text-muted hover:bg-surface-subtle rounded-xl transition-colors bg-surface border border-border-default">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <div className="p-6 overflow-y-auto bg-surface flex flex-col md:flex-row gap-8">
              {/* Left Column: Items */}
              <div className="flex-1 space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-text-primary mb-4">Items Purchased</h3>
                  <div className="space-y-4">
                    {selectedOrder.items.map(item => (
                      <div key={item.id} className="flex justify-between items-start p-4 rounded-xl border border-border-default bg-canvas/50">
                        <div>
                          <p className="font-semibold text-text-primary text-base">{item.product_name_snapshot}</p>
                          {item.sku_snapshot && <p className="text-sm text-text-muted mt-0.5">SKU: {item.sku_snapshot}</p>}
                          <div className="flex items-center gap-4 mt-2 text-sm text-text-muted">
                            <span>Qty: {item.quantity}</span>
                            {Number(item.returned_quantity) > 0 && <span>Returned: {item.returned_quantity}</span>}
                            <span>Rate: ₹{Number(item.unit_price).toLocaleString()}</span>
                            {Number(item.discount) > 0 && <span className="text-status-success-text">Discount: -₹{Number(item.discount).toLocaleString()}</span>}
                            {Number(item.tax) > 0 && <span>Tax: ₹{Number(item.tax).toLocaleString()}</span>}
                          </div>
                        </div>
                        <p className="font-bold text-text-primary text-lg">₹{Number(item.total_amount).toLocaleString()}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Order Summary */}
              <div className="w-full md:w-80 flex-shrink-0 space-y-6">
                <div className="p-5 rounded-2xl bg-canvas border border-border-default">
                  <h3 className="text-sm font-semibold text-text-primary uppercase tracking-wider mb-4">Order Summary</h3>
                  
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between text-text-muted">
                      <span>Subtotal</span>
                      <span className="font-medium text-text-primary">₹{Number(selectedOrder.subtotal).toLocaleString()}</span>
                    </div>
                    {Number(selectedOrder.tax_amount) > 0 && (
                      <div className="flex justify-between text-text-muted">
                        <span>Tax</span>
                        <span className="font-medium text-text-primary">₹{Number(selectedOrder.tax_amount).toLocaleString()}</span>
                      </div>
                    )}
                    {Number(selectedOrder.discount) > 0 && (
                      <div className="flex justify-between text-status-success-text">
                        <span>Discount</span>
                        <span className="font-medium">-₹{Number(selectedOrder.discount).toLocaleString()}</span>
                      </div>
                    )}
                    
                    <div className="pt-3 border-t border-border-default flex justify-between items-center">
                      <span className="font-semibold text-text-primary">Total</span>
                      <span className="font-bold text-text-primary text-xl">₹{Number(selectedOrder.total_amount).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                <div className="p-5 rounded-2xl border border-border-default bg-surface space-y-4 text-sm">
                  <div>
                    <span className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1">Customer</span>
                    {selectedOrder.customer ? (
                      <div>
                        <p className="font-medium text-text-primary">{selectedOrder.customer.name}</p>
                        {selectedOrder.customer.phone && <p className="text-text-muted">{selectedOrder.customer.phone}</p>}
                        {selectedOrder.customer.email && <p className="text-text-muted">{selectedOrder.customer.email}</p>}
                      </div>
                    ) : (
                      <p className="font-medium text-text-primary italic">Walk-in Customer</p>
                    )}
                  </div>
                  
                  <div>
                    <span className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1">Payment Method</span>
                    <p className="font-medium text-text-primary">{selectedOrder.payment_method || "N/A"}</p>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1">Status</span>
                    <div className="mt-1">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider ${statusStyle(selectedOrder.status).bg} ${statusStyle(selectedOrder.status).text}`}>
                        {statusStyle(selectedOrder.status).label}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-1">Date & Time</span>
                    <p className="font-medium text-text-primary">{new Date(selectedOrder.created_at).toLocaleString()}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hidden Receipt for Printing */}
      <div className="absolute -left-[9999px] top-0 print:static print:block opacity-0 print:opacity-100 pointer-events-none print:pointer-events-auto w-full">
        {receiptData && <ReceiptTemplate receipt={receiptData} />}
      </div>

      {/* Return Confirmation Modal */}
      {confirmReturn && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-surface-inverse/30 backdrop-blur-sm print:hidden">
          <div className="bg-surface rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-border-default p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-full bg-status-danger-bg flex items-center justify-center">
                <RotateCcw className="h-5 w-5 text-status-danger-text" />
              </div>
              <div>
                <h3 className="font-semibold text-text-primary">Process Return</h3>
                <p className="text-xs text-text-muted">Order {confirmReturn.order_number}</p>
              </div>
            </div>
            <p className="text-sm text-text-muted mb-4">Select the quantities to refund. Stock is restored for these items; the order is marked returned when all quantities have been returned.</p>
            {returnResult && !returnResult.success && <p role="alert" className="mb-4 text-sm text-status-danger-text">{returnResult.message}</p>}
            <div className="space-y-3 mb-4">
              {confirmReturn.items.map(item => {
                const remaining = Math.max(0, Number(item.quantity) - Number(item.returned_quantity))
                return <label key={item.id} className="flex items-center justify-between gap-3 text-sm">
                  <span>{item.product_name_snapshot}<span className="block text-xs text-text-muted">{remaining} remaining</span></span>
                  <input aria-label={`Return quantity for ${item.product_name_snapshot}`} type="number" min="0" max={remaining} step="0.001" disabled={isPending || remaining === 0} value={returnQuantities[item.id] ?? 0} onChange={e => setReturnQuantities(prev => ({ ...prev, [item.id]: Number(e.target.value) }))} className="w-24 rounded-lg border border-border-strong p-2" />
                </label>
              })}
              <label className="block text-sm">Reason
                <textarea value={returnReason} maxLength={1000} disabled={isPending} onChange={e => setReturnReason(e.target.value)} className="mt-1 w-full rounded-lg border border-border-strong p-2" placeholder="Customer return" />
              </label>
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setConfirmReturn(null)} disabled={isPending} className="px-5 py-2.5 text-sm font-medium text-text-muted bg-surface border border-border-strong rounded-xl hover:bg-surface-subtle disabled:opacity-50 transition-colors">
                Cancel
              </button>
              <button onClick={confirmProcessReturn} disabled={isPending} className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-text-inverse bg-status-danger-bg rounded-xl hover:bg-status-danger-bg disabled:opacity-50 shadow-sm transition-colors">
                {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                Confirm Return
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
