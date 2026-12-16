import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { createStagingFetch, getSupabaseConfiguration } from "./src/lib/supabase/config.mjs"

export async function middleware(request: NextRequest) {
  const config = getSupabaseConfiguration()
  let response = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    config.url,
    config.publishableKey,
    {
      global: { fetch: createStagingFetch() },
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },

        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value)
          })

          response = NextResponse.next({
            request,
          })

          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  // Using getSession() instead of getUser() to prevent a network request on 
  // every single navigation which causes Vercel 504 Gateway Timeouts.
  // getSession() will only make a network request if the token needs refreshing.
  await supabase.auth.getSession()

  return response
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
