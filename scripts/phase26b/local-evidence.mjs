import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { applicationRpcCalls, verifyRpcContracts } from '../phase26a/contracts.mjs';
import { createStagingEnvironment } from '../staging-environment.mjs';

const dir = 'artifacts/phase26b';
fs.mkdirSync(dir, { recursive: true });
const environment = createStagingEnvironment(process.env, [], {
  url: 'https://zhkvjxttphydtzpbraak.supabase.co',
  publishableKey: 'sb_publishable_synthetic_test_fixture_not_a_credential',
});
environment.NODE_ENV = 'test';
function run(args) {
  return new Promise(resolve => {
    const started = new Date();
    const child = spawn(process.execPath, args, { env: environment, shell: false, windowsHide: true });
    let stdout = '', stderr = '';
    child.stdout.on('data', c => stdout += c);
    child.stderr.on('data', c => stderr += c);
    child.on('error', () => resolve({ args, status: 'blocked', started: started.toISOString() }));
    child.on('close', code => resolve({ args, code, started: started.toISOString(), finished: new Date().toISOString(), stdout, stderr }));
  });
}
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const map = JSON.parse(fs.readFileSync('node_modules/exceljs/dist/exceljs.min.js.map', 'utf8'));
const sources = map.sources.filter(s => /uuid|jszip|archiver|brace-expansion|unzipper/.test(s));
const catalog = JSON.parse(fs.readFileSync('artifacts/phase26a/20261116205027-878f46/postchecks.json', 'utf8')).catalog.functions.map(f => {
  const header = f.definition.slice(0, f.definition.indexOf(' RETURNS '));
  const parameters = [...header.matchAll(/\b(p_[a-z_]+)\s+([^,)]*)/g)];
  return { signature: f.signature, name: f.signature.split('(')[0], args: parameters.map(m => m[1]), required: parameters.filter(m => !m[2].includes(' DEFAULT ')).length };
});
const calls = applicationRpcCalls(process.cwd());
const evidence = { timestamp: new Date().toISOString(), packageFiles: ['package.json', 'package-lock.json'].map(file => ({ file, sha256: sha(file) })), browserBundle: { browserEntry: JSON.parse(fs.readFileSync('node_modules/exceljs/package.json')).browser, sha256: sha('node_modules/exceljs/dist/exceljs.min.js'), sourceMapSha256: sha('node_modules/exceljs/dist/exceljs.min.js.map'), matchingSources: sources }, rpcCalls: calls, localCatalogContractFailures: verifyRpcContracts(calls, catalog), tests: null };
fs.writeFileSync(path.join(dir, 'local-evidence.json'), JSON.stringify(evidence, null, 2));
console.log(JSON.stringify({ bundleSources: sources, contracts: calls.length, contractFailures: evidence.localCatalogContractFailures }, null, 2));
const tests = process.argv.includes('--inspect-only')
  ? JSON.parse(fs.readFileSync(path.join(dir, 'test-command.json')))
  : await run(['node_modules/vitest/vitest.mjs', 'run', '--config', 'scripts/phase26b/vitest.config.mts', '--reporter=json', '--outputFile=artifacts/phase26b/vitest.json']);
fs.writeFileSync(path.join(dir, 'test-command.json'), JSON.stringify(tests, null, 2));
if (fs.existsSync(path.join(dir, 'vitest.json'))) {
  const result = JSON.parse(fs.readFileSync(path.join(dir, 'vitest.json')));
  evidence.tests = { exitCode: tests.code, passed: result.numPassedTests, failed: result.numFailedTests, total: result.numTotalTests, files: result.testResults.length, success: result.success };
}
fs.writeFileSync(path.join(dir, 'local-evidence.json'), JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence.tests ?? { exitCode: tests.code, status: 'blocked' }));
if (tests.code !== 0 || evidence.localCatalogContractFailures.length) process.exitCode = 1;
