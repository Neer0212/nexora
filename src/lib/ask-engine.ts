/**
 * Nexora — Deterministic Business Intelligence Assistant Engine.
 *
 * Core engine for /ask:
 * - Understands user questions and maps them to business domains.
 * - Reuses existing verified metric calculators (single source of truth).
 * - Never fabricates figures, baselines, risk, or causation.
 * - Discloses data limitations and Insufficient Evidence states honestly.
 * - Robust against partial data failures in any single domain.
 */

import { formatCurrency, formatChange } from "./data-utils"
import {
  type ClassifiedRow,
  type DatasetInfo,
  rowsForDomain,
} from "./dataset-utils"
import {
  computeOrderMetrics,
  computePeriodComparison,
  computeProductMetrics,
  computeInventoryMetrics,
  computeMovementMetrics,
  computeSupplierMetrics,
  isPurchaseRow,
  computeProjectIntelligence,
  computeChangesIntelligence,
} from "./business-metrics"
import { detectWorkspaceSourceComposition } from "./provenance"

export type AskEvidenceItem = {
  metric: string
  value: string | number
  period?: string | null
  sourceType: string
  sourceReference?: string | null
  explanation: string
}

export type AskDomain =
  | "sales"
  | "products"
  | "inventory"
  | "suppliers"
  | "projects"
  | "changes"
  | "overview"
  | "unsupported"

export type AskResponse = {
  domain: AskDomain
  question: string
  answer: string
  summary: string
  evidence: AskEvidenceItem[]
  sources: string[]
  limitations?: string[]
  suggestedFollowUps: string[]
  investigateUrl?: string
}

/**
 * Classify question intent into a supported business domain.
 */
export function classifyQuestionDomain(question: string): AskDomain {
  const q = question.toLowerCase().trim()

  if (!q) return "overview"

  // 1. Projects
  if (
    q.includes("project") ||
    q.includes("initiative") ||
    q.includes("over budget") ||
    q.includes("cost budget") ||
    q.includes("contract value") ||
    q.includes("overdue project") ||
    q.includes("project expense")
  ) {
    return "projects"
  }

  // 2. Suppliers
  if (
    q.includes("supplier") ||
    q.includes("vendor") ||
    q.includes("procurement") ||
    q.includes("lead time") ||
    q.includes("reliability") ||
    q.includes("purchases") ||
    q.includes("purchase order")
  ) {
    return "suppliers"
  }

  // 3. Inventory
  if (
    q.includes("inventory") ||
    q.includes("stock") ||
    q.includes("stockout") ||
    q.includes("low stock") ||
    q.includes("reorder") ||
    q.includes("runway") ||
    q.includes("warehouse") ||
    q.includes("stock movement")
  ) {
    return "inventory"
  }

  // 4. What Changed / Variance
  if (
    q.includes("change") ||
    q.includes("variance") ||
    q.includes("shift") ||
    q.includes("why did") ||
    q.includes("why is") ||
    q.includes("compared to") ||
    q.includes("difference") ||
    q.includes("period over period") ||
    q.includes("last month") ||
    q.includes("this month vs") ||
    q.includes("increase") ||
    q.includes("decrease") ||
    q.includes("growth") ||
    q.includes("contraction") ||
    q.includes("drop") ||
    q.includes("fall")
  ) {
    return "changes"
  }

  // 5. Products
  if (
    q.includes("product") ||
    q.includes("best seller") ||
    q.includes("top selling") ||
    q.includes("declining product") ||
    q.includes("rising product") ||
    q.includes("catalog") ||
    q.includes("item")
  ) {
    return "products"
  }

  // 6. Sales & Revenue
  if (
    q.includes("revenue") ||
    q.includes("sales") ||
    q.includes("orders") ||
    q.includes("order volume") ||
    q.includes("aov") ||
    q.includes("average order") ||
    q.includes("return") ||
    q.includes("refund") ||
    q.includes("customer") ||
    q.includes("client") ||
    q.includes("turnover") ||
    q.includes("income")
  ) {
    return "sales"
  }

  // 7. General Overview / Actionable Priorities
  if (
    q.includes("overview") ||
    q.includes("summary") ||
    q.includes("health") ||
    q.includes("investigate") ||
    q.includes("priority") ||
    q.includes("attention") ||
    q.includes("first") ||
    q.includes("how is business") ||
    q.includes("status") ||
    q.includes("executive")
  ) {
    return "overview"
  }

  // Check if it's an obviously unsupported off-topic inquiry
  const offTopicKeywords = [
    "weather",
    "recipe",
    "movie",
    "joke",
    "poem",
    "capital of",
    "who is",
    "translate",
    "sport",
    "football",
    "cricket",
  ]
  if (offTopicKeywords.some((w) => q.includes(w))) {
    return "unsupported"
  }

  // Default to overview if ambiguously worded
  return "overview"
}

