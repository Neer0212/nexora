import React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

/**
 * Responsive scroll container for tabular data with semantic theme styling.
 */
export function TableScrollWrapper({
  children,
  className = "",
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-border-default bg-surface shadow-xs ${className}`.trim()}
    >
      <div className="w-full overflow-x-auto [scrollbar-gutter:stable] [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-surface-subtle/40 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-surface-subtle hover:[&::-webkit-scrollbar-thumb]:bg-surface-subtle/40">
        {children}
      </div>
    </div>
  )
}

/**
 * Table primitive root component.
 */
export function Table({
  children,
  className = "",
  ...props
}: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <table
      className={`w-full caption-bottom text-sm text-left border-collapse ${className}`.trim()}
      {...props}
    >
      {children}
    </table>
  )
}

/**
 * Table header container.
 */
export function TableHeader({
  children,
  className = "",
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={`border-b border-border-default bg-surface-subtle/80 backdrop-blur-xs text-text-secondary ${className}`.trim()}
      {...props}
    >
      {children}
    </thead>
  )
}

/**
 * Table body container.
 */
export function TableBody({
  children,
  className = "",
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody
      className={`divide-y divide-border-default/50 bg-surface ${className}`.trim()}
      {...props}
    >
      {children}
    </tbody>
  )
}

/**
 * Table row with subtle warm neutral hover state.
 */
export function TableRow({
  children,
  className = "",
  selected = false,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement> & { selected?: boolean }) {
  return (
    <tr
      className={`transition-colors hover:bg-surface-subtle/40 ${
        selected ? "bg-surface-subtle/70 font-medium" : ""
      } ${className}`.trim()}
      {...props}
    >
      {children}
    </tr>
  )
}

/**
 * Table header cell with typography tokens.
 */
export function TableHead({
  children,
  className = "",
  align = "left",
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement> & {
  align?: "left" | "center" | "right"
}) {
  const alignClass =
    align === "right"
      ? "text-right"
      : align === "center"
      ? "text-center"
      : "text-left"

  return (
    <th
      scope="col"
      className={`h-10 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-secondary ${alignClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </th>
  )
}

/**
 * Table data cell with support for numeric tabular alignment.
 */
export function TableCell({
  children,
  className = "",
  align = "left",
  isNumeric = false,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & {
  align?: "left" | "center" | "right"
  isNumeric?: boolean
}) {
  const alignClass =
    align === "right" || isNumeric
      ? "text-right font-mono tabular-nums"
      : align === "center"
      ? "text-center"
      : "text-left"

  return (
    <td
      className={`px-4 py-3 text-sm text-text-primary align-middle ${alignClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </td>
  )
}

/**
 * Standard table pagination controls.
 */
export interface TablePaginationProps {
  page: number
  totalPages: number
  onPageChange: (newPage: number) => void
  totalItems?: number
  itemsPerPage?: number
  className?: string
}

export function TablePagination({
  page,
  totalPages,
  onPageChange,
  totalItems,
  className = "",
}: TablePaginationProps) {
  if (totalPages <= 1) return null

  return (
    <div
      className={`flex items-center justify-between border-t border-border-default bg-surface-subtle/30 px-4 py-3 sm:px-6 ${className}`.trim()}
    >
      <div className="text-xs text-text-secondary">
        {totalItems !== undefined ? (
          <span>
            Total: <span className="font-mono font-medium text-text-primary">{totalItems}</span> records
          </span>
        ) : (
          <span>Page {page} of {totalPages}</span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-default bg-surface px-2.5 text-xs font-medium text-text-primary shadow-xs transition hover:bg-surface-subtle disabled:opacity-40 disabled:pointer-events-none"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Previous</span>
        </button>

        <span className="px-2 text-xs font-mono text-text-secondary">
          {page} / {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-default bg-surface px-2.5 text-xs font-medium text-text-primary shadow-xs transition hover:bg-surface-subtle disabled:opacity-40 disabled:pointer-events-none"
          aria-label="Next page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
