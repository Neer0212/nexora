import { describe, expect, it } from "vitest"
import { resolveSiteUrl } from "@/lib/site-url"

describe("canonical site identity", () => {
  it("keeps localhost for development", () => {
    expect(resolveSiteUrl({ nodeEnv: "development" })).toBe("http://localhost:3000")
  })
  it("uses the stable public site in production builds and Vercel Preview", () => {
    expect(resolveSiteUrl({ nodeEnv: "production" })).toBe("https://nexora-ten-beta.vercel.app")
    expect(resolveSiteUrl({ vercel: "1" })).toBe("https://nexora-ten-beta.vercel.app")
  })
  it("preserves explicit public overrides and normalizes trailing slash", () => {
    expect(resolveSiteUrl({ siteUrl: "https://business.example/", nodeEnv: "production" })).toBe("https://business.example")
  })
  it.each(["http://localhost:3000", "http://127.0.0.1", "http://[::1]", "https://nexora-preview-team.vercel.app", "invalid", "javascript:alert(1)", "https://user:pass@example.com"])("rejects unsafe deployed canonical base %s", (siteUrl) => {
    expect(resolveSiteUrl({ siteUrl, nodeEnv: "production" })).toBe("https://nexora-ten-beta.vercel.app")
  })
})
