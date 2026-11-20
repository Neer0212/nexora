import { beforeEach, afterEach, describe, expect, it, vi } from "vitest"

const clients = vi.hoisted(() => ({ server: vi.fn(), browser: vi.fn(), cookies: vi.fn() }))
vi.mock("@supabase/ssr", () => ({
  createServerClient: clients.server,
  createBrowserClient: clients.browser,
}))
vi.mock("next/headers", () => ({ cookies: clients.cookies }))

import { createClient as createServer } from "@/lib/supabase/server"
import { createClient as createBrowser } from "@/lib/supabase/client"
import { register } from "@/instrumentation"

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv("NEXT_PUBLIC_NEXORA_ENVIRONMENT", "staging")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ymoavopubdtkvfrcsjal.supabase.co")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_synthetic_unit_test_fixture")
})
afterEach(() => vi.unstubAllEnvs())

describe("Production configuration cannot reach Supabase constructors", () => {
  it("blocks browser construction", () => {
    expect(() => createBrowser()).toThrow("Execution blocked")
    expect(clients.browser).not.toHaveBeenCalled()
  })

  it("blocks server construction before reading session cookies", async () => {
    await expect(createServer()).rejects.toThrow("Execution blocked")
    expect(clients.server).not.toHaveBeenCalled()
    expect(clients.cookies).not.toHaveBeenCalled()
  })

  it("blocks Next.js startup even when the npm launcher is bypassed", () => {
    expect(() => register()).toThrow("Execution blocked")
  })

  it("installs the request guard on a correctly configured browser client", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://zhkvjxttphydtzpbraak.supabase.co")
    createBrowser()
    expect(clients.browser).toHaveBeenCalledWith(
      "https://zhkvjxttphydtzpbraak.supabase.co",
      "sb_publishable_synthetic_unit_test_fixture",
      { global: { fetch: expect.any(Function) } },
    )
  })
})
