# Nexora Phase 2.6A — dependency advisory audit

Date: 2026-11-17, Asia/Calcutta. Product Owner: Neer.

This certification covers isolated **local PostgreSQL 17.12**, Node v24.22.1, Next.js 16.4.5 and the existing working tree. **No staging SQL, staging RPC, remote fixture/Auth creation, production access, commit, push, merge or deployment occurred in Phase 2.6A.** The npm registry was used only for approved advisory reads. Local unauthenticated HTTP requests were limited to loopback.

**Advisory access VERIFIED; exploitable deployment paths are not assumed. Dependencies were not updated.**

Commands: `npm.cmd audit --json --registry=https://registry.npmjs.org` and `npm.cmd audit --omit=dev --json --registry=https://registry.npmjs.org`, both approved host execution, exit 1 because advisories were returned. No npm audit fix/install was run. Full audit: **20 affected package entries, 5 high / 15 moderate / 0 critical**. Production-only graph: **4 entries, 2 high / 2 moderate**, brace-expansion/source-map-js and ExcelJS/uuid. These are affected package counts, not twenty independent exploits. Raw reports, stderr and npm dependency tree are in artifacts/phase26a.

## Installed packages, paths and remediation

| Package | Installed versions/locations | Severity / direct? | Advisory origin | Patched target / recommended action |
| --- | --- | --- | --- | --- |
| @esbuild-kit/core-utils | 3.3.2 (node_modules/@esbuild-kit/core-utils) | moderate; transitive | GHSA-67mh-4wv8-2f99 | Inherited advisory: update compatible parent and affected leaf shown below; parent patch not independently verified. |
| @esbuild-kit/esm-loader | 2.6.5 (node_modules/@esbuild-kit/esm-loader) | moderate; transitive | GHSA-67mh-4wv8-2f99 | Inherited advisory: update compatible parent and affected leaf shown below; parent patch not independently verified. |
| @typescript-eslint/eslint-plugin | 8.68.0 (node_modules/@typescript-eslint/eslint-plugin) | moderate; transitive | GHSA-g3hv-75wg-m249 | Inherited advisory: update compatible parent and affected leaf shown below; parent patch not independently verified. |
| @typescript-eslint/parser | 8.68.0 (node_modules/@typescript-eslint/parser) | moderate; transitive | GHSA-g3hv-75wg-m249 | Inherited advisory: update compatible parent and affected leaf shown below; parent patch not independently verified. |
| @typescript-eslint/type-utils | 8.68.0 (node_modules/@typescript-eslint/type-utils) | moderate; transitive | GHSA-g3hv-75wg-m249 | Inherited advisory: update compatible parent and affected leaf shown below; parent patch not independently verified. |
| @typescript-eslint/typescript-estree | 8.68.0 (node_modules/@typescript-eslint/typescript-estree) | moderate; transitive | GHSA-g3hv-75wg-m249 | Inherited advisory: update compatible parent and affected leaf shown below; parent patch not independently verified. |
| @typescript-eslint/utils | 8.68.0 (node_modules/@typescript-eslint/utils) | moderate; transitive | GHSA-g3hv-75wg-m249 | Inherited advisory: update compatible parent and affected leaf shown below; parent patch not independently verified. |
| @vitest/mocker | 4.1.11 (node_modules/@vitest/mocker) | moderate; transitive | GHSA-qxg6-89mg-rqv8, GHSA-xp26-3454-mjgp | 4.1.12 |
| brace-expansion | 5.0.9 (node_modules/@typescript-eslint/typescript-estree/node_modules/brace-expansion); 1.1.18 (node_modules/brace-expansion); 2.1.4 (node_modules/readdir-glob/node_modules/brace-expansion) | high; transitive | GHSA-q2hr-2g5m-vwhr, GHSA-qhr7-859c-m2p7, GHSA-6j4f-fj2g-mc7p | 1.1.21 / 2.1.7 / 5.0.12 cover all reported brace ranges |
| drizzle-kit | 0.31.10 (node_modules/drizzle-kit) | moderate; direct | GHSA-67mh-4wv8-2f99 | Inherited advisory: update compatible parent and affected leaf shown below; parent patch not independently verified. |
| esbuild | 0.18.20 (node_modules/@esbuild-kit/core-utils/node_modules/esbuild) | moderate; transitive | GHSA-67mh-4wv8-2f99 | 0.25.0 (range boundary; only 0.18.20 path flagged) |
| exceljs | 4.4.0 (node_modules/exceljs) | moderate; direct | GHSA-w5hq-g745-h8pq | Inherited advisory: update compatible parent and affected leaf shown below; parent patch not independently verified. |
| js-yaml | 4.3.1 (node_modules/js-yaml) | high; transitive | GHSA-2883-xcg3-v3hh | 4.3.2 |
| minimatch | 10.2.6 (node_modules/@typescript-eslint/typescript-estree/node_modules/minimatch) | moderate; transitive | GHSA-g3hv-75wg-m249 | 11.0.1 |
| source-map-js | 1.2.1 (node_modules/source-map-js) | high; transitive | GHSA-68fv-2mgg-jv7q | 1.2.2 |
| typescript-eslint | 8.68.0 (node_modules/typescript-eslint) | moderate; transitive | GHSA-g3hv-75wg-m249 | Inherited advisory: update compatible parent and affected leaf shown below; parent patch not independently verified. |
| undici | 7.29.1 (node_modules/undici) | high; transitive | GHSA-4qv8-2p9j-2685, GHSA-f72v-6w45-q472, GHSA-xjj6-f33q-929c, GHSA-4w7w-5xrc-9h26, GHSA-2m5v-pch6-74hx, GHSA-qrxm-fqhp-jwvm, GHSA-9fm3-97px-rjf6, GHSA-55wc-3pg8-jfw6 | 7.30.1 |
| uuid | 8.3.2 (node_modules/uuid) | moderate; transitive | GHSA-w5hq-g745-h8pq | 11.1.1 |
| vite | 8.2.2 (node_modules/vite) | high; transitive | GHSA-698v-4r3x-3vcv, GHSA-r825-w8mm-5pxw, GHSA-587h-7wmj-h5pm, GHSA-9jrq-w75r-8gcw, GHSA-rq7h-c2jc-7f22, GHSA-vfpm-58rq-9qcg | 8.2.4 (registry metadata verified) |
| vitest | 4.1.11 (node_modules/vitest) | moderate; direct | GHSA-qxg6-89mg-rqv8, GHSA-xp26-3454-mjgp | Inherited advisory: update compatible parent and affected leaf shown below; parent patch not independently verified. |

