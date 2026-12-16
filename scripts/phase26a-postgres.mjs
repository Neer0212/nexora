/** Local PostgreSQL certification. No network targets, credentials or .env reads. */
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { spawn } from "node:child_process"
import { fileURLToPath } from "node:url"
import { runTests } from "./phase26a/tests.mjs"
import { extendedTests } from "./phase26a/extended-tests.mjs"
import { historyPreflight, historyPostconditions } from "./phase26a/history.mjs"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const docker = "C:\\Users\\Neer\\AppData\\Local\\Programs\\DockerDesktop\\resources\\bin\\docker.exe"
const image = "postgres@sha256:0d938e975177bef9f1f61f3f9dbcf2e0aa0a139568f66d3415ed8892eb97f6ac"
const runId = new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 14) + "-" + crypto.randomBytes(3).toString("hex")
const container = "nexora-phase26a-" + runId
const volume = container + "-data"
const evidence = path.join(root, "artifacts", "phase26a", runId)
fs.mkdirSync(evidence, { recursive: true })
const result = { runId, container, volume, image, network: "none", published_ports: [], migrations: [], tests: [], failures: [] }
const hash = input => crypto.createHash("sha256").update(input).digest("hex")

function command(args, input, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(docker, ["--context", "desktop-linux", ...args], {
      cwd: root, windowsHide: true, shell: false, env, stdio: ["pipe", "pipe", "pipe"],
    })
    let stdout = "", stderr = ""
    child.stdout.on("data", chunk => { stdout += chunk })
    child.stderr.on("data", chunk => { stderr += chunk })
    child.on("error", reject)
    child.on("close", code => resolve({ code, stdout, stderr }))
    child.stdin.on("error", () => {})
    child.stdin.end(input)
  })
}
async function sql(database, text, transaction = true) {
  const args = ["exec", "-i", container, "psql", "-X", "-U", "postgres", "-d", database,
    "--set", "ON_ERROR_STOP=1", "--set", "VERBOSITY=verbose", "-q", "-A", "-t", "-f", "-"]
  if (transaction) args.push("--single-transaction")
  return command(args, text)
}
async function migrate(database, files) {
  for (const file of files) {
    if(database==='nexora_history') await historyPreflight({sql,root,result,file})
    const source = fs.readFileSync(path.join(root, "supabase", "migrations", file), "utf8")
    const started = performance.now()
    const execution = await sql(database, source + `\nINSERT INTO phase26a_evidence.migrations VALUES ('${file.slice(0,4)}','${hash(source)}');`)
    const entry = { database, file, sha256: hash(source), duration_ms: Math.round(performance.now() - started),
      exit_code: execution.code, error: execution.stderr.trim() || null }
    result.migrations.push(entry)
    console.log(JSON.stringify({ migration: file, database, exit_code: execution.code, duration_ms: entry.duration_ms }))
    if (execution.code !== 0) throw new Error("Migration failed: " + file + "\n" + execution.stderr)
  }
}
try {
  const version = await command(["version", "--format", "{{json .}}"])
  if (version.code !== 0) throw new Error("Docker Engine verification failed")
  result.docker = JSON.parse(version.stdout)
  const inspected = await command(["image", "inspect", image, "--format", "{{json .RepoDigests}}"])
  if (inspected.code !== 0 || !JSON.parse(inspected.stdout).includes(image)) throw new Error("Pinned local image unavailable")
  const created = await command(["volume", "create", "--label", "nexora.phase=26a", volume])
  if (created.code !== 0) throw new Error("Isolated volume creation failed")
  // Password is generated only for this LOCAL container and passed by environment
  // name. It is never in argv or evidence. No ports or network are exposed.
  const started = await command(["run", "--detach", "--pull=never", "--network", "none", "--name", container,
    "--label", "nexora.phase=26a", "--mount", "type=volume,source=" + volume + ",target=/var/lib/postgresql/data",
    "--env", "POSTGRES_PASSWORD", image], undefined,
    { ...process.env, POSTGRES_PASSWORD: crypto.randomBytes(32).toString("hex") })
  if (started.code !== 0) throw new Error("Local PostgreSQL start failed: " + started.stderr)
  let ready = false
  for (let attempt = 0; attempt < 30; attempt++) {
    const check = await command(["exec", container, "pg_isready", "-U", "postgres"])
    if (check.code === 0) { ready = true; break }
    await new Promise(resolve => setTimeout(resolve, 300))
  }
  if (!ready) throw new Error("Local PostgreSQL did not become ready")
  const isolation = await command(["inspect", container, "--format", "{{json .HostConfig.NetworkMode}} {{json .HostConfig.PortBindings}}"])
  result.isolation = isolation.stdout.trim()
  if (!result.isolation.startsWith('"none" ') || (!result.isolation.endsWith("null") && !result.isolation.endsWith("{}"))) throw new Error("Container isolation check failed")
  result.postgres = (await sql("postgres", "SELECT version();")).stdout.trim()
  const bootstrap = fs.readFileSync(path.join(root, "scripts", "phase26a", "bootstrap.sql"), "utf8")
  const migrations = fs.readdirSync(path.join(root, "supabase", "migrations")).filter(f => /^\d{4}_.*\.sql$/.test(f)).sort()
  for (const database of ["nexora_clean", "nexora_history"]) {
    const creation = await sql("postgres", "CREATE DATABASE " + database + ";", false)
    if (creation.code !== 0) throw new Error("Local database creation failed")
    const prepared = await sql(database, bootstrap)
    if (prepared.code !== 0) throw new Error("Auth compatibility setup failed: " + prepared.stderr)
    if (database === "nexora_clean") {
      await migrate(database, migrations)
      const context=await runTests({sql,root,result})
      await extendedTests(context,result)
    } else {
      await migrate(database, migrations.filter(f => Number(f.slice(0,4))===1))
      for (const [first,last,fixture] of [[2,8,"history-operational.sql"],[9,20,"history-returns.sql"],[21,28,null]]) {
        if(first===2) {
          const inserted=await sql(database,fs.readFileSync(path.join(root,"scripts","phase26a","history-foundation.sql"),"utf8"))
          if(inserted.code!==0) throw new Error("Historical foundation fixture failed: "+inserted.stderr)
        }
        await migrate(database,migrations.filter(f => Number(f.slice(0,4))>=first&&Number(f.slice(0,4))<=last))
        if(fixture) {
          const inserted=await sql(database,fs.readFileSync(path.join(root,"scripts","phase26a",fixture),"utf8"))
          if(inserted.code!==0) throw new Error("Historical fixture failed: "+fixture+"\n"+inserted.stderr)
        }
      }
      await historyPostconditions({sql,result})
    }
  }
  if(result.failures.length) process.exitCode=1
} catch (error) {
  result.failures.push(error instanceof Error ? error.message : "Unknown local rehearsal failure")
  console.error(result.failures.at(-1))
  process.exitCode = 1
} finally {
  fs.writeFileSync(path.join(evidence, "results.json"), JSON.stringify(result, null, 2))
  console.log("Evidence: " + evidence)
  console.log("Local container/volume retained for inspection: " + container)
}
