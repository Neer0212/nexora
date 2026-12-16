/**
 * Phase 2.5 permission matrix approved by the Product Owner.
 * Keep the database capability helper aligned with this matrix.
 * Manager and staff are not supported schema roles; unknown roles fail closed.
 */
export const WORKSPACE_CAPABILITIES = [
  "read", "customers.write", "suppliers.write", "sales.create", "returns.create",
  "products.write", "stock.adjust", "purchases.write", "purchases.receive",
  "expenses.write", "governance.manage", "recommendations.refresh",
  "recommendations.transition", "autopilot.propose", "autopilot.approve",
  "autopilot.simulate", "workspace.manage",
] as const

export type WorkspaceCapability = typeof WORKSPACE_CAPABILITIES[number]
export type WorkspaceRole = "owner" | "admin" | "member" | "viewer"

const capabilities = new Set<string>(WORKSPACE_CAPABILITIES)
const memberCapabilities = new Set<WorkspaceCapability>([
  "read", "customers.write", "suppliers.write", "sales.create", "returns.create",
  "purchases.write", "purchases.receive", "expenses.write",
])

export function canPerform(
  role: string | null | undefined,
  capability: WorkspaceCapability,
): boolean {
  if (!capabilities.has(capability)) return false
  switch (role) {
    case "owner":
    case "admin":
      return true
    case "member":
      return memberCapabilities.has(capability)
    case "viewer":
      return capability === "read"
    default:
      return false
  }
}

export function assertPermission(
  role: string | null | undefined,
  capability: WorkspaceCapability,
): void {
  if (!canPerform(role, capability)) {
    throw new Error("Permission denied for this operation.")
  }
}
