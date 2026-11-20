/** Phase 2.5 execution boundary: production is intentionally not an allowed target. */
export const STAGING_PROJECT_REF = "zhkvjxttphydtzpbraak"
export const STAGING_ORIGIN = `https://${STAGING_PROJECT_REF}.supabase.co`

/**
 * Validate public configuration before constructing any Supabase client.
 * Opaque publishable keys cannot identify their project offline: URL isolation
 * remains mandatory, and a live staging identity check is a separate gate.
 * @param {{ environment?: string, url?: string, publishableKey?: string }} input
 */
export function validateSupabaseConfiguration(input) {
  if (input.environment !== "staging") {
    throw new Error("Supabase execution is disabled. Select the isolated staging environment.")
  }
  let url
  try { url = new URL(input.url ?? "") } catch {
    throw new Error("A valid staging Supabase URL is required.")
  }
  if (url.origin !== STAGING_ORIGIN || url.username || url.password ||
      (url.pathname !== "/" && url.pathname !== "") || url.search || url.hash) {
    throw new Error("Supabase target is not the approved staging project. Execution blocked.")
  }
  const publishableKey = input.publishableKey?.trim() ?? ""
  if (publishableKey.startsWith("sb_publishable_") && publishableKey.length > 30) {
    return { url: STAGING_ORIGIN, publishableKey }
  }
  // Legacy anon keys carry a project reference. Never permit a service-role JWT.
  if (publishableKey.startsWith("eyJ")) {
    try {
      const parts = publishableKey.split(".")
      if (parts.length !== 3 || !parts[2]) throw new Error("Invalid key")
      const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")))
      if (payload.role === "anon" && payload.ref === STAGING_PROJECT_REF) {
        return { url: STAGING_ORIGIN, publishableKey }
      }
    } catch { /* Use a generic message; never echo credentials. */ }
  }
  throw new Error("A staging publishable key or staging anon key is required. Secret and service-role keys are forbidden.")
}

export function getSupabaseConfiguration() {
  // Explicit property access is required for Next.js browser build-time inlining.
  return validateSupabaseConfiguration({
    environment: process.env.NEXT_PUBLIC_NEXORA_ENVIRONMENT,
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  })
}

/**
 * Restrict every HTTP request made by our clients, including auth requests.
 * Disallow redirects so a staging response cannot redirect credentials elsewhere.
 * @param {typeof fetch} [fetchImplementation]
 * @returns {typeof fetch}
 */
export function createStagingFetch(fetchImplementation = globalThis.fetch) {
  return async (input, init) => {
    const address = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
    let url
    try { url = new URL(address) } catch {
      throw new Error("Supabase request target is invalid. Execution blocked.")
    }
    if (url.origin !== STAGING_ORIGIN || url.username || url.password) {
      throw new Error("Supabase request target is not approved staging. Execution blocked.")
    }
    return fetchImplementation(input, { ...init, redirect: "error" })
  }
}
