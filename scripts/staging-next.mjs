import fs from "node:fs"
import path from "node:path"
import { spawn } from "node:child_process"
import { parseEnv } from "node:util"
import { fileURLToPath } from "node:url"
import { validateSupabaseConfiguration } from "../src/lib/supabase/config.mjs"
import { createStagingEnvironment } from "./staging-environment.mjs"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const command = process.argv[2]
if (!["dev", "build", "start", "check"].includes(command)) {
  console.error("Use staging-next.mjs dev, build, start, or check.")
  process.exit(1)
}

try {
  // Deliberately do not load .env.local, which belongs to production.
  const file = path.join(root, ".env.staging.local")
  if (!fs.existsSync(file)) {
    throw new Error("Create .env.staging.local from config/staging.env.example and supply the staging publishable key.")
  }
  const staging = parseEnv(fs.readFileSync(file, "utf8"))
  const config = validateSupabaseConfiguration({
    environment: staging.NEXT_PUBLIC_NEXORA_ENVIRONMENT,
    url: staging.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: staging.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  })
  const original = path.join(root, ".env.local")
  if (fs.existsSync(original)) {
    const legacy = parseEnv(fs.readFileSync(original, "utf8"))
    if (legacy.NEXT_PUBLIC_SUPABASE_URL !== config.url &&
        legacy.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY === config.publishableKey) {
      throw new Error("The staging configuration reuses another environment's key. Supply the staging project's key.")
    }
  }
  console.log("Staging configuration validated locally. Remote identity and migration state are not verified by this check.")
  if (command !== "check") {
    // Neutralize database settings from every dotenv file Next.js can load,
    // including credentials that do not exist in the parent process environment.
    const mode = command === "dev" ? "development" : "production"
    const envFiles = [`.env.${mode}.local`, ".env.local", `.env.${mode}`, ".env"]
      .map(name => path.join(root, name))
      .filter(file => fs.existsSync(file))
      .map(file => parseEnv(fs.readFileSync(file, "utf8")))
    const environment = createStagingEnvironment(process.env, envFiles, config)
    const child = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), command, ...process.argv.slice(3)], {
      cwd: root, env: environment, stdio: "inherit", shell: false, windowsHide: true,
    })
    child.on("error", () => { console.error("Unable to launch the installed Next.js runtime."); process.exitCode = 1 })
    child.on("exit", code => { process.exitCode = code ?? 1 })
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Staging configuration validation failed.")
  process.exitCode = 1
}
