import { parseEnv } from "node:util"
import { validateSupabaseConfiguration } from "../src/lib/supabase/config.mjs"

/**
 * Resolve an isolated staging configuration. A local staging file takes precedence;
 * hosted builders may provide the same three values through environment variables.
 * In either case, the shared validator enforces the exact staging project and key type.
 * @param {{ localFileContents?: string, processEnvironment?: Record<string, string | undefined> }} input
 */
export function resolveStagingConfiguration({ localFileContents, processEnvironment = {} }) {
  const values = localFileContents === undefined
    ? processEnvironment
    : parseEnv(localFileContents)

  if (localFileContents === undefined && values.NEXT_PUBLIC_NEXORA_ENVIRONMENT !== "staging") {
    throw new Error("Create .env.staging.local or configure the staging environment, Supabase URL, and publishable key in the deployment environment.")
  }

  return validateSupabaseConfiguration({
    environment: values.NEXT_PUBLIC_NEXORA_ENVIRONMENT,
    url: values.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: values.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  })
}
