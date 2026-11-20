import fs from "node:fs"
import path from "node:path"
import ts from "typescript"

export function applicationRpcCalls(root) {
  const files = ["src/app/pos/actions.ts", "src/app/pos/orders/actions.ts", "src/app/pos/purchases/actions.ts",
    "src/app/pos/products/actions.ts", "src/app/pos/inventory/actions.ts", "src/app/recommendations/actions.ts",
    "src/app/autopilot/actions.ts"]
  const calls = []
  for (const file of files) {
    const source = ts.createSourceFile(file, fs.readFileSync(path.join(root, file), "utf8"), ts.ScriptTarget.Latest, true)
    function visit(node) {
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "rpc"
          && ts.isStringLiteral(node.arguments[0]) && ts.isObjectLiteralExpression(node.arguments[1])) {
        const keys = node.arguments[1].properties.map(p => p.name?.getText(source).replace(/^['"]|['"]$/g, ""))
        if (keys.some(k => !k)) throw new Error("Unanalyzable RPC payload in " + file)
        calls.push({ file, name: node.arguments[0].text, keys })
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return calls
}

export function verifyRpcContracts(calls, catalog) {
  const failures = []
  for (const call of calls) {
    const candidates = catalog.filter(f => f.name === call.name && call.keys.every(k => f.args.includes(k))
      && f.args.slice(0, f.required).every(k => call.keys.includes(k)))
    if (candidates.length !== 1) failures.push({ ...call, matching_signatures: candidates.map(c => c.signature) })
  }
  return failures
}
