/**
 * Tests for detectWorkspaceSourceComposition in src/lib/provenance.ts
 *
 * Covers: operational-only, uploaded-only, demo-only, mixed-source,
 * empty, unknown-source, and edge cases.
 */

import { describe, it, expect } from "vitest"
import { detectWorkspaceSourceComposition } from "../src/lib/provenance"

type Dataset = { id: string; name?: string; fileName?: string; source_type?: string | null }
type Row = { datasetId: string }

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const operationalDatasets: Dataset[] = [
  { id: "pos-sales", name: "POS Sales Data", fileName: "pos-system" },
  { id: "pos-inventory", name: "POS Inventory Data", fileName: "pos-system" },
  { id: "pos-suppliers", name: "Operational Suppliers", fileName: "operational-ledger" },
]

const uploadedDatasets: Dataset[] = [
  { id: "uuid-sheet-1", name: "Q3 Revenue Sheet", fileName: "q3-revenue.xlsx", source_type: null },
  { id: "uuid-sheet-2", name: "Product Catalogue", fileName: "products.csv", source_type: null },
]

const demoDatasets: Dataset[] = [
  { id: "uuid-demo-1", name: "Demo Sales Data", fileName: "demo-sales.csv", source_type: "demo" },
  { id: "uuid-demo-2", name: "Sample Inventory", fileName: "sample-inventory.csv", source_type: null },
]

const posSourceTypeDataset: Dataset[] = [
  { id: "some-other-id", name: "POS Export", fileName: "export.csv", source_type: "pos" },
]

// ---------------------------------------------------------------------------
// Empty / no data
// ---------------------------------------------------------------------------

describe("detectWorkspaceSourceComposition — empty", () => {
  it("returns No Data Connected when rows array is empty", () => {
    const result = detectWorkspaceSourceComposition([], [])
    expect(result.type).toBe("empty")
    expect(result.label).toBe("No Data Connected")
    expect(result.operationalRows).toBe(0)
    expect(result.uploadedRows).toBe(0)
    expect(result.demoRows).toBe(0)
  })

  it("returns No Data Connected when rows is empty even with datasets", () => {
    const result = detectWorkspaceSourceComposition(operationalDatasets, [])
    expect(result.type).toBe("empty")
    expect(result.label).toBe("No Data Connected")
  })
})

// ---------------------------------------------------------------------------
// Operational-only
// ---------------------------------------------------------------------------

describe("detectWorkspaceSourceComposition — operational-only", () => {
  it("classifies pos-* rows as operational", () => {
    const rows: Row[] = [
      { datasetId: "pos-sales" },
      { datasetId: "pos-sales" },
      { datasetId: "pos-inventory" },
    ]
    const result = detectWorkspaceSourceComposition(operationalDatasets, rows)
    expect(result.type).toBe("operational")
    expect(result.label).toBe("Operational Ledger")
    expect(result.operationalRows).toBe(3)
    expect(result.uploadedRows).toBe(0)
    expect(result.demoRows).toBe(0)
  })

  it("classifies source_type=pos datasets as operational even without pos- prefix", () => {
    const rows: Row[] = [{ datasetId: "some-other-id" }, { datasetId: "some-other-id" }]
    const result = detectWorkspaceSourceComposition(posSourceTypeDataset, rows)
    expect(result.type).toBe("operational")
    expect(result.operationalRows).toBe(2)
  })

  it("detail mentions live operational records count", () => {
    const rows: Row[] = [{ datasetId: "pos-sales" }]
    const result = detectWorkspaceSourceComposition(operationalDatasets, rows)
    expect(result.detail).toContain("1")
    expect(result.detail).toContain("operational")
  })
})

// ---------------------------------------------------------------------------
// Uploaded-only
// ---------------------------------------------------------------------------

