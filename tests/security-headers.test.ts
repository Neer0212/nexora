import { describe, it, expect } from "vitest"
import nextConfig from "@/../next.config"

describe("Phase 2 Remediation — HTTP Security Headers & CSP Configuration", () => {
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
    expect(csp).toContain("https://*.supabase.co")

    // 2. Clickjacking Protection
    expect(headersMap.get("x-frame-options")).toBe("DENY")

    // 3. MIME-Type Sniffing Protection
    expect(headersMap.get("x-content-type-options")).toBe("nosniff")

    // 4. Referrer Policy
    expect(headersMap.get("referrer-policy")).toBe("strict-origin-when-cross-origin")

    // 5. Permissions Policy
    expect(headersMap.has("permissions-policy")).toBe(true)
    const permissions = headersMap.get("permissions-policy")!
    expect(permissions).toContain("camera=()")
    expect(permissions).toContain("microphone=()")
    expect(permissions).toContain("geolocation=()")

    // 6. Verify absence of global wildcard CORS
    expect(headersMap.has("access-control-allow-origin")).toBe(false)
  })
})
