/**
 * Next.js loads .env files after startup. Empty overrides are deliberate: deleting
 * a credential would allow .env.local to populate it again in the child process.
 * @param {Record<string, string | undefined>} inherited
 * @param {Array<Record<string, string | undefined>>} envFiles
 * @param {{ url: string, publishableKey: string }} config
 */
export function createStagingEnvironment(inherited, envFiles, config) {
  const environment = { ...inherited }
  const databaseVariable = /SUPABASE|DATABASE|(?:^|_)DB_(?:URL|HOST|PORT|USER|PASSWORD|NAME)|^PG(?:HOST|HOSTADDR|PORT|USER|PASSWORD|PASSFILE|DATABASE|SERVICE|SERVICEFILE|OPTIONS|SSLMODE)$/i
  const keys = new Set([
    ...Object.keys(inherited),
    ...envFiles.flatMap(file => Object.keys(file)),
    "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "DATABASE_URL",
    "PGHOST", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE",
  ])
  for (const key of keys) {
    if (databaseVariable.test(key)) environment[key] = ""
  }
  return Object.assign(environment, {
    NEXT_PUBLIC_NEXORA_ENVIRONMENT: "staging",
    NEXT_PUBLIC_SUPABASE_URL: config.url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: config.publishableKey,
    NEXT_TELEMETRY_DISABLED: "1",
  })
}
