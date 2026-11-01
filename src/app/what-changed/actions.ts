/**
 * Nexora — What Changed Server Actions (Phase 3F)
 *
 * Evidence-first, multi-tenant Server Actions for computing,
 * filtering, and delivering period-over-period operational changes.
 */

"use server"

import { getWorkspaceContext, getWorkspaceData } from "@/lib/workspace-data"
import { evaluateWhatChanged } from "@/lib/what-changed-engine"
import type {
  ChangeRecord,
  WhatChangedOverview,
  WhatChangedFilterState,
  RelatedChangeAssociation,
} from "@/lib/what-changed-types"

export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string }

export interface WhatChangedResultData {
  changes: ChangeRecord[]
  overview: WhatChangedOverview
  relatedObservations: RelatedChangeAssociation[]
  currencyCode: string
  businessName: string
}

/**
 * Fetch and compute verified operational changes for the authenticated workspace.
 */
export async function getWhatChangedData(
  filters?: WhatChangedFilterState,
  explicitBusinessId?: string | null
): Promise<ActionResult<WhatChangedResultData>> {
  try {
    const context = await getWorkspaceContext()

    if (explicitBusinessId && explicitBusinessId !== context.businessId) {
      return { success: false, error: "Access denied to requested business workspace." }
    }

    const wsData = await getWorkspaceData()
    const { changes, overview, relatedObservations } = evaluateWhatChanged(wsData)

    // Apply filtering in memory
    let filteredChanges = [...changes]

    if (filters?.domain && filters.domain !== "all") {
      filteredChanges = filteredChanges.filter((c) => c.domain === filters.domain)
    }

    if (filters?.direction && filters.direction !== "all") {
      filteredChanges = filteredChanges.filter((c) => c.direction === filters.direction)
    }

    if (filters?.significance && filters.significance !== "all") {
      filteredChanges = filteredChanges.filter((c) => c.significance === filters.significance)
    }

    if (filters?.searchQuery && filters.searchQuery.trim().length > 0) {
      const q = filters.searchQuery.trim().toLowerCase()
      filteredChanges = filteredChanges.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.summary.toLowerCase().includes(q) ||
          (c.entityName && c.entityName.toLowerCase().includes(q)) ||
          c.domain.toLowerCase().includes(q)
      )
    }

    return {
      success: true,
      data: {
        changes: filteredChanges,
        overview,
        relatedObservations,
        currencyCode: context.currencyCode || "USD",
        businessName: context.businessName || "My Business",
      },
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load What Changed intelligence."
    return { success: false, error: message }
  }
}