npm sometimes proposes older major parents (ExcelJS 3.4.0, drizzle-kit 0.18.1). Those are solver suggestions, not verified compatible remediations; no downgrade was applied. Parent-level findings inherit leaf advisories. Vite 8.2.4 existence was verified using npm view; other patched entries are advisory range boundaries, not separately installed or regression-tested.

## Advisory identifiers and affected ranges

| Leaf package | Identifier | Severity | Affected range | Advisory title |
| --- | --- | --- | --- | --- |
| esbuild | [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) | moderate | <=0.24.2 | esbuild enables any website to send any requests to the development server and read the response |
| minimatch | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) | moderate | >=7.0.0 <11.0.1 | minimatch has potential denial of service via globparts amplification |
| @vitest/mocker | [GHSA-qxg6-89mg-rqv8](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) | moderate | >=2.1.0-beta.7 <4.1.12 | Vitest: Code injection via unauthenticated manual mock registration |
| @vitest/mocker | [GHSA-xp26-3454-mjgp](https://github.com/advisories/GHSA-xp26-3454-mjgp) | moderate | >=4.1.11 <4.1.12 | Vitest: Windows backslash traversal bypasses the @vitest/mocker redirect allowlist fix |
| brace-expansion | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) | moderate | <1.1.21 | brace-expansion: Quadratic-time expansion of the `{a},b}` rewrite causes CPU denial of service |
| brace-expansion | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) | moderate | >=2.0.0 <2.1.7 | brace-expansion: Quadratic-time expansion of the `{a},b}` rewrite causes CPU denial of service |
| brace-expansion | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) | moderate | >=4.0.0 <5.0.12 | brace-expansion: Quadratic-time expansion of the `{a},b}` rewrite causes CPU denial of service |
| brace-expansion | [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) | high | <1.1.20 | brace-expansion: DoS via uncontrolled recursion on nested brace groups causing stack exhaustion |
| brace-expansion | [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) | high | >=2.0.0 <2.1.6 | brace-expansion: DoS via uncontrolled recursion on nested brace groups causing stack exhaustion |
| brace-expansion | [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) | high | >=4.0.0 <5.0.11 | brace-expansion: DoS via uncontrolled recursion on nested brace groups causing stack exhaustion |
| brace-expansion | [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) | high | <1.1.19 | brace-expansion: DoS via uncontrolled recursion in parseCommaParts causing stack exhaustion |
| brace-expansion | [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) | high | >=2.0.0 <2.1.5 | brace-expansion: DoS via uncontrolled recursion in parseCommaParts causing stack exhaustion |
| brace-expansion | [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) | high | >=4.0.0 <5.0.10 | brace-expansion: DoS via uncontrolled recursion in parseCommaParts causing stack exhaustion |
| uuid | [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq) | moderate | <11.1.1 | uuid: Missing buffer bounds check in v3/v5/v6 when buf is provided |
| js-yaml | [GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh) | high | >=4.0.0 <4.3.2 | js-yaml: maxTotalMergeKeys does not limit CPU use for empty merge sources |
| source-map-js | [GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) | high | >=1.0.0 <1.2.2 | source-map-js allows event-loop denial of service through indexed source-map section offsets |
| undici | [GHSA-4qv8-2p9j-2685](https://github.com/advisories/GHSA-4qv8-2p9j-2685) | moderate | >=7.0.0 <7.30.1 | undici vulnerable to Denial of Service via unbounded memory in the EventSource parser |
| undici | [GHSA-f72v-6w45-q472](https://github.com/advisories/GHSA-f72v-6w45-q472) | moderate | >=7.15.0 <7.30.1 | undici vulnerable to Subresource Integrity bypass via non-lowercase algorithm tokens |
| undici | [GHSA-xjj6-f33q-929c](https://github.com/advisories/GHSA-xjj6-f33q-929c) | high | >=7.18.0 <7.30.1 | undici vulnerable to Denial of Service via unhandled error on excessive content-encodings |
| undici | [GHSA-4w7w-5xrc-9h26](https://github.com/advisories/GHSA-4w7w-5xrc-9h26) | high | >=7.0.0 <7.30.1 | undici vulnerable to cache poisoning and cross-user disclosure via cross-origin redirects |
| undici | [GHSA-2m5v-pch6-74hx](https://github.com/advisories/GHSA-2m5v-pch6-74hx) | high | >=7.0.0 <7.30.1 | undici vulnerable to TLS certificate validation bypass via dropped tls options in Agent |
| undici | [GHSA-qrxm-fqhp-jwvm](https://github.com/advisories/GHSA-qrxm-fqhp-jwvm) | high | >=7.0.0 <7.30.1 | undici vulnerable to Denial of Service via TLS 1.2 certificate-changing renegotiation |
| undici | [GHSA-9fm3-97px-rjf6](https://github.com/advisories/GHSA-9fm3-97px-rjf6) | moderate | >=7.0.0 <7.30.1 | undici WebSocket client vulnerable to Denial of Service via unbounded automatic PONG buffering |
| undici | [GHSA-55wc-3pg8-jfw6](https://github.com/advisories/GHSA-55wc-3pg8-jfw6) | moderate | >=7.15.0 <7.30.1 | undici vulnerable to Denial of Service via unhandled exception in the decompress interceptor |
| vite | [GHSA-698v-4r3x-3vcv](https://github.com/advisories/GHSA-698v-4r3x-3vcv) | moderate | >=8.2.0 <=8.2.3 | launch-editor: escapeCmdArgs() omits % escaping on Windows |
| vite | [GHSA-r825-w8mm-5pxw](https://github.com/advisories/GHSA-r825-w8mm-5pxw) | moderate | >=8.2.0 <=8.2.3 | launch-editor: Editor CLI flag misinterpretation causing arbitrary command execution for some editors |
| vite | [GHSA-587h-7wmj-h5pm](https://github.com/advisories/GHSA-587h-7wmj-h5pm) | high | >=8.2.0 <=8.2.3 | launch-editor: `fs.existsSync()` existence check can be bypassed on Windows |
| vite | [GHSA-9jrq-w75r-8gcw](https://github.com/advisories/GHSA-9jrq-w75r-8gcw) | low | >=8.2.0 <=8.2.3 | Vite: Cross origin script execution through Vite custom middleware |
| vite | [GHSA-rq7h-c2jc-7f22](https://github.com/advisories/GHSA-rq7h-c2jc-7f22) | moderate | >=8.2.0 <=8.2.3 | Vite: Files outside `server.fs.allow` could be served when project paths match system paths on non-Windows machine |
| vite | [GHSA-vfpm-58rq-9qcg](https://github.com/advisories/GHSA-vfpm-58rq-9qcg) | moderate | >=8.2.0 <=8.2.3 | Vite: First 4 bytes of files outside of `server.fs` setting is exposed by `?vite-wasm-instance` |

## Dependency paths and context

### @esbuild-kit/core-utils

Development dependency wrapper; context inherits the leaf advisory and tooling paths below. No exploit was demonstrated.

- drizzle-kit@0.31.10 → @esbuild-kit/esm-loader@2.6.5 → @esbuild-kit/core-utils@3.3.2

### @esbuild-kit/esm-loader

Development dependency wrapper; context inherits the leaf advisory and tooling paths below. No exploit was demonstrated.

- drizzle-kit@0.31.10 → @esbuild-kit/esm-loader@2.6.5

### @typescript-eslint/eslint-plugin

Development dependency wrapper; context inherits the leaf advisory and tooling paths below. No exploit was demonstrated.



### @typescript-eslint/parser

Development dependency wrapper; context inherits the leaf advisory and tooling paths below. No exploit was demonstrated.



### @typescript-eslint/type-utils

Development dependency wrapper; context inherits the leaf advisory and tooling paths below. No exploit was demonstrated.



### @typescript-eslint/typescript-estree

Development dependency wrapper; context inherits the leaf advisory and tooling paths below. No exploit was demonstrated.

- eslint-config-next@16.4.5 → typescript-eslint@8.68.0 → @typescript-eslint/typescript-estree@8.68.0

### @typescript-eslint/utils

Development dependency wrapper; context inherits the leaf advisory and tooling paths below. No exploit was demonstrated.



### @vitest/mocker

Development mocking/browser server/manual mock registration. Test suite is run mode; browser server exploit NOT TESTED.

- vitest@4.1.11 → @vitest/mocker@4.1.11

### brace-expansion

Production graph: ExcelJS → archiver → readdir-glob → minimatch. Archiver streaming writer is not present in ExcelJS browser source map, which uses JSZip. CLI/lint globs exist. Vulnerable package versions VERIFIED; browser workbook exploit not demonstrated.

- eslint-config-next@16.4.5 → typescript-eslint@8.68.0 → @typescript-eslint/typescript-estree@8.68.0 → minimatch@10.2.6 → brace-expansion@5.0.9
- eslint@9.39.5 → minimatch@3.1.5 → brace-expansion@1.1.18
- exceljs@4.4.0 → archiver@5.3.2 → readdir-glob@1.1.3 → minimatch@5.1.9 → brace-expansion@2.1.4

### drizzle-kit

Development dependency wrapper; context inherits the leaf advisory and tooling paths below. No exploit was demonstrated.

- drizzle-kit@0.31.10

### esbuild

Development graph: drizzle-kit → legacy esbuild-kit → esbuild 0.18.20. No esbuild serve API invoked by Nexora production app; newer 0.25.12 and 0.28.2 paths outside the reported range.

- @vitejs/plugin-react@6.1.1 → vite@8.2.2 → esbuild@0.28.2
- drizzle-kit@0.31.10 → @esbuild-kit/esm-loader@2.6.5 → @esbuild-kit/core-utils@3.3.2 → esbuild@0.18.20
- drizzle-kit@0.31.10 → esbuild@0.25.12
- drizzle-kit@0.31.10 → tsx@4.23.12 → esbuild@0.28.2

### exceljs

Browser upload parser confirmed. Advisory inherited through uuid; application workbook parsing is reachable, but unsafe UUID buffer APIs are not observed on this path.

- exceljs@4.4.0

### js-yaml

Development ESLint configuration parsing. Remote untrusted YAML processing by the app NOT ESTABLISHED.

- eslint@9.39.5 → @eslint/eslintrc@3.3.6 → js-yaml@4.3.1

### minimatch

Development typescript-eslint glob processing. Untrusted file-pattern amplification exposure NOT ESTABLISHED.

- eslint-config-next@16.4.5 → eslint-plugin-import@2.32.0 → minimatch@3.1.5
- eslint-config-next@16.4.5 → eslint-plugin-jsx-a11y@6.10.2 → minimatch@3.1.5
- eslint-config-next@16.4.5 → eslint-plugin-react@7.37.5 → minimatch@3.1.5
- eslint-config-next@16.4.5 → typescript-eslint@8.68.0 → @typescript-eslint/typescript-estree@8.68.0 → minimatch@10.2.6
- eslint@9.39.5 → @eslint/config-array@0.21.2 → minimatch@3.1.5
- eslint@9.39.5 → @eslint/eslintrc@3.3.6 → minimatch@3.1.5
- eslint@9.39.5 → minimatch@3.1.5
- exceljs@4.4.0 → archiver@5.3.2 → archiver-utils@2.1.0 → glob@7.2.3 → minimatch@3.1.5
- exceljs@4.4.0 → archiver@5.3.2 → readdir-glob@1.1.3 → minimatch@5.1.9

### source-map-js

Production graph through Next → PostCSS; also Tailwind and jsdom. Source-map processing is used in build/tooling, not workbook parsing. Attacker-controlled source-map ingestion in deployed app NOT ESTABLISHED.

- @tailwindcss/postcss@4.3.3 → @tailwindcss/node@4.3.3 → source-map-js@1.2.1
- @tailwindcss/postcss@4.3.3 → postcss@8.5.26 → source-map-js@1.2.1
- jsdom@29.1.1 → css-tree@3.2.1 → source-map-js@1.2.1
- next@16.4.5 → postcss@8.5.23 → source-map-js@1.2.1

### typescript-eslint

Development dependency wrapper; context inherits the leaf advisory and tooling paths below. No exploit was demonstrated.

- eslint-config-next@16.4.5 → typescript-eslint@8.68.0

### undici

Development graph via jsdom. EventSource/WebSocket/TLS/fetch APIs have verified vulnerable versions. This does not determine Node built-in fetch or bundled Next HTTP implementation versions. Deployed exposure NOT ESTABLISHED.

- jsdom@29.1.1 → undici@7.29.1

### uuid

Vendor browser bundle contains v3/v5/v35 as well as v4. ExcelJS source uses v4 without a supplied output buffer for conditional-format IDs. Described v3/v5 buffer misuse is not observed; exploitable workbook path NOT PROVEN.

- exceljs@4.4.0 → uuid@8.3.2

### vite

Development graph via Vitest/plugin-react. Windows editor and dev-serving advisories relevant if affected Vite services are exposed; actual exploit NOT TESTED. Vitest run used here is not browser mode.

- @vitejs/plugin-react@6.1.1 → vite@8.2.2
- vitest@4.1.11 → @vitest/mocker@4.1.11 → vite@8.2.2
- vitest@4.1.11 → vite@8.2.2

### vitest

Development dependency wrapper; context inherits the leaf advisory and tooling paths below. No exploit was demonstrated.

- vitest@4.1.11

## ExcelJS browser evidence

DataHubFixed.tsx:169–172 dynamically imports ExcelJS, creates a workbook and invokes xlsx.load on an uploaded ArrayBuffer in a client component. package.json browser entry resolves to dist/exceljs.min.js. Its source map includes bundled JSZip and UUID modules; it does not include archiver, brace-expansion or unzipper. ExcelJS cf-rule-ext-xform uses uuid v4 without a caller-supplied buffer. Thus the browser parser is reachable, while this UUID advisory's specified buffer path is not observed. Do not equate a lockfile override with replacement of the prebuilt vendor bundle.

The 20 MiB upload cap limits compressed input, not inflated workbook memory/rows. No decompression/CPU exhaustion experiment was performed; this remains a parser resilience risk independent of the returned advisory list. No browser DoS exploit or harmlessness claim is made.

## Requested package coverage

Installed Next 16.4.5, React/ReactDOM 19.2.8, @supabase/supabase-js 2.112.4 and @supabase/ssr 0.12.5 have no package-specific advisory returned in these audit responses. Next's PostCSS source-map-js path is still flagged. Vite/esbuild/Vitest and all reported transitive paths are included above. The audit does not certify bundled vendor implementations, native Node dependencies or advisories absent from this registry response. Before release, propose separate tested dependency remediation and document any accepted remaining exposure.
