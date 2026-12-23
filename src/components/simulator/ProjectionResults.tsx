"use client"

import React from "react"
import type { ScenarioResult, MetricResult } from "@/lib/simulator-calc"
import type { StoredBaselineSnapshot } from "@/app/simulator/types"
import { MetricCard } from "@/components/ui/metric-card"
import { MetricGrid } from "@/components/ui/metric-grid"
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableScrollWrapper } from "@/components/ui/data-table"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, CheckCircle2, HelpCircle } from "lucide-react"

export interface ProjectionResultsProps {
  calculation: ScenarioResult
  snapshot: Pick<StoredBaselineSnapshot, "currencyCode"> & Partial<Pick<StoredBaselineSnapshot, "baseline">>
  currencyCode: string
}

function formatCurrencyValue(val: number | null | undefined, currency: string): string {
  if (val === null || val === undefined) return "—"
  const formatted = Math.abs(val).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const prefix = val < 0 ? `-${currency} ` : `${currency} `
  return `${prefix}${formatted}`
}

function formatUnitsValue(val: number | null | undefined): string {
  if (val === null || val === undefined) return "—"
  return val.toLocaleString("en-US")
}

function formatPercentValue(val: number | null | undefined): string {
  if (val === null || val === undefined) return "—"
  return `${val.toFixed(2)}%`
}

function renderMetricDisplay(
  metric: MetricResult<number>,
  formatter: (n: number) => string,
  emptyFallback: string = "Unavailable"
): { value: string; detail?: string } {
  switch (metric.status) {
    case "available":
      return { value: formatter(metric.value) }
    case "unavailable":
      return { value: emptyFallback, detail: metric.reason }
    case "insufficient_evidence":
      return { value: "Insufficient Evidence", detail: metric.reason }
    case "undefined":
      return { value: "Undefined", detail: metric.reason }
  }
}

