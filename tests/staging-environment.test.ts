import { describe, expect, it } from "vitest"
import { spawnSync } from "node:child_process"
import { createStagingEnvironment } from "../scripts/staging-environment.mjs"
import { resolveStagingConfiguration } from "../scripts/staging-config.mjs"

const config = {
  url: "https://zhkvjxttphydtzpbraak.supabase.co",
  publishableKey: "sb_publishable_synthetic_test_fixture",
}

describe("isolated Next.js child environment", () => {
  it("neutralizes inherited privileged credentials without allowing dotenv fallback", () => {
    const original = { PATH: "runtime-path", SUPABASE_SERVICE_ROLE_KEY: "synthetic-secret", PGHOST: "unapproved-host" }
    const environment = createStagingEnvironment(original, [], config)
    expect(environment.SUPABASE_SERVICE_ROLE_KEY).toBe("")
    expect(environment.PGHOST).toBe("")
    expect(environment.PATH).toBe("runtime-path")
    expect(original.SUPABASE_SERVICE_ROLE_KEY).toBe("synthetic-secret")
  })

  it("masks database credentials that only exist in Next.js dotenv files", () => {
    const environment = createStagingEnvironment({}, [{
      NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY: "synthetic-secret",
      DATABASE_URL: "synthetic-url",
      SUPABASE_DB_PASSWORD: "synthetic-password",
      SUPABASE_PROJECT_ID: "unapproved-project",
      PGHOSTADDR: "unapproved-host",
      PGSERVICEFILE: "unapproved-service",
    }], config)
    for (const key of ["NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY", "DATABASE_URL", "SUPABASE_DB_PASSWORD", "SUPABASE_PROJECT_ID", "PGHOSTADDR", "PGSERVICEFILE"]) {
      expect(environment[key]).toBe("")
    }
  })

  it("pins the public configuration after masking every other Supabase setting", () => {
    const environment = createStagingEnvironment({
      NEXT_PUBLIC_SUPABASE_URL: "https://unapproved.invalid",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "unapproved-key",
    }, [], config)
    expect(environment.NEXT_PUBLIC_NEXORA_ENVIRONMENT).toBe("staging")
    expect(environment.NEXT_PUBLIC_SUPABASE_URL).toBe(config.url)
    expect(environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).toBe(config.publishableKey)
    expect(environment.NEXT_TELEMETRY_DISABLED).toBe("1")
  })

  it("prevents the installed Next.js dotenv loader from restoring a masked secret", () => {
    const environment = createStagingEnvironment(process.env, [{ SUPABASE_SERVICE_ROLE_KEY: "synthetic-secret" }], config)
    const result = spawnSync(process.execPath, ["-e", `
      const assert = require('node:assert/strict');
      const { processEnv } = require('@next/env');
      processEnv([{ path: '.env.local', env: {}, contents:
        'SUPABASE_SERVICE_ROLE_KEY=synthetic-secret\\nNEXT_PUBLIC_SUPABASE_URL=https://unapproved.invalid'
      }], undefined, console, true);
      assert.equal(process.env.SUPABASE_SERVICE_ROLE_KEY, '');
      assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, 'https://zhkvjxttphydtzpbraak.supabase.co');
      process.stdout.write('dotenv-isolated');
    `], { env: { ...environment, NODE_ENV: "test" }, encoding: "utf8", windowsHide: true })
    expect(result.status, result.stderr || result.error?.message).toBe(0)
    expect(result.stdout).toBe("dotenv-isolated")
  })
})

describe("staging configuration resolution", () => {
  const stagingEnv = {
    NEXT_PUBLIC_NEXORA_ENVIRONMENT: "staging",
    NEXT_PUBLIC_SUPABASE_URL: config.url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: config.publishableKey,
  }

  it("accepts the validated staging values from a hosted build environment", () => {
    expect(resolveStagingConfiguration({ processEnvironment: stagingEnv })).toEqual(config)
  })

  it("keeps a local staging file authoritative over inherited environment variables", () => {
    const contents = Object.entries(stagingEnv).map(([key, value]) => `${key}=${value}`).join("\\n")
    expect(resolveStagingConfiguration({
      localFileContents: contents,
      processEnvironment: {
        NEXT_PUBLIC_NEXORA_ENVIRONMENT: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://unapproved.invalid",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "unapproved",
      },
    })).toEqual(config)
  })

  it("rejects missing or non-staging hosted configuration", () => {
    expect(() => resolveStagingConfiguration({ processEnvironment: {} })).toThrow(/configure the staging environment/)
    expect(() => resolveStagingConfiguration({
      processEnvironment: { ...stagingEnv, NEXT_PUBLIC_SUPABASE_URL: "https://unapproved.invalid" },
    })).toThrow(/approved staging project/)
  })

  it("rejects hosted keys that do not identify the approved staging project", () => {
    expect(() => resolveStagingConfiguration({
      processEnvironment: { ...stagingEnv, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "service-role-secret" },
    })).toThrow(/staging publishable key/)
  })
})
