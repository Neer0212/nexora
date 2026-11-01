/**
 * Tests for Nexora What Changed Intelligence Engine (Phase 3F)
 *
 * Verifies domain rules:
 * 1. Revenue Domain: Net sales, gross sales, returns semantics (no double-counting)
 * 2. Inventory Domain: Stockout detection, reorder breaches, cost-based inventory valuation
 * 3. Supplier Domain: Reliability, late delivery count, missing record suppression
 * 4. Expense Domain: Category variances, category appeared/disappeared, neutral descriptions
 * 5. Customer Domain: Active customer count, concentration share, activity hiatus without churn claim
 * 6. Cross-Domain Correlation: Strictly non-causal observation disclaimers
 */

import { describe, it, expect } from "vitest"
import { evaluateWhatChanged } from "@/lib/what-changed-engine"
import type { WorkspaceData, WorkspaceContext } from "@/lib/workspace-data"
import { getIndustryConfig } from "@/lib/industries"

describe("Phase 3F — What Changed Intelligence Engine", () => {
  const baseContext: WorkspaceContext = {
    userId: "usr-1",
    userEmail: "owner@retail.com",
    businessId: "biz-1",
    businessName: "Acme Retail",
    currencyCode: "USD",
    role: "owner",
    industry: "retail",
    businessType: null,
    industryConfig: getIndustryConfig("retail"),
  }

  // -------------------------------------------------------------------------
  // 1. REVENUE DOMAIN RULES
  // -------------------------------------------------------------------------
  describe("Revenue Domain Rules", () => {
    it("computes net sales accurately deducting returns without double-counting", () => {
      const mockWsData: WorkspaceData = {
        context: baseContext,
        datasets: [{ id: "pos-sales", name: "POS Sales Data", fileName: "pos", rowCount: 4, status: "ready", createdAt: "2026-10-31" }],
        rows: [
          // Current window: 2026-10-02 to 2026-10-31
          // Gross: $5000, Return: -$500 => Net: $4500
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-10-20", total_amount: 5000, product: "Espresso" } },
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-10-22", total_amount: -500, product: "Espresso", status: "returned" } },

          // Previous window: 2026-09-02 to 2026-10-01
          // Gross: $3000, Return: 0 => Net: $3000
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-09-15", total_amount: 3000, product: "Espresso" } },
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-09-20", total_amount: 1000, product: "Espresso" } },
        ],
      }

      const { changes } = evaluateWhatChanged(mockWsData, "2026-10-31")

      const netSalesChange = changes.find((c) => c.metricId === "net_sales")
      expect(netSalesChange).toBeDefined()
      // Current net: 4500, Previous net: 4000 => Delta +500 (+12.5%)
      expect(netSalesChange?.currentValue).toBe(4500)
      expect(netSalesChange?.previousValue).toBe(4000)
      expect(netSalesChange?.absoluteDelta).toBe(500)
      expect(netSalesChange?.percentageDelta).toBeCloseTo(12.5, 1)
      expect(netSalesChange?.direction).toBe("increased")

      // Check returns change item
      const returnsChange = changes.find((c) => c.metricId === "returns_volume")
      expect(returnsChange).toBeDefined()
      expect(returnsChange?.currentValue).toBe(500)
      expect(returnsChange?.previousValue).toBe(0)
      expect(returnsChange?.direction).toBe("new")
    })
  })

  // -------------------------------------------------------------------------
  // 2. INVENTORY DOMAIN RULES
  // -------------------------------------------------------------------------
  describe("Inventory Domain Rules", () => {
    it("evaluates inventory holding value using product COST (not selling price)", () => {
      const mockWsData: WorkspaceData = {
        context: baseContext,
        datasets: [{ id: "pos-inventory", name: "POS Inventory", fileName: "inv", rowCount: 2, status: "ready", createdAt: "2026-10-31" }],
        rows: [
          // Product 1: 100 units, cost $10 (selling price $25)
          { datasetId: "pos-inventory", datasetKind: "inventory", row: { name: "Coffee Beans", stock_quantity: 100, cost_price: 10, price: 25 } },
          // Product 2: 50 units, cost $20 (selling price $50)
          { datasetId: "pos-inventory", datasetKind: "inventory", row: { name: "Syrup Bottle", stock_quantity: 50, cost_price: 20, price: 50 } },
        ],
      }

      const { changes } = evaluateWhatChanged(mockWsData, "2026-10-31")

      const holdingValuation = changes.find((c) => c.metricId === "inventory_holding_cost_valuation")
      expect(holdingValuation).toBeDefined()
      // Holding value = 100 * 10 + 50 * 20 = 1000 + 1000 = $2000 (NOT retail price 100*25 + 50*50 = 5000)
      expect(holdingValuation?.currentValue).toBe(2000)
      expect(holdingValuation?.summary).toContain("$2,000")
      expect(holdingValuation?.evidence[0]?.detail).toContain("cost price (not retail selling price)")
    })

    it("detects newly out of stock products and reorder threshold breaches", () => {
      const mockWsData: WorkspaceData = {
        context: baseContext,
        datasets: [
          { id: "pos-inventory", name: "POS Inventory", fileName: "inv", rowCount: 2, status: "ready", createdAt: "2026-10-31" },
          { id: "pos-sales", name: "POS Sales Data", fileName: "pos", rowCount: 1, status: "ready", createdAt: "2026-10-31" },
        ],
        rows: [
          // Out of stock product with prior demand
          { datasetId: "pos-inventory", datasetKind: "inventory", row: { name: "Oat Milk", stock_quantity: 0, reorder_level: 10, cost_price: 3 } },
          // Product below reorder level (5 units on hand <= 15 reorder level)
          { datasetId: "pos-inventory", datasetKind: "inventory", row: { name: "Paper Cups", stock_quantity: 5, reorder_level: 15, cost_price: 0.1 } },
          // Prior sales demand in previous window
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-09-15", product: "Oat Milk", quantity: 20, total_amount: 100 } },
        ],
      }

      const { changes } = evaluateWhatChanged(mockWsData, "2026-10-31")

      const stockouts = changes.find((c) => c.metricId === "out_of_stock_products")
      expect(stockouts).toBeDefined()
      expect(stockouts?.summary).toContain("Oat Milk")
      expect(stockouts?.significance).toBe("high")

      const reorderBreach = changes.find((c) => c.metricId === "reorder_threshold_breach")
      expect(reorderBreach).toBeDefined()
      expect(reorderBreach?.summary).toContain("Paper Cups")
    })
  })

  // -------------------------------------------------------------------------
  // 3. SUPPLIER DOMAIN RULES
  // -------------------------------------------------------------------------
  describe("Supplier Domain Rules", () => {
    it("does not infer supplier performance from missing records (suppresses when no data exists)", () => {
      const mockWsData: WorkspaceData = {
        context: baseContext,
        datasets: [{ id: "pos-suppliers", name: "Suppliers", fileName: "sup", rowCount: 1, status: "ready", createdAt: "2026-10-31" }],
        // Row exists but has no dated delivery or purchase records in either comparison window
        rows: [{ datasetId: "pos-suppliers", datasetKind: "suppliers", row: { name: "Acme Supplies", status: "active" } }],
      }

      const { changes } = evaluateWhatChanged(mockWsData, "2026-10-31")

      const supplierChanges = changes.filter((c) => c.domain === "supplier")
      // Invariant: Must NOT manufacture changes when deliveries/purchases are missing
      expect(supplierChanges).toHaveLength(0)
    })

    it("evaluates supplier reliability and late delivery count when dated fulfillment records exist", () => {
      const mockWsData: WorkspaceData = {
        context: baseContext,
        datasets: [{ id: "pos-suppliers", name: "Suppliers", fileName: "sup", rowCount: 4, status: "ready", createdAt: "2026-10-31" }],
        rows: [
          // Current: 2 deliveries, 1 late (50% on-time)
          { datasetId: "pos-suppliers", datasetKind: "suppliers", row: { delivered_date: "2026-10-10", is_late: false, supplier: "Bean Co" } },
          { datasetId: "pos-suppliers", datasetKind: "suppliers", row: { delivered_date: "2026-10-15", is_late: true, supplier: "Bean Co" } },

          // Previous: 2 deliveries, 0 late (100% on-time)
          { datasetId: "pos-suppliers", datasetKind: "suppliers", row: { delivered_date: "2026-09-10", is_late: false, supplier: "Bean Co" } },
          { datasetId: "pos-suppliers", datasetKind: "suppliers", row: { delivered_date: "2026-09-20", is_late: false, supplier: "Bean Co" } },
        ],
      }

      const { changes } = evaluateWhatChanged(mockWsData, "2026-10-31")

      const reliability = changes.find((c) => c.metricId === "supplier_reliability_rate")
      expect(reliability).toBeDefined()
      // Current 50%, Previous 100% => Delta -50 points
      expect(reliability?.currentValue).toBe(50)
      expect(reliability?.previousValue).toBe(100)
      expect(reliability?.absoluteDelta).toBe(-50)
      expect(reliability?.direction).toBe("decreased")
      expect(reliability?.significance).toBe("high")
    })
  })

  // -------------------------------------------------------------------------
  // 4. EXPENSE DOMAIN RULES
  // -------------------------------------------------------------------------
  describe("Expense Domain Rules", () => {
    it("detects new category appeared and category disappeared without using unsupported 'waste' or 'savings' claims", () => {
      const mockWsData: WorkspaceData = {
        context: baseContext,
        datasets: [{ id: "pos-expenses", name: "POS Expenses", fileName: "exp", rowCount: 3, status: "ready", createdAt: "2026-10-31" }],
        rows: [
          // Current window: "Software" category appeared ($1200), "Rent" ($3000)
          { datasetId: "pos-expenses", datasetKind: "finance", row: { date: "2026-10-05", amount: 1200, category: "Software" } },
          { datasetId: "pos-expenses", datasetKind: "finance", row: { date: "2026-10-06", amount: 3000, category: "Rent" } },

          // Previous window: "Rent" ($3000), "Consulting" ($2000 - disappeared in current window)
          { datasetId: "pos-expenses", datasetKind: "finance", row: { date: "2026-09-05", amount: 3000, category: "Rent" } },
          { datasetId: "pos-expenses", datasetKind: "finance", row: { date: "2026-09-06", amount: 2000, category: "Consulting" } },
        ],
      }

      const { changes } = evaluateWhatChanged(mockWsData, "2026-10-31")

      const appeared = changes.find((c) => c.metricId === "expense_category_appeared")
      expect(appeared).toBeDefined()
      expect(appeared?.entityName).toBe("Software")
      expect(appeared?.direction).toBe("new")
      expect(appeared?.summary).toContain("$1,200")
      // Factual phrasing
      expect(appeared?.summary).not.toContain("waste")
      expect(appeared?.summary).not.toContain("overspending")

      const disappeared = changes.find((c) => c.metricId === "expense_category_disappeared")
      expect(disappeared).toBeDefined()
      expect(disappeared?.entityName).toBe("Consulting")
      expect(disappeared?.direction).toBe("resolved")
      expect(disappeared?.summary).toContain("0 in current 30 days")
      expect(disappeared?.summary).not.toContain("savings")
    })
  })

  // -------------------------------------------------------------------------
  // 5. CUSTOMER DOMAIN RULES
  // -------------------------------------------------------------------------
  describe("Customer Domain Rules", () => {
    it("reports customer activity hiatus without making unsubstantiated permanent churn claims", () => {
      const mockWsData: WorkspaceData = {
        context: baseContext,
        datasets: [{ id: "pos-sales", name: "Sales", fileName: "sales", rowCount: 3, status: "ready", createdAt: "2026-10-31" }],
        rows: [
          // Current: only Customer A
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-10-10", customer_id: "cust-A", total_amount: 1500 } },

          // Previous: Customer A ($1000) and Customer B ($2500)
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-09-10", customer_id: "cust-A", total_amount: 1000 } },
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-09-12", customer_id: "cust-B", total_amount: 2500 } },
        ],
      }

      const { changes } = evaluateWhatChanged(mockWsData, "2026-10-31")

      const custHiatus = changes.find((c) => c.metricId === "customer_activity_hiatus")
      expect(custHiatus).toBeDefined()
      expect(custHiatus?.entityName).toBe("cust-B")
      expect(custHiatus?.summary).toContain("0 recorded orders in current window")
      // Critical invariant: Evidence explicitly clarifies that a single window hiatus is NOT proven churn
      expect(custHiatus?.evidence[0]?.detail).toContain("does not establish permanent churn")
    })

    it("evaluates revenue concentration shift when top customer share increases", () => {
      const mockWsData: WorkspaceData = {
        context: baseContext,
        datasets: [{ id: "pos-sales", name: "Sales", fileName: "sales", rowCount: 4, status: "ready", createdAt: "2026-10-31" }],
        rows: [
          // Current: Customer A is $8000 out of $10000 (80% concentration)
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-10-10", customer_id: "cust-A", total_amount: 8000 } },
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-10-15", customer_id: "cust-B", total_amount: 2000 } },

          // Previous: Customer A is $3000 out of $10000, Customer B is $7000 (top customer B is 70% concentration)
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-09-10", customer_id: "cust-A", total_amount: 3000 } },
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-09-15", customer_id: "cust-B", total_amount: 7000 } },
        ],
      }

      const { changes } = evaluateWhatChanged(mockWsData, "2026-10-31")

      const concentration = changes.find((c) => c.metricId === "top_customer_concentration_share")
      expect(concentration).toBeDefined()
      // Current 80%, Previous 70% => Delta +10 points
      expect(concentration?.currentValue).toBe(80)
      expect(concentration?.previousValue).toBe(70)
      expect(concentration?.absoluteDelta).toBe(10)
    })
  })

  // -------------------------------------------------------------------------
  // 6. CROSS-DOMAIN OBSERVATION & SAFETY
  // -------------------------------------------------------------------------
  describe("Cross-Domain Observation & Non-Causal Safety", () => {
    it("flags co-occurring observations with explicit non-causal safety disclaimers", () => {
      const mockWsData: WorkspaceData = {
        context: baseContext,
        datasets: [
          { id: "pos-sales", name: "Sales", fileName: "sales", rowCount: 3, status: "ready", createdAt: "2026-10-31" },
          { id: "pos-inventory", name: "Inventory", fileName: "inv", rowCount: 1, status: "ready", createdAt: "2026-10-31" },
        ],
        rows: [
          // Current: Revenue contracted ($1000 vs $5000)
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-10-15", total_amount: 1000, product: "Espresso" } },
          // Out of stock product
          { datasetId: "pos-inventory", datasetKind: "inventory", row: { name: "Espresso", stock_quantity: 0, reorder_level: 5 } },
          // Previous sales ($5000)
          { datasetId: "pos-sales", datasetKind: "sales", row: { date: "2026-09-15", total_amount: 5000, product: "Espresso", quantity: 50 } },
        ],
      }

      const { changes, relatedObservations } = evaluateWhatChanged(mockWsData, "2026-10-31")

      expect(changes.length).toBeGreaterThan(0)
      expect(relatedObservations).toHaveLength(1)
      const obs = relatedObservations[0]
      expect(obs.domainPair).toBe("Revenue & Inventory")
      expect(obs.observationStatement).toContain("occurred during the same 30-day comparison window")
      // Non-causal disclaimer verified
      expect(obs.safetyDisclaimer).toContain("Correlation does not prove causation")
    })
  })
})