export function ProjectionResults({
  calculation,
  snapshot,
  currencyCode,
}: ProjectionResultsProps) {
  const { projected, baseline, deltas, inventoryFeasibility } = calculation

  const cur = currencyCode || snapshot.currencyCode || "INR"

  // 1. Primary Topline Metrics
  const projGrossSales = renderMetricDisplay(projected.grossSales, (v) => formatCurrencyValue(v, cur))
  const projNetSales = renderMetricDisplay(projected.netSales, (v) => formatCurrencyValue(v, cur))
  const projUnits = renderMetricDisplay(projected.unitsSold, formatUnitsValue)
  const projReturns = renderMetricDisplay(projected.returns, (v) => formatCurrencyValue(v, cur))

  // Deltas
  const deltaNetSales = deltas.netSales.status === "available" ? deltas.netSales.value : null
  const comparableNetSales =
    baseline.netSales.status === "available" && baseline.netSales.value >= 0 &&
    projected.netSales.status === "available" && projected.netSales.value >= 0
      ? [baseline.netSales.value, projected.netSales.value]
      : null
  const comparisonMax = comparableNetSales ? Math.max(1, ...comparableNetSales) : 1
  const deltaUnits = deltas.unitsSold.status === "available" ? deltas.unitsSold.value : null

  // 2. Profitability Metrics
  const projGrossProfit = renderMetricDisplay(projected.grossProfit, (v) => formatCurrencyValue(v, cur))
  const projOpProfit = renderMetricDisplay(projected.operatingProfit, (v) => formatCurrencyValue(v, cur))
  const projCOGS = renderMetricDisplay(projected.estimatedCOGS, (v) => formatCurrencyValue(v, cur))
  const projOpEx = renderMetricDisplay(projected.operatingExpenses, (v) => formatCurrencyValue(v, cur))
  const projGrossMargin = renderMetricDisplay(projected.grossMarginPercent, formatPercentValue)
  const projOpMargin = renderMetricDisplay(projected.operatingMarginPercent, formatPercentValue)

  const deltaOpProfit = deltas.operatingProfit.status === "available" ? deltas.operatingProfit.value : null

  return (
    <div className="space-y-8">
      {/* ── Topline Projections ────────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-border-default">
          <div>
            <h2 className="text-base font-semibold text-text-primary">Projected Financial Performance</h2>
            <p className="text-xs text-text-secondary">
              Deterministic outcome calculated from frozen baseline and current assumptions.
            </p>
          </div>
        </div>

        <MetricGrid columns={4}>
          <MetricCard
            label="Projected Gross Sales"
            value={projGrossSales.value}
            detail={
              deltas.grossSales.status === "available"
                ? `Delta: ${formatCurrencyValue(deltas.grossSales.value, cur)}`
                : projGrossSales.detail
            }
            description="Scales with price & volume deltas"
            layout="standard"
          />

          <MetricCard
            label="Projected Returns"
            value={projReturns.value}
            detail={
              deltas.returns.status === "available"
                ? `Delta: ${formatCurrencyValue(deltas.returns.value, cur)}`
                : projReturns.detail
            }
            description="Scales with volume delta only"
            layout="standard"
          />

          <MetricCard
            label="Projected Net Sales"
            value={projNetSales.value}
            detail={
              deltaNetSales !== null
                ? `Delta: ${formatCurrencyValue(deltaNetSales, cur)}`
                : projNetSales.detail
            }
            description="Gross sales less projected returns"
            layout="standard"
          />

          <MetricCard
            label="Projected Units Sold"
            value={projUnits.value}
            detail={
              deltaUnits !== null
                ? `Delta: ${formatUnitsValue(deltaUnits)} units`
                : projUnits.detail
            }
            description="Scales with volume delta only"
            layout="standard"
          />
        </MetricGrid>
        {comparableNetSales && (
          <div className="workspace-comparison" aria-label="Net sales comparison">
            <strong>Net sales comparison</strong>
            {comparableNetSales.map((value, index) => (
              <div className="workspace-comparison-row" key={index}>
                <div className="workspace-comparison-label">
                  <span>{index === 0 ? "Baseline" : "Projected"}</span>
                  <span className="tabular-nums">{formatCurrencyValue(value, cur)}</span>
                </div>
                <div className="workspace-comparison-track" aria-hidden="true">
                  <i style={{ "--comparison": value / comparisonMax } as React.CSSProperties} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Profitability & Operating Margins ──────────────────────────────── */}
      <div>
        <div className="pb-3 mb-4 border-b border-border-default">
          <h2 className="text-base font-semibold text-text-primary">Cost Structure & Margins</h2>
          <p className="text-xs text-text-secondary">
            COGS is estimated using unit cost records; OpEx scales strictly with the expense lever.
          </p>
        </div>

        <MetricGrid columns={4}>
          <MetricCard
            label="Estimated COGS"
            value={projCOGS.value}
            detail={
              deltas.estimatedCOGS.status === "available"
                ? `Delta: ${formatCurrencyValue(deltas.estimatedCOGS.value, cur)}`
                : projCOGS.detail
            }
            description="Volume & unit-cost scaled"
            layout="standard"
          />

          <MetricCard
            label="Projected Gross Profit"
            value={projGrossProfit.value}
            detail={
              deltas.grossProfit.status === "available"
                ? `Delta: ${formatCurrencyValue(deltas.grossProfit.value, cur)}`
                : projGrossProfit.detail
            }
            description="Net sales less estimated COGS"
            layout="standard"
          />

          <MetricCard
            label="Projected Operating Expenses"
            value={projOpEx.value}
            detail={
              deltas.operatingExpenses.status === "available"
                ? `Delta: ${formatCurrencyValue(deltas.operatingExpenses.value, cur)}`
                : projOpEx.detail
            }
            description="OpEx lever scaled"
            layout="standard"
          />

          <MetricCard
            label="Projected Operating Profit"
            value={projOpProfit.value}
            detail={
              deltaOpProfit !== null
                ? `Delta: ${formatCurrencyValue(deltaOpProfit, cur)}`
                : projOpProfit.detail
            }
            description="Gross profit less OpEx"
            layout="standard"
          />
        </MetricGrid>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <div className="rounded-xl border border-border-default bg-surface p-4 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                Gross Margin
              </span>
              <p className="text-xl font-semibold text-text-primary mt-1">
                {projGrossMargin.value}
              </p>
              {projGrossMargin.detail && (
                <p className="text-xs text-text-secondary mt-0.5">{projGrossMargin.detail}</p>
              )}
            </div>
            <div className="text-right">
              <span className="text-xs text-text-secondary">Baseline:</span>
              <p className="text-sm font-medium text-text-primary">
                {formatPercentValue(
                  baseline.grossMarginPercent.status === "available"
                    ? baseline.grossMarginPercent.value
                    : null
                )}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border-default bg-surface p-4 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
                Operating Margin
              </span>
              <p className="text-xl font-semibold text-text-primary mt-1">
                {projOpMargin.value}
              </p>
              {projOpMargin.detail && (
                <p className="text-xs text-text-secondary mt-0.5">{projOpMargin.detail}</p>
              )}
            </div>
            <div className="text-right">
              <span className="text-xs text-text-secondary">Baseline:</span>
              <p className="text-sm font-medium text-text-primary">
                {formatPercentValue(
                  baseline.operatingMarginPercent.status === "available"
                    ? baseline.operatingMarginPercent.value
                    : null
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Inventory Feasibility Evaluation ───────────────────────────────── */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 mb-4 border-b border-border-default">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-text-primary">Inventory Feasibility Context</h2>
              {inventoryFeasibility.coverage === "complete" && (
                <Badge variant="success" className="bg-status-success-bg text-status-success-text border-status-success-border">
                  <CheckCircle2 className="h-3 w-3 mr-1 text-status-success-text" />
                  Complete Coverage
                </Badge>
              )}
              {inventoryFeasibility.coverage === "partial" && (
                <Badge variant="warning" className="bg-status-warning-bg text-status-warning-text border-status-warning-border">
                  <AlertTriangle className="h-3 w-3 mr-1 text-status-warning-text" />
                  Partial Tracking ({inventoryFeasibility.untrackedProductCount} untracked)
                </Badge>
              )}
              {inventoryFeasibility.coverage === "none" && (
                <Badge variant="neutral" className="bg-canvas text-text-secondary border-border-default">
                  <HelpCircle className="h-3 w-3 mr-1 text-text-muted" />
                  No Catalog Connected
                </Badge>
              )}
            </div>
            <p className="text-xs text-text-secondary mt-1">
              Compares projected product sales demand over the 30-day horizon against current on-hand stock.
            </p>
          </div>

          {inventoryFeasibility.status === "available" && (
            <div className="flex items-center gap-4 text-xs">
              <span className="text-text-secondary">
                Products at Risk:{" "}
                <strong className="text-text-primary font-semibold">
                  {inventoryFeasibility.productsAtRiskCount}
                </strong>
              </span>
              <span className="text-text-secondary">
                Total Shortfall:{" "}
                <strong className="text-text-primary font-semibold">
                  {formatUnitsValue(inventoryFeasibility.totalPotentialShortfallUnits)} units
                </strong>
              </span>
            </div>
          )}

          {inventoryFeasibility.coverage === "partial" && (
            <div className="flex items-center gap-4 text-xs">
              <span className="text-status-warning-text font-medium">
                Tracked Shortfall:{" "}
                <strong>{formatUnitsValue(inventoryFeasibility.trackedShortfallUnits)} units</strong>
              </span>
              <span className="text-text-secondary">
                Untracked Products: <strong>{inventoryFeasibility.untrackedProductCount}</strong>
              </span>
            </div>
          )}
        </div>

        {inventoryFeasibility.coverage === "none" ? (
          <div className="rounded-xl border border-dashed border-border-default bg-surface/50 p-6 text-center text-xs text-text-secondary">
            {inventoryFeasibility.reason || "Product catalog and inventory records are not connected."}
          </div>
        ) : (
          <TableScrollWrapper>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product Name</TableHead>
                  <TableHead className="text-right">Baseline Sold (30d)</TableHead>
                  <TableHead className="text-right">Projected Demand</TableHead>
                  <TableHead className="text-right">Current Stock</TableHead>
                  <TableHead className="text-right">Potential Shortfall</TableHead>
                  <TableHead className="text-right">Line COGS (Est.)</TableHead>
                  <TableHead className="text-center">Feasibility Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inventoryFeasibility.products.map((p) => {
                  const shortfallText =
                    p.potentialShortfall.status === "available"
                      ? p.potentialShortfall.value > 0
                        ? `${formatUnitsValue(p.potentialShortfall.value)} units`
                        : "0 units"
                      : "Untracked"

                  const cogsText =
                    p.projectedEstimatedCOGS.status === "available"
                      ? formatCurrencyValue(p.projectedEstimatedCOGS.value, cur)
                      : "No Unit Cost"

                  return (
                    <TableRow key={p.productId}>
                      <TableCell className="font-medium text-text-primary">
                        {p.productName}
                      </TableCell>
                      <TableCell className="text-right text-text-primary">
                        {formatUnitsValue(p.baselineUnitsSold)}
                      </TableCell>
                      <TableCell className="text-right font-medium text-text-primary">
                        {formatUnitsValue(p.projectedDemand)}
                      </TableCell>
                      <TableCell className="text-right text-text-primary">
                        {p.currentStock !== null ? formatUnitsValue(p.currentStock) : "—"}
                      </TableCell>
                      <TableCell
                        className={`text-right font-semibold ${
                          p.hasStockoutRisk ? "text-status-danger-text" : "text-status-success-text"
                        }`}
                      >
                        {shortfallText}
                      </TableCell>
                      <TableCell className="text-right text-text-primary">
                        {cogsText}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.hasStockoutRisk ? (
                          <Badge variant="danger" className="bg-status-danger-bg text-status-danger-text border-status-danger-border text-[11px]">
                            Stockout Risk
                          </Badge>
                        ) : p.currentStock === null ? (
                          <Badge variant="neutral" className="bg-canvas text-text-secondary border-border-default text-[11px]">
                            Untracked Stock
                          </Badge>
                        ) : (
                          <Badge variant="success" className="bg-status-success-bg text-status-success-text border-status-success-border text-[11px]">
                            Feasible
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableScrollWrapper>
        )}
      </div>
    </div>
  )
}
