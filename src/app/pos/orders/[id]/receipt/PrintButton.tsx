"use client"

import { Printer } from "lucide-react"

export default function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 text-sm font-medium text-text-inverse bg-brand-action hover:bg-brand-action-hover px-4 py-1.5 rounded-lg shadow-sm transition-colors cursor-pointer"
    >
      <Printer className="w-4 h-4" /> Print
    </button>
  )
}
