const PUBLIC_SITE_URL = "https://nexora-ten-beta.vercel.app"

/** Canonical identity is stable across deployments; never derive it from VERCEL_URL. */
export function resolveSiteUrl(config: { siteUrl?: string; nodeEnv?: string; vercel?: string } = {}) {
  const deployed = config.vercel === "1" || config.nodeEnv === "production"
  const fallback = deployed ? PUBLIC_SITE_URL : "http://localhost:3000"
  if (!config.siteUrl?.trim()) return fallback
  try {
    const url = new URL(config.siteUrl.trim())
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return fallback
    if (deployed && (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]")) return fallback
    if (deployed && url.hostname.endsWith(".vercel.app") && url.origin !== PUBLIC_SITE_URL) return fallback
    url.search = ""
    url.hash = ""
    return url.toString().replace(/\/$/, "")
  } catch {
    return fallback
  }
}

export const siteUrl = resolveSiteUrl({
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  nodeEnv: process.env.NODE_ENV,
  vercel: process.env.VERCEL,
})
