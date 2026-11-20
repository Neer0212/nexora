import { z } from "zod"
import { getWorkspaceContext } from "@/lib/workspace-data"
import { assertPermission, type WorkspaceCapability } from "@/lib/permissions"

export const quantitySchema = z.number().finite().positive().max(1_000_000_000).refine(value => /^\d+(\.\d{1,3})?$/.test(String(value)), "Quantity supports at most three decimal places")
export const moneySchema = z.number().finite().min(0).max(999_999_999_999.99)
export const requestKeySchema = z.string().uuid()
export const optionalDateSchema = z.union([z.iso.date(), z.literal("")]).optional()

export async function requirePOSPermission(businessId: string, capability: WorkspaceCapability) {
  const context = await getWorkspaceContext().catch(() => null)
  if (!context || context.businessId !== businessId) throw new Error("Unauthorized workspace")
  assertPermission(context.role, capability)
  return context
}

export function actionError(error: unknown): string {
  return error instanceof Error ? error.message : "The operation failed. Please retry."
}

export function validRpcId(value: unknown): value is string {
  return z.string().uuid().safeParse(value).success
}
