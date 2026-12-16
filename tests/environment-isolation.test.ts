import { afterEach, describe, expect, it, vi } from "vitest"
import {
  createStagingFetch, getSupabaseConfiguration, STAGING_ORIGIN,
  STAGING_PROJECT_REF, validateSupabaseConfiguration,
} from "@/lib/supabase/config.mjs"

// Test fixtures only. No real credentials are used and fetch is always mocked.
const publishableKey = "sb_publishable_local_test_fixture_not_a_credential"
const input = { environment: "staging", url: STAGING_ORIGIN, publishableKey }
const jwt = (payload: Record<string, unknown>) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.test-signature`

afterEach(() => vi.unstubAllEnvs())

describe("Supabase target isolation before client creation", () => {
  it("requires an explicit staging environment", () => {
    expect(() => validateSupabaseConfiguration({ ...input, environment: undefined })).toThrow("disabled")
    expect(() => validateSupabaseConfiguration({ ...input, environment: "production" })).toThrow("disabled")
  })

  it.each([
    "https://ymoavopubdtkvfrcsjal.supabase.co",
    "https://another-project.supabase.co",
    "https://zhkvjxttphydtzpbraak.supabase.co.attacker.invalid",
    "http://zhkvjxttphydtzpbraak.supabase.co",
    `${STAGING_ORIGIN}/unexpected-path`, `${STAGING_ORIGIN}?redirect=1`,
    "https://credential@zhkvjxttphydtzpbraak.supabase.co",
  ])("rejects unapproved or ambiguous origin %s", url => {
    expect(() => validateSupabaseConfiguration({ ...input, url })).toThrow("Execution blocked")
  })

  it("accepts only exact staging origin and public credentials", () => {
    expect(validateSupabaseConfiguration(input)).toEqual({ url: STAGING_ORIGIN, publishableKey })
    expect(validateSupabaseConfiguration({ ...input, url: `${STAGING_ORIGIN}/` }).url).toBe(STAGING_ORIGIN)
  })

  it.each(["", "sb_secret_forbidden", "not-a-public-key", jwt({ role: "service_role", ref: STAGING_PROJECT_REF }), jwt({ role: "anon", ref: "ymoavopubdtkvfrcsjal" })])("rejects missing, privileged, or wrong-project credentials (fixture %s)", key => {
    expect(() => validateSupabaseConfiguration({ ...input, publishableKey: key })).toThrow("Secret and service-role keys are forbidden")
  })

  it("accepts legacy anon JWT only when its project reference matches staging", () => {
    const key = jwt({ role: "anon", ref: STAGING_PROJECT_REF })
    expect(validateSupabaseConfiguration({ ...input, publishableKey: key }).publishableKey).toBe(key)
  })

  it("does not echo secrets in configuration errors", () => {
    const secret = "sb_secret_do_not_print_this_value"
    try { validateSupabaseConfiguration({ ...input, publishableKey: secret }) } catch (error) {
      expect(String(error)).not.toContain(secret)
    }
  })

  it("reads the explicit public variables used by Next.js", () => {
    vi.stubEnv("NEXT_PUBLIC_NEXORA_ENVIRONMENT", "staging")
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", STAGING_ORIGIN)
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", publishableKey)
    expect(getSupabaseConfiguration()).toEqual({ url: STAGING_ORIGIN, publishableKey })
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://ymoavopubdtkvfrcsjal.supabase.co")
    expect(() => getSupabaseConfiguration()).toThrow("Execution blocked")
  })
})

describe("Supabase HTTP request boundary", () => {
  it("rejects production before any network request", async () => {
    const network = vi.fn<typeof fetch>()
    await expect(createStagingFetch(network)("https://ymoavopubdtkvfrcsjal.supabase.co/rest/v1/orders")).rejects.toThrow("Execution blocked")
    expect(network).not.toHaveBeenCalled()
  })

  it("pins auth requests to staging and prevents redirects", async () => {
    const response = new Response("{}")
    const network = vi.fn<typeof fetch>().mockResolvedValue(response)
    await expect(createStagingFetch(network)(`${STAGING_ORIGIN}/auth/v1/user`, { redirect: "follow" })).resolves.toBe(response)
    expect(network).toHaveBeenCalledWith(`${STAGING_ORIGIN}/auth/v1/user`, { redirect: "error" })
  })

  it("applies the same boundary to Request and URL inputs", async () => {
    const network = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}"))
    const guardedFetch = createStagingFetch(network)
    await guardedFetch(new URL(`${STAGING_ORIGIN}/rest/v1/orders`))
    await expect(guardedFetch(new Request("https://example.com"))).rejects.toThrow("Execution blocked")
    expect(network).toHaveBeenCalledTimes(1)
  })
})
