import { vi } from "vitest"

export const BIZ = "10000000-0000-4000-8000-000000000001"
export const PRODUCT = "20000000-0000-4000-8000-000000000001"
export const RECORD = "30000000-0000-4000-8000-000000000001"
export const KEY = "40000000-0000-4000-8000-000000000001"

export const chain = {
  select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
  or: vi.fn().mockReturnThis(), insert: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(),
  delete: vi.fn().mockReturnThis(), single: vi.fn(), limit: vi.fn(), then: vi.fn(),
}
export const client = { from: vi.fn<(table: string) => typeof chain>().mockReturnValue(chain), rpc: vi.fn(), auth: { getUser: vi.fn() } }
export const mocks = { createClient: vi.fn(async () => client), getWorkspaceContext: vi.fn() }

export function resetPOSMocks(role = "owner") {
  vi.clearAllMocks()
  for (const name of ["select", "eq", "order", "or", "insert", "update", "delete"] as const) chain[name].mockReturnThis()
  mocks.createClient.mockResolvedValue(client)
  mocks.getWorkspaceContext.mockResolvedValue({ businessId: BIZ, role })
  client.rpc.mockReset().mockResolvedValue({ data: RECORD, error: null })
  client.auth.getUser.mockResolvedValue({ data: { user: { id: RECORD } } })
  chain.single.mockReset().mockResolvedValue({ data: { id: RECORD, order_number: "ORD-stored", total_amount: 210 }, error: null })
  chain.limit.mockReset().mockResolvedValue({ data: [], error: null })
  chain.then.mockReset().mockImplementation(resolve => resolve({ data: [], error: null }))
}
