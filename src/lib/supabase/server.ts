import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { createStagingFetch, getSupabaseConfiguration } from "./config.mjs"

export async function createClient() {
  const config = getSupabaseConfiguration()
  const cookieStore = await cookies()

  return createServerClient(
    config.url,
    config.publishableKey,
    {
      global: { fetch: createStagingFetch() },
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },

        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(
              ({ name, value, options }) => {
                cookieStore.set(name, value, options)
              }
            )
          } catch {
            // Server Components cannot always write cookies.
            // Middleware handles session refresh.
          }
        },
      },
    }
  )
}

