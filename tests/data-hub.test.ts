import { describe, it, expect } from "vitest"
import {
  isDemoDataset,
  resolveSourceAndSheet,
  resolveOwnerDisplay,
  formatDataQuality,
  getConnectedFeatures,
} from "@/lib/dataset-metadata"

describe("L27 Data Hub Metadata & Traceability", () => {
  describe("isDemoDataset", () => {
    it("identifies demo datasets by source_type", () => {
      expect(isDemoDataset({ source_type: "demo" })).toBe(true)
    })

    it("identifies demo datasets by schema_definition flag", () => {
      expect(isDemoDataset({ schema_definition: { is_demo: true } })).toBe(true)
    })

    it("identifies demo datasets by name containing demo or sample", () => {
      expect(isDemoDataset({ name: "Q3 Retail Demo Orders" })).toBe(true)
      expect(isDemoDataset({ file_name: "sample_inventory.xlsx" })).toBe(true)
    })

    it("returns false for authentic uploaded datasets", () => {
      expect(
        isDemoDataset({
          source_type: "upload",
          name: "FY26 Store Transactions",
          file_name: "transactions_march.csv",
        })
      ).toBe(false)
    })
  })

  describe("resolveSourceAndSheet", () => {
    it("resolves sheet name when present in schema_definition", () => {
      const result = resolveSourceAndSheet({
        source_type: "upload",
        file_name: "multi_sheet_book.xlsx",
        schema_definition: { sheet_name: "Orders_2026" },
      })
      expect(result.source).toBe("Upload")
      expect(result.sheet).toBe("Orders_2026")
      expect(result.display).toBe("Upload · Sheet: Orders_2026")
    })

    it("handles datasets without sheet name honestly", () => {
      const result = resolveSourceAndSheet({
        source_type: "upload",
        file_name: "export.csv",
      })
      expect(result.source).toBe("Upload")
      expect(result.sheet).toBeNull()
      expect(result.display).toBe("Upload")
    })

    it("identifies POS Ledger and Demo Seed sources", () => {
      expect(resolveSourceAndSheet({ source_type: "pos" }).display).toBe("POS Ledger")
      expect(resolveSourceAndSheet({ source_type: "demo" }).display).toBe("Demo Seed")
    })
  })

  describe("resolveOwnerDisplay", () => {
    it("identifies current user as owner with role", () => {
      const owner = resolveOwnerDisplay("usr-1", "usr-1", "owner")
      expect(owner).toBe("You (owner)")
    })

    it("identifies team members using workspace member map", () => {
      const memberMap = new Map([["usr-2", "admin"]])
      const owner = resolveOwnerDisplay("usr-2", "usr-1", "owner", memberMap)
      expect(owner).toBe("Team Member (admin)")
    })

    it("labels null creator as System / Demo Seed without inventing names", () => {
      const owner = resolveOwnerDisplay(null, "usr-1", "owner")
      expect(owner).toBe("System / Demo Seed")
    })
  })

  describe("formatDataQuality", () => {
    it("reports Not assessed when quality_metrics are missing", () => {
      const result = formatDataQuality(null)
      expect(result.assessed).toBe(false)
      expect(result.summary).toBe("Not assessed")
    })

    it("formats 100% valid quality data correctly", () => {
      const result = formatDataQuality({ validPercent: "100.0", missingRows: 0 })
      expect(result.assessed).toBe(true)
      expect(result.validPercent).toBe(100)
      expect(result.missingRows).toBe(0)
      expect(result.summary).toBe("100.0% valid")
      expect(result.statusColor).toBe("emerald")
    })

    it("reports missing rows count when cells are empty", () => {
      const result = formatDataQuality({ validPercent: 91.5, missingRows: 14 })
      expect(result.assessed).toBe(true)
      expect(result.summary).toBe("91.5% valid (14 rows incomplete)")
      expect(result.statusColor).toBe("amber")
    })
  })

  describe("getConnectedFeatures", () => {
    it("maps sales datasets to dashboard, autopsy, changes, and ask", () => {
      const features = getConnectedFeatures("sales")
      const names = features.map((f) => f.name)
      expect(names).toContain("Overview Dashboard")
      expect(names).toContain("Business Autopsy")
      expect(names).toContain("What Changed")
      expect(names).toContain("Ask Nexora")
    })

    it("maps inventory datasets to inventory investigation and alerts", () => {
      const features = getConnectedFeatures("inventory")
      const names = features.map((f) => f.name)
      expect(names).toContain("Inventory Investigation")
      expect(names).toContain("Ask Nexora")
    })

    it("maps suppliers datasets to suppliers investigation", () => {
      const features = getConnectedFeatures("suppliers")
      const names = features.map((f) => f.name)
      expect(names).toContain("Suppliers Investigation")
    })
  })
})