/**
 * Main deterministic answer generator.
 */
export function answerBusinessQuestion(
  question: string,
  resultRows: ClassifiedRow[],
  datasets: DatasetInfo[],
  currencyCode: string = "USD"
): AskResponse {
  const domain = classifyQuestionDomain(question)
  const sourceComp = detectWorkspaceSourceComposition(datasets, resultRows)
  const sourceLabel = sourceComp.label

  // Handle empty workspace
  if (datasets.length === 0 || resultRows.length === 0) {
    return {
      domain,
      question,
      answer:
        "No business data is connected to this workspace yet. To ask questions about revenue, inventory, suppliers, or projects, connect your POS system or upload datasets in the Data Hub.",
      summary: "No connected workspace data.",
      evidence: [],
      sources: ["No active datasets"],
      limitations: ["Workspace has zero connected datasets or transaction rows."],
      suggestedFollowUps: [
        "How do I connect my data?",
        "What questions can Nexora answer?",
      ],
      investigateUrl: "/data-hub",
    }
  }

  // Handle unsupported questions
  if (domain === "unsupported") {
    return {
      domain: "unsupported",
      question,
      answer:
        "I can only answer questions regarding operational business data connected to your Nexora workspace. I do not have access to general web knowledge or external personal topics.",
      summary: "Question is outside connected business domains.",
      evidence: [],
      sources: [sourceLabel],
      limitations: [
        "Nexora operates strictly on your workspace's sales, inventory, supplier, project, and financial data.",
      ],
      suggestedFollowUps: [
        "How did my revenue change over the last 30 days?",
        "Which products drive the most revenue?",
        "Do I have any low-stock inventory risks?",
        "Which suppliers have delivery or lead time issues?",
      ],
    }
  }

  // Route to domain handler with partial-failure isolation
  try {
    switch (domain) {
      case "sales":
        return handleSalesQuestion(question, resultRows, sourceLabel, currencyCode)
      case "products":
        return handleProductsQuestion(question, resultRows, datasets, sourceLabel, currencyCode)
      case "inventory":
        return handleInventoryQuestion(question, resultRows, sourceLabel, currencyCode)
      case "suppliers":
        return handleSuppliersQuestion(question, resultRows, sourceLabel, currencyCode)
      case "projects":
        return handleProjectsQuestion(question, resultRows, sourceLabel, currencyCode)
      case "changes":
        return handleChangesQuestion(question, resultRows, datasets, sourceLabel, currencyCode)
      case "overview":
      default:
        return handleOverviewQuestion(question, resultRows, datasets, sourceLabel, currencyCode)
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Unknown calculation error"
    return {
      domain,
      question,
      answer: `Unable to fully calculate the requested metrics due to an operational query issue: ${errorMsg}. Other connected data domains remain unaffected.`,
      summary: "Partial calculation failure.",
      evidence: [],
      sources: [sourceLabel],
      limitations: [`Calculation failed: ${errorMsg}`],
      suggestedFollowUps: [
        "What is the general business health overview?",
        "What changed in connected records?",
      ],
      investigateUrl: "/autopsy",
    }
  }
}

// ---------------------------------------------------------------------------
// Domain Handlers
// ---------------------------------------------------------------------------

function handleSalesQuestion(
  question: string,
  resultRows: ClassifiedRow[],
  sourceLabel: string,
  currencyCode: string
): AskResponse {
  const salesRows = rowsForDomain(resultRows, "sales")
  const orderMetrics = computeOrderMetrics(salesRows)
  const periodData = computePeriodComparison(salesRows)

  const hasBaseline = periodData.previousOrders > 0
  const evidence: AskEvidenceItem[] = []

  evidence.push({
    metric: "Current Window Revenue",
    value: formatCurrency(periodData.currentRevenue, currencyCode),
    period: periodData.currentStart && periodData.latestDate ? `${periodData.currentStart} to ${periodData.latestDate}` : "Current window",
    sourceType: sourceLabel,
    explanation: "Total sales revenue from completed, non-cancelled orders.",
  })

  evidence.push({
    metric: "Current Window Orders",
    value: periodData.currentOrders,
    period: periodData.currentStart && periodData.latestDate ? `${periodData.currentStart} to ${periodData.latestDate}` : "Current window",
    sourceType: sourceLabel,
    explanation: "Active order transaction volume.",
  })

  evidence.push({
    metric: "Average Order Value (AOV)",
    value: formatCurrency(periodData.currentAOV, currencyCode),
    period: "Current window",
    sourceType: sourceLabel,
    explanation: "Average gross revenue per completed order.",
  })

  if (orderMetrics.returns > 0) {
    evidence.push({
      metric: "Order Returns / Cancellations",
      value: orderMetrics.returns,
      sourceType: sourceLabel,
      explanation: "Orders flagged as returned, cancelled, or refunded.",
    })
  }

  let answerText = ""
  let summaryText = ""
  const limitations: string[] = []

  if (salesRows.length === 0) {
    answerText = "No sales order records were detected in your connected workspace datasets."
    summaryText = "Zero sales records found."
    limitations.push("No order records available.")
  } else if (!hasBaseline) {
    answerText = `Your business has ${formatCurrency(
      periodData.currentRevenue,
      currencyCode
    )} in connected revenue across ${periodData.currentOrders.toLocaleString()} orders, with an average order value of ${formatCurrency(
      periodData.currentAOV,
      currencyCode
    )}. A percentage comparison cannot be calculated because contiguous historical records for the prior 30-day window are unavailable.`
    summaryText = `${formatCurrency(periodData.currentRevenue, currencyCode)} revenue across ${periodData.currentOrders} orders (prior baseline unavailable).`
    limitations.push("Prior 30-day historical baseline unavailable in connected datasets.")
  } else {
    const changePct = periodData.revenueChange
    const diff = periodData.currentRevenue - periodData.previousRevenue
    const isUp = diff >= 0

    answerText = `Revenue in the current 30-day window is ${formatCurrency(
      periodData.currentRevenue,
      currencyCode
    )}, ${isUp ? "up" : "down"} ${changePct !== null ? `${Math.abs(changePct).toFixed(1)}%` : ""} (${formatCurrency(
      Math.abs(diff),
      currencyCode
    )} ${isUp ? "increase" : "decrease"}) compared to ${formatCurrency(
      periodData.previousRevenue,
      currencyCode
    )} in the prior 30-day window. This is associated with an order volume of ${periodData.currentOrders} (vs ${periodData.previousOrders} prior) and an average order value of ${formatCurrency(
      periodData.currentAOV,
      currencyCode
    )}.`
    summaryText = `Revenue is ${isUp ? "up" : "down"} ${changePct !== null ? `${Math.abs(changePct).toFixed(1)}%` : ""} period-over-period.`

    evidence.push({
      metric: "Prior Window Revenue",
      value: formatCurrency(periodData.previousRevenue, currencyCode),
      period: periodData.previousStart ? `${periodData.previousStart} to ${periodData.currentStart}` : "Prior window",
      sourceType: sourceLabel,
      explanation: "Historical revenue baseline from equivalent 30-day window.",
    })
  }

  return {
    domain: "sales",
    question,
    answer: answerText,
    summary: summaryText,
    evidence,
    sources: [sourceLabel],
    limitations: limitations.length > 0 ? limitations : undefined,
    suggestedFollowUps: [
      "Which products drive the most revenue?",
      "What changed in order volume?",
      "Are returns affecting net revenue?",
    ],
    investigateUrl: "/autopsy",
  }
}

function handleProductsQuestion(
  question: string,
  resultRows: ClassifiedRow[],
  datasets: DatasetInfo[],
  sourceLabel: string,
  currencyCode: string
): AskResponse {
  const salesRows = rowsForDomain(resultRows, "sales")
  const productMetrics = computeProductMetrics(salesRows)
  const changesIntelligence = computeChangesIntelligence(resultRows, datasets)

  const evidence: AskEvidenceItem[] = []
  const topProducts = productMetrics.topProducts.slice(0, 5)

  topProducts.forEach((p, idx) => {
    evidence.push({
      metric: `Top #${idx + 1} Product: ${p.name}`,
      value: `${formatCurrency(p.revenue, currencyCode)} (${p.share.toFixed(1)}% share)`,
      sourceType: sourceLabel,
      explanation: `Accounted for ${p.units} units sold across active orders.`,
    })
  })

  let answerText = ""
  let summaryText = ""
  const limitations: string[] = []

  if (topProducts.length === 0) {
    answerText =
      "Nexora could not identify itemized product names in your connected order datasets. Ensure your dataset includes product name or SKU columns."
    summaryText = "No product records identified."
    limitations.push("Product name / item columns missing in order rows.")
  } else {
    const leader = topProducts[0]
    const rising = changesIntelligence.productShifts.topRising
    const declining = changesIntelligence.productShifts.topDeclining

    answerText = `Your leading revenue driver is ${leader.name}, generating ${formatCurrency(
      leader.revenue,
      currencyCode
    )} (${leader.share.toFixed(1)}% of total product sales).`

    if (rising.length > 0) {
      answerText += ` Fast-rising products include ${rising[0].name} (associated with +${formatCurrency(
        rising[0].diff,
        currencyCode
      )} revenue growth).`
    }
    if (declining.length > 0) {
      answerText += ` Products with contracting volume include ${declining[0].name} (coincided with ${formatCurrency(
        declining[0].diff,
        currencyCode
      )} lower revenue).`
    }

    summaryText = `${leader.name} leads with ${leader.share.toFixed(1)}% revenue share.`

    if (!changesIntelligence.productShifts.hasProductHistory) {
      limitations.push("Period-over-period product shift analysis requires a prior historical baseline window.")
    }
  }

  return {
    domain: "products",
    question,
    answer: answerText,
    summary: summaryText,
    evidence,
    sources: [sourceLabel],
    limitations: limitations.length > 0 ? limitations : undefined,
    suggestedFollowUps: [
      "Do I have inventory stock for my top products?",
      "Which customers purchase the most?",
      "What changed in my overall revenue?",
    ],
    investigateUrl: "/entities",
  }
}

function handleInventoryQuestion(
  question: string,
  resultRows: ClassifiedRow[],
  sourceLabel: string,
  currencyCode: string
): AskResponse {
  const inventoryRows = rowsForDomain(resultRows, "inventory")
  const movementRows = resultRows
    .filter((r) => r.datasetId === "pos-inventory-movements" || r.row.transaction_type)
    .map((r) => r.row)

  const inv = computeInventoryMetrics(inventoryRows)
  const movements = computeMovementMetrics(movementRows)

  const evidence: AskEvidenceItem[] = []
  const limitations: string[] = []

  evidence.push({
    metric: "Total Inventory Items",
    value: inv.recordCount,
    sourceType: sourceLabel,
    explanation: "Total catalog items tracked in inventory balances.",
  })

  evidence.push({
    metric: "Low Stock Items",
    value: inv.lowStockCount,
    sourceType: sourceLabel,
    explanation: "Products at or below configured reorder thresholds.",
  })

  evidence.push({
    metric: "Stockouts (Zero Quantity)",
    value: inv.outOfStockCount,
    sourceType: sourceLabel,
    explanation: "Items currently depleted to zero units on hand.",
  })

  if (inv.totalValue !== null) {
    evidence.push({
      metric: "Total Inventory Valuation",
      value: formatCurrency(inv.totalValue, currencyCode),
      sourceType: sourceLabel,
      explanation: `Calculated from known unit costs (${inv.valuationCoveragePercent ?? 0}% valuation coverage).`,
    })
  } else {
    limitations.push("Inventory valuation unavailable: unit costs not populated.")
  }

  if (movements.hasMovements) {
    evidence.push({
      metric: "Stock Receipts vs Issues",
      value: `+${movements.totalReceived} received / -${movements.totalIssued} issued`,
      sourceType: sourceLabel,
      explanation: "Audited stock movements from operational ledger.",
    })
  } else {
    limitations.push("Historical stock movements ledger not connected; metrics reflect point-in-time balance snapshot.")
  }

  let answerText = ""
  let summaryText = ""

  if (inv.recordCount === 0) {
    answerText = "No inventory records are currently connected to this workspace."
    summaryText = "Zero inventory records."
    limitations.push("No inventory records found.")
  } else {
    const hasRisk = inv.lowStockCount > 0 || inv.outOfStockCount > 0
    if (hasRisk) {
      answerText = `Inventory analysis detected ${inv.lowStockCount} item${
        inv.lowStockCount === 1 ? "" : "s"
      } at or below reorder levels, including ${inv.outOfStockCount} critical stockouts. Immediate replenishment attention is recommended.`
      summaryText = `${inv.lowStockCount} low-stock item(s), including ${inv.outOfStockCount} stockout(s).`
    } else {
      answerText = `All ${inv.recordCount} inventory items appear to be maintained above their configured reorder thresholds with zero depleted stockouts.`
      summaryText = `All ${inv.recordCount} items healthy; no stockouts.`
    }

    if (inv.totalValue !== null) {
      answerText += ` Total inventory valuation on hand is ${formatCurrency(inv.totalValue, currencyCode)}.`
    }
  }

  return {
    domain: "inventory",
    question,
    answer: answerText,
    summary: summaryText,
    evidence,
    sources: [sourceLabel],
    limitations: limitations.length > 0 ? limitations : undefined,
    suggestedFollowUps: [
      "Which suppliers supply low-stock items?",
      "What are our recent inventory movements?",
      "What is our stock replenishment runway?",
    ],
    investigateUrl: "/inventory",
  }
}

function handleSuppliersQuestion(
  question: string,
  resultRows: ClassifiedRow[],
  sourceLabel: string,
  currencyCode: string
): AskResponse {
  const supplierRows = rowsForDomain(resultRows, "suppliers")
  const purchaseRows = resultRows
    .filter((r) => r.datasetId === "pos-purchases" || isPurchaseRow(r.row))
    .map((r) => r.row)
  const metrics = computeSupplierMetrics(supplierRows, undefined, purchaseRows)

  const evidence: AskEvidenceItem[] = []
  const limitations: string[] = []

  evidence.push({
    metric: "Total Suppliers",
    value: metrics.count,
    sourceType: sourceLabel,
    explanation: "Total vendors registered in supplier directory.",
  })

  evidence.push({
    metric: "High/Medium Risk Suppliers",
    value: metrics.riskyCount,
    sourceType: sourceLabel,
    explanation: "Suppliers flagged for late deliveries or high lead times.",
  })

  const insufficientCount = metrics.items.filter(
    (s) => s.riskClassification === "Insufficient Evidence"
  ).length

  evidence.push({
    metric: "Insufficient Evidence Suppliers",
    value: insufficientCount,
    sourceType: sourceLabel,
    explanation: "Vendors lacking documented lead times or purchase history (not penalized).",
  })

  if (metrics.averageLeadTime !== null) {
    evidence.push({
      metric: "Average Lead Time",
      value: `${metrics.averageLeadTime.toFixed(1)} days`,
      sourceType: sourceLabel,
      explanation: "Mean delivery turnaround across evaluated suppliers.",
    })
  } else {
    limitations.push("Supplier lead times not recorded in directory.")
  }

  if (typeof metrics.totalProcurementSpend === "number" && metrics.totalProcurementSpend > 0) {
    evidence.push({
      metric: "Total Procurement Spend",
      value: formatCurrency(metrics.totalProcurementSpend, currencyCode),
      sourceType: sourceLabel,
      explanation: "Cumulative spend across recorded purchase orders.",
    })
  }

  let answerText = ""
  let summaryText = ""

  if (metrics.count === 0) {
    answerText = "No supplier or vendor records are currently connected to this workspace."
    summaryText = "Zero supplier records."
    limitations.push("No supplier dataset connected.")
  } else {
    answerText = `You have ${metrics.count} supplier${
      metrics.count === 1 ? "" : "s"
    } connected. ${metrics.riskyCount} supplier${
      metrics.riskyCount === 1 ? " is" : "s are"
    } flagged for elevated lead-time or delivery risk.`

    if (insufficientCount > 0) {
      answerText += ` Note: ${insufficientCount} supplier${
        insufficientCount === 1 ? "" : "s"
      } have insufficient delivery history and are classified separately as Insufficient Evidence without being penalized.`
    }

    if (metrics.averageLeadTime !== null) {
      answerText += ` Overall average lead time is ${metrics.averageLeadTime.toFixed(1)} days.`
    }

    summaryText = `${metrics.count} suppliers: ${metrics.riskyCount} risky, ${insufficientCount} unverified.`
  }

  return {
    domain: "suppliers",
    question,
    answer: answerText,
    summary: summaryText,
    evidence,
    sources: [sourceLabel],
    limitations: limitations.length > 0 ? limitations : undefined,
    suggestedFollowUps: [
      "Which suppliers have the longest lead times?",
      "How much procurement spend is tracked?",
      "Which suppliers are unverified?",
    ],
    investigateUrl: "/suppliers",
  }
}

function handleProjectsQuestion(
  question: string,
  resultRows: ClassifiedRow[],
  sourceLabel: string,
  currencyCode: string
): AskResponse {
  const projectRows = rowsForDomain(resultRows, "projects")
  const expenseRows = resultRows
    .filter((r) => r.datasetKind === "finance" || r.row.project_id || r.row.projectId)
    .map((r) => r.row)

  const intelligence = computeProjectIntelligence(projectRows, expenseRows)

  const evidence: AskEvidenceItem[] = []
  const limitations: string[] = []

  evidence.push({
    metric: "Total Initiatives",
    value: intelligence.totalProjects,
    sourceType: sourceLabel,
    explanation: `${intelligence.activeCount} active initiatives, ${intelligence.completedCount} completed.`,
  })

  evidence.push({
    metric: "Overdue Projects",
    value: intelligence.overdueCount,
    sourceType: sourceLabel,
    explanation: "Projects where expected deadline has elapsed without completion.",
  })

  evidence.push({
    metric: "Over-Budget Projects",
    value: intelligence.overBudgetCount,
    sourceType: sourceLabel,
    explanation: "Initiatives where tracked expenditure exceeds allocated cost budget.",
  })

  if (intelligence.totalBudget !== null) {
    evidence.push({
      metric: "Total Cost Budget",
      value: formatCurrency(intelligence.totalBudget, currencyCode),
      sourceType: sourceLabel,
      explanation: "Planned cost budget (estimated_cost; distinct from commercial contract value).",
    })
  } else {
    limitations.push("Cost budget baselines not defined across projects.")
  }

  if (intelligence.totalActualSpend !== null) {
    evidence.push({
      metric: "Total Tracked Expenditure",
      value: formatCurrency(intelligence.totalActualSpend, currencyCode),
      sourceType: sourceLabel,
      explanation: "Expenses strictly attributed via explicit project_id.",
    })
  } else {
    limitations.push("No expenses or actual costs tracked for connected projects.")
  }

  limitations.push("Fiscal safeguard: General expenses without explicit project_id are strictly excluded.")

  let answerText = ""
  let summaryText = ""

  if (intelligence.totalProjects === 0) {
    answerText = "No project or initiative records are connected to this workspace."
    summaryText = "Zero project records."
    limitations.push("No project dataset connected.")
  } else {
    answerText = `You have ${intelligence.totalProjects} project${
      intelligence.totalProjects === 1 ? "" : "s"
    } on record (${intelligence.activeCount} active, ${intelligence.completedCount} completed).`

    if (intelligence.overdueCount > 0) {
      answerText += ` ${intelligence.overdueCount} project${
        intelligence.overdueCount === 1 ? " is" : "s are"
      } overdue past their target deadline.`
    }

    if (intelligence.overBudgetCount > 0) {
      answerText += ` ${intelligence.overBudgetCount} project${
        intelligence.overBudgetCount === 1 ? " is" : "s are"
      } exceeding their allocated cost budget.`
    }

    if (intelligence.totalBudget !== null && intelligence.totalActualSpend !== null) {
      answerText += ` Portfolio cost budget is ${formatCurrency(
        intelligence.totalBudget,
        currencyCode
      )} against ${formatCurrency(intelligence.totalActualSpend, currencyCode)} tracked spend.`
    }

    summaryText = `${intelligence.totalProjects} projects: ${intelligence.overdueCount} overdue, ${intelligence.overBudgetCount} over budget.`
  }

  return {
    domain: "projects",
    question,
    answer: answerText,
    summary: summaryText,
    evidence,
    sources: [sourceLabel],
    limitations,
    suggestedFollowUps: [
      "Which specific projects are overdue?",
      "Which projects are exceeding their budget?",
      "Show me expenses attributed to my projects.",
    ],
    investigateUrl: "/projects",
  }
}

function handleChangesQuestion(
  question: string,
  resultRows: ClassifiedRow[],
  datasets: DatasetInfo[],
  sourceLabel: string,
  currencyCode: string
): AskResponse {
  const intelligence = computeChangesIntelligence(resultRows, datasets)
  const comp = intelligence.comparisonPeriod

  const evidence: AskEvidenceItem[] = []
  const limitations: string[] = []

  intelligence.changes.forEach((c) => {
    evidence.push({
      metric: c.metric,
      value:
        c.changePercent !== null
          ? formatChange(c.changePercent)
          : c.hasHistoricalBaseline
          ? "Baseline: 0"
          : "Baseline unavailable",
      period: c.comparisonPeriod || undefined,
      sourceType: sourceLabel,
      explanation: c.explanation || c.evidence,
    })
  })

  let answerText = ""
  let summaryText = ""

  if (!comp.hasHistoricalBaseline) {
    answerText =
      "Contiguous historical records for the prior 30-day window are unavailable in connected datasets. Point-in-time metrics are tracked, but period-over-period percentage changes cannot be calculated without manufacturing false baselines."
    summaryText = "Prior baseline unavailable."
    limitations.push("Prior historical comparison window has zero connected transaction rows.")
  } else {
    const s = intelligence.summary
    answerText = `Between equivalent 30-day windows (${comp.currentStart} to ${comp.currentEnd} vs ${comp.previousStart} to ${comp.previousEnd}), Nexora verified ${s.verifiedIncreases} increase${
      s.verifiedIncreases === 1 ? "" : "s"
    }, ${s.verifiedDecreases} decrease${s.verifiedDecreases === 1 ? "" : "s"}, and ${
      s.noMaterialChange
    } unchanged metric${s.noMaterialChange === 1 ? "" : "s"}.`

    const topRevChange = intelligence.changes.find((c) => c.metric === "Revenue")
    if (topRevChange && topRevChange.hasHistoricalBaseline) {
      answerText += ` Top-line revenue moved from ${formatCurrency(
        topRevChange.previousValue ?? 0,
        currencyCode
      )} to ${formatCurrency(topRevChange.currentValue, currencyCode)} (${
        topRevChange.changePercent !== null ? formatChange(topRevChange.changePercent) : ""
      }).`
    }

    summaryText = `${s.verifiedIncreases} verified increase(s), ${s.verifiedDecreases} decrease(s).`
  }

  return {
    domain: "changes",
    question,
    answer: answerText,
    summary: summaryText,
    evidence,
    sources: [sourceLabel],
    limitations: limitations.length > 0 ? limitations : undefined,
    suggestedFollowUps: [
      "Which products had the largest shift?",
      "How did operating expenses change?",
      "What should I investigate first?",
    ],
    investigateUrl: "/changes",
  }
}

function handleOverviewQuestion(
  question: string,
  resultRows: ClassifiedRow[],
  datasets: DatasetInfo[],
  sourceLabel: string,
  currencyCode: string
): AskResponse {
  const salesRows = rowsForDomain(resultRows, "sales")
  const inventoryRows = rowsForDomain(resultRows, "inventory")
  const supplierRows = rowsForDomain(resultRows, "suppliers")
  const projectRows = rowsForDomain(resultRows, "projects")
  const expenseRows = resultRows
    .filter((r) => r.datasetKind === "finance" || r.row.project_id || r.row.projectId)
    .map((r) => r.row)

  const purchaseRows = resultRows
    .filter((r) => r.datasetId === "pos-purchases" || isPurchaseRow(r.row))
    .map((r) => r.row)

  const periodData = computePeriodComparison(salesRows)
  const inv = computeInventoryMetrics(inventoryRows)
  const suppliers = computeSupplierMetrics(supplierRows, undefined, purchaseRows)
  const projects = computeProjectIntelligence(projectRows, expenseRows)

  const evidence: AskEvidenceItem[] = []
  const limitations: string[] = []
  const priorities: string[] = []

  // Sales
  if (salesRows.length > 0) {
    evidence.push({
      metric: "Revenue (Current Window)",
      value: formatCurrency(periodData.currentRevenue, currencyCode),
      sourceType: sourceLabel,
      explanation: `${periodData.currentOrders} orders recorded.`,
    })
  }

  // Inventory Risks
  if (inv.lowStockCount > 0 || inv.outOfStockCount > 0) {
    priorities.push(
      `Inventory: ${inv.outOfStockCount} stockout(s) and ${inv.lowStockCount} low-stock item(s) require reorder attention.`
    )
    evidence.push({
      metric: "Stock Vulnerabilities",
      value: `${inv.outOfStockCount} stockout(s), ${inv.lowStockCount} low-stock`,
      sourceType: sourceLabel,
      explanation: "Inventory items at or below reorder threshold.",
    })
  }

  // Project Risks
  if (projects.overdueCount > 0 || projects.overBudgetCount > 0) {
    priorities.push(
      `Projects: ${projects.overdueCount} project(s) are overdue and ${projects.overBudgetCount} exceed allocated cost budget.`
    )
    evidence.push({
      metric: "Project Schedule & Budget Flags",
      value: `${projects.overdueCount} overdue, ${projects.overBudgetCount} over budget`,
      sourceType: sourceLabel,
      explanation: "Operational project health indicators.",
    })
  }

  // Supplier Risks
  if (suppliers.riskyCount > 0) {
    priorities.push(
      `Suppliers: ${suppliers.riskyCount} vendor(s) flagged for elevated lead-time or delivery reliability risk.`
    )
    evidence.push({
      metric: "Supplier Flags",
      value: `${suppliers.riskyCount} risky supplier(s)`,
      sourceType: sourceLabel,
      explanation: "Suppliers exceeding target delivery lead times.",
    })
  }

  let answerText = ""
  if (priorities.length > 0) {
    answerText = `Operational health overview for your business: Current revenue is ${formatCurrency(
      periodData.currentRevenue,
      currencyCode
    )}. Key areas requiring investigation:\n` +
      priorities.map((p, i) => `${i + 1}. ${p}`).join("\n")
  } else {
    answerText = `Operational health overview: Current revenue is ${formatCurrency(
      periodData.currentRevenue,
      currencyCode
    )} across ${periodData.currentOrders} orders. No critical inventory stockouts, overdue projects, or supplier delivery disruptions were identified in connected datasets.`
  }

  return {
    domain: "overview",
    question,
    answer: answerText,
    summary: priorities.length > 0 ? `${priorities.length} operational area(s) require investigation.` : "Operational health is stable.",
    evidence,
    sources: [sourceLabel],
    limitations: limitations.length > 0 ? limitations : undefined,
    suggestedFollowUps: [
      "What changed over the last 30 days?",
      "Which products drive the most revenue?",
      "Do I have inventory stockout risks?",
      "Which projects are over budget?",
    ],
    investigateUrl: "/autopsy",
  }
}