describe("detectWorkspaceSourceComposition — uploaded-only", () => {
  it("classifies non-pos non-demo rows from known datasets as uploaded", () => {
    const rows: Row[] = [
      { datasetId: "uuid-sheet-1" },
      { datasetId: "uuid-sheet-1" },
      { datasetId: "uuid-sheet-2" },
    ]
    const result = detectWorkspaceSourceComposition(uploadedDatasets, rows)
    expect(result.type).toBe("sheets")
    expect(result.label).toBe("Connected Sheets")
    expect(result.uploadedRows).toBe(3)
    expect(result.operationalRows).toBe(0)
    expect(result.demoRows).toBe(0)
  })

  it("detail mentions rows across connected datasets", () => {
    const rows: Row[] = [{ datasetId: "uuid-sheet-1" }]
    const result = detectWorkspaceSourceComposition(uploadedDatasets, rows)
    expect(result.detail).toContain("1")
    expect(result.detail).toContain("connected")
  })
})

// ---------------------------------------------------------------------------
// Demo-only
// ---------------------------------------------------------------------------

describe("detectWorkspaceSourceComposition — demo-only", () => {
  it("classifies rows with source_type=demo as demo", () => {
    const rows: Row[] = [{ datasetId: "uuid-demo-1" }, { datasetId: "uuid-demo-1" }]
    const result = detectWorkspaceSourceComposition(demoDatasets, rows)
    expect(result.type).toBe("demo")
    expect(result.label).toBe("Demo Data")
    expect(result.demoRows).toBe(2)
    expect(result.operationalRows).toBe(0)
    expect(result.uploadedRows).toBe(0)
  })

  it("classifies rows from datasets named 'Sample...' as demo", () => {
    const sampleDs: Dataset[] = [
      { id: "uuid-demo-2", name: "Sample Inventory", fileName: "sample-inventory.csv", source_type: null },
    ]
    const rows: Row[] = [{ datasetId: "uuid-demo-2" }]
    const result = detectWorkspaceSourceComposition(sampleDs, rows)
    // "sample" in name → demo
    expect(result.type).toBe("demo")
    expect(result.demoRows).toBe(1)
  })

  it("classifies rows from datasets with 'demo' in filename as demo", () => {
    const fileDs: Dataset[] = [
      { id: "uuid-demo-3", name: "Sales Data", fileName: "demo-data.csv", source_type: null },
    ]
    const rows: Row[] = [{ datasetId: "uuid-demo-3" }]
    const result = detectWorkspaceSourceComposition(fileDs, rows)
    expect(result.type).toBe("demo")
  })
})

// ---------------------------------------------------------------------------
// Unknown-source rows
// ---------------------------------------------------------------------------

