"use client"

import { FormEvent, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2, AlertCircle, ArrowRight } from "lucide-react"

import { createClient } from "@/lib/supabase/client"
import ThemeSwitcher from "@/components/layout/ThemeSwitcher"

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setError("")
    setLoading(true)

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setError("We couldn't verify your account. Please try again.")
      setLoading(false)
      return
    }

    const { data: membership, error: membershipError } = await supabase
      .from("business_users")
      .select("business_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle()

    if (membershipError) {
      setError(membershipError.message)
      setLoading(false)
      return
    }

    if (membership) {
      router.push("/dashboard")
    } else {
      router.push("/onboarding")
    }

    router.refresh()
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center bg-canvas px-4 py-12 pb-[max(3rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6"><ThemeSwitcher /></div>

      <div className="relative w-full max-w-md">
        {/* Brand header */}
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 transition-transform hover:scale-105"
          >
            <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl shadow-sm">
              <Image
                src="/nexora.logo.png"
                alt="Nexora"
                width={44}
                height={44}
                priority
                className="h-11 w-11 object-contain"
              />
            </div>
            <span className="text-xl font-bold tracking-tight text-text-primary">
              nexora
            </span>
          </Link>
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
            Welcome back
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            Sign in to access your business workspace.
          </p>
        </div>

        {/* Card */}
        <div className="rounded-xl border border-border-default bg-surface p-6 shadow-[var(--elevation-1)] sm:p-8">
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-secondary"
              >
                Business Email
              </label>

              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="min-h-12 w-full rounded-lg border border-border-default bg-canvas px-4 py-3 text-base text-text-primary outline-none transition focus:border-brand-terracotta focus:bg-surface focus:ring-2 focus:ring-focus-ring placeholder:text-text-muted sm:text-sm"
                placeholder="you@company.com"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold uppercase tracking-wider text-text-secondary"
                >
                  Password
                </label>
              </div>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="min-h-12 w-full rounded-lg border border-border-default bg-canvas py-3 pl-4 pr-12 text-base text-text-primary outline-none transition focus:border-brand-terracotta focus:bg-surface focus:ring-2 focus:ring-focus-ring placeholder:text-text-muted sm:text-sm"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-text-muted hover:bg-surface-subtle hover:text-text-secondary transition-colors"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="flex items-center gap-2.5 rounded-lg border border-status-danger-border bg-status-danger-bg p-3 text-sm font-medium text-status-danger-text">
                <AlertCircle className="h-4 w-4 shrink-0 text-status-danger-text" />
                <p>{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-action px-5 py-3.5 text-sm font-semibold text-brand-action-ink transition-colors hover:bg-brand-action-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-7 text-center border-t border-border-subtle pt-6">
            <p className="text-xs text-text-muted">
              Don&apos;t have a workspace yet?{" "}
              <Link
                href="/signup"
                className="font-semibold text-brand-link hover:underline"
              >
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}
