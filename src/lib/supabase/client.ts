import { createBrowserClient } from "@supabase/ssr"
import { createStagingFetch, getSupabaseConfiguration } from "./config.mjs"

export function createClient() {
  const config = getSupabaseConfiguration()
  return createBrowserClient(
    config.url,
    config.publishableKey,
    { global: { fetch: createStagingFetch() } },
  )
}
