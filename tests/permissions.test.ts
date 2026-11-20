import { describe, expect, it } from "vitest"
import { assertPermission, canPerform, type WorkspaceCapability } from "@/lib/permissions"

const operational: WorkspaceCapability[] = [
  "customers.write", "suppliers.write", "sales.create", "returns.create",
  "purchases.write", "purchases.receive", "expenses.write",
]
const privileged: WorkspaceCapability[] = [
  "products.write", "stock.adjust", "governance.manage", "recommendations.refresh",
  "recommendations.transition", "autopilot.propose", "autopilot.approve",
  "autopilot.simulate", "workspace.manage",
]

describe("Product Owner approved workspace permission matrix", () => {
  it.each(["owner", "admin"])("allows %s to administer and operate the workspace", role => {
    for (const capability of ["read", ...operational, ...privileged] as WorkspaceCapability[]) {
      expect(canPerform(role, capability)).toBe(true)
      expect(() => assertPermission(role, capability)).not.toThrow()
    }
  })

  it.each(operational)("allows member routine operation %s", capability => {
    expect(canPerform("member", capability)).toBe(true)
  })

  it.each(privileged)("denies member privileged operation %s", capability => {
    expect(canPerform("member", capability)).toBe(false)
    expect(() => assertPermission("member", capability)).toThrow("Permission denied")
  })

  it("allows viewer reads and denies every mutation", () => {
    expect(canPerform("viewer", "read")).toBe(true)
    for (const capability of [...operational, ...privileged]) expect(canPerform("viewer", capability)).toBe(false)
  })

  it.each(["manager", "staff", "unknown", "Owner", "", undefined, null])("rejects unsupported role %s", role => {
    expect(canPerform(role, "read")).toBe(false)
    expect(canPerform(role, "sales.create")).toBe(false)
    expect(canPerform(role, "workspace.manage")).toBe(false)
  })

  it("denies unknown capabilities even to administrators", () => {
    expect(canPerform("owner", "arbitrary.write" as WorkspaceCapability)).toBe(false)
  })
})