describe("detectWorkspaceSourceComposition — unknown source", () => {
  it("rows referencing a dataset not in the map are counted as unknown, not upload", () => {
    const rows: Row[] = [{ datasetId: "nonexistent-uuid" }]
    // No datasets passed — row cannot be resolved
    const result = detectWorkspaceSourceComposition([], rows)
    // All rows are unknown → type should be empty (no verified data)
    expect(result.type).toBe("empty")
    expect(result.unknownRows).toBe(1)
    expect(result.uploadedRows).toBe(0)
    expect(result.operationalRows).toBe(0)
    // Detail should NOT say it's operational or uploaded
    expect(result.label).toBe("No Data Connected")
  })

  it("mixed known-upload and unknown rows produce hybrid label", () => {
    const rows: Row[] = [
      { datasetId: "uuid-sheet-1" },       // known upload
      { datasetId: "nonexistent-uuid" },    // unknown
    ]
    const result = detectWorkspaceSourceComposition(uploadedDatasets, rows)
    expect(result.type).toBe("hybrid")
    expect(result.label).toBe("Hybrid")
    expect(result.uploadedRows).toBe(1)
    expect(result.unknownRows).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// Mixed / Hybrid
// ---------------------------------------------------------------------------

describe("detectWorkspaceSourceComposition — hybrid", () => {
  it("operational + uploaded rows → Hybrid", () => {
    const allDs = [...operationalDatasets, ...uploadedDatasets]
    const rows: Row[] = [
      { datasetId: "pos-sales" },
      { datasetId: "uuid-sheet-1" },
    ]
    const result = detectWorkspaceSourceComposition(allDs, rows)
    expect(result.type).toBe("hybrid")
    expect(result.label).toBe("Hybrid")
    expect(result.operationalRows).toBe(1)
    expect(result.uploadedRows).toBe(1)
  })

  it("operational + demo rows → Hybrid", () => {
    const allDs = [...operationalDatasets, ...demoDatasets]
    const rows: Row[] = [
      { datasetId: "pos-sales" },
      { datasetId: "uuid-demo-1" },
    ]
    const result = detectWorkspaceSourceComposition(allDs, rows)
    expect(result.type).toBe("hybrid")
    expect(result.operationalRows).toBe(1)
    expect(result.demoRows).toBe(1)
  })

  it("uploaded + demo rows → Hybrid", () => {
    const allDs = [...uploadedDatasets, ...demoDatasets]
    const rows: Row[] = [
      { datasetId: "uuid-sheet-1" },
      { datasetId: "uuid-demo-1" },
    ]
    const result = detectWorkspaceSourceComposition(allDs, rows)
    expect(result.type).toBe("hybrid")
    expect(result.uploadedRows).toBe(1)
    expect(result.demoRows).toBe(1)
  })

  it("all three source types → Hybrid with correct counts", () => {
    const allDs = [...operationalDatasets, ...uploadedDatasets, ...demoDatasets]
    const rows: Row[] = [
      { datasetId: "pos-sales" },
      { datasetId: "uuid-sheet-1" },
      { datasetId: "uuid-demo-1" },
    ]
    const result = detectWorkspaceSourceComposition(allDs, rows)
    expect(result.type).toBe("hybrid")
    expect(result.operationalRows).toBe(1)
    expect(result.uploadedRows).toBe(1)
    expect(result.demoRows).toBe(1)
    expect(result.detail).toContain("operational")
    expect(result.detail).toContain("uploaded")
    expect(result.detail).toContain("demo")
  })

  it("hybrid detail does not say 'No data connected'", () => {
    const allDs = [...operationalDatasets, ...uploadedDatasets]
    const rows: Row[] = [{ datasetId: "pos-sales" }, { datasetId: "uuid-sheet-1" }]
    const result = detectWorkspaceSourceComposition(allDs, rows)
    expect(result.detail).not.toContain("No data")
    expect(result.label).not.toBe("No Data Connected")
  })
})

// ---------------------------------------------------------------------------
// Edge cases
// ---------------------------------------------------------------------------

describe("detectWorkspaceSourceComposition — edge cases", () => {
  it("dataset with source_type=null and no demo indicators → upload", () => {
    const ds: Dataset[] = [
      { id: "uuid-plain", name: "Revenue Report", fileName: "revenue.csv", source_type: null },
    ]
    const rows: Row[] = [{ datasetId: "uuid-plain" }]
    const result = detectWorkspaceSourceComposition(ds, rows)
    expect(result.type).toBe("sheets")
    expect(result.uploadedRows).toBe(1)
  })

  it("100 operational rows are all classified correctly", () => {
    const rows: Row[] = Array.from({ length: 100 }, () => ({ datasetId: "pos-sales" }))
    const result = detectWorkspaceSourceComposition(operationalDatasets, rows)
    expect(result.operationalRows).toBe(100)
    expect(result.uploadedRows).toBe(0)
    expect(result.demoRows).toBe(0)
    expect(result.type).toBe("operational")
  })

  it("source composition label is never 'Operational Ledger' when data is absent", () => {
    const result = detectWorkspaceSourceComposition([], [])
    expect(result.label).not.toBe("Operational Ledger")
  })
})
