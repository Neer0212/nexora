import { getSupabaseConfiguration } from "./lib/supabase/config.mjs"

/** Fail before the Next.js server accepts requests, even when npm is bypassed. */
export function register() {
  getSupabaseConfiguration()
}
