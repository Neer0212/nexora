import { describe, it, expect, vi, afterEach } from "vitest"
import nextConfig from "@/../next.config"

describe("Phase 2 Remediation — HTTP Security Headers & CSP Configuration", () => {
  afterEach(() => vi.unstubAllEnvs())
  it("defines comprehensive security headers for all application routes", async () => {
    expect(typeof nextConfig.headers).toBe("function")
    if (typeof nextConfig.headers !== "function") return

    const headerConfigs = await nextConfig.headers()
    expect(headerConfigs).toBeInstanceOf(Array)
    expect(headerConfigs.length).toBeGreaterThan(0)

    const globalConfig = headerConfigs.find((c) => c.source === "/(.*)")
    expect(globalConfig).toBeDefined()
    if (!globalConfig) return

    const headersMap = new Map(globalConfig.headers.map((h) => [h.key.toLowerCase(), h.value]))

    // 1. Content Security Policy
    expect(headersMap.has("content-security-policy")).toBe(true)
    const csp = headersMap.get("content-security-policy")!
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("connect-src")
    expect(csp).toContain("https://zhkvjxttphydtzpbraak.supabase.co")
    expect(csp).toContain("wss://zhkvjxttphydtzpbraak.supabase.co")
    expect(csp).not.toContain("*.supabase.co")
    expect(csp).not.toContain("ymoavopubdtkvfrcsjal")

    // 2. Clickjacking Protection
    expect(headersMap.get("x-frame-options")).toBe("DENY")

    // 3. MIME-Type Sniffing Protection
    expect(headersMap.get("x-content-type-options")).toBe("nosniff")

    // 4. Referrer Policy
    expect(headersMap.get("referrer-policy")).toBe("strict-origin-when-cross-origin")

    // 5. Strict-Transport-Security (HSTS)
    expect(headersMap.get("strict-transport-security")).toContain("max-age=63072000")

    // 6. Permissions Policy
    expect(headersMap.has("permissions-policy")).toBe(true)
    const permissions = headersMap.get("permissions-policy")!
    expect(permissions).toContain("camera=()")
    expect(permissions).toContain("microphone=()")
    expect(permissions).toContain("geolocation=()")

    // 6. Verify absence of global wildcard CORS
    expect(headersMap.has("access-control-allow-origin")).toBe(false)
  })

  it("excludes unsafe-eval from the production CSP while retaining required connections", async () => {
    vi.stubEnv("NODE_ENV", "production")
    const rules = await nextConfig.headers!()
    const csp = rules[0].headers.find(header => header.key === "Content-Security-Policy")!.value
    expect(csp).not.toContain("'unsafe-eval'")
    expect(csp).toContain("https://va.vercel-scripts.com")
    expect(csp).toContain("https://vitals.vercel-insights.com")
  })

  it("permits eval only for local development debugging", async () => {
    vi.stubEnv("NODE_ENV", "development")
    const rules = await nextConfig.headers!()
    expect(rules[0].headers.find(header => header.key === "Content-Security-Policy")!.value).toContain("'unsafe-eval'")
  })
})
