import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Deliberately never open .env.local or any credential-bearing environment file.
const root = process.cwd();
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true }).trimEnd();
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const oldPath = 'artifacts/phase26a/final-repository-state.json';
const old = JSON.parse(fs.readFileSync(oldPath, 'utf8'));
const baselineDir = 'C:/Users/Neer/.codex/visualizations/2026/11/15/01a1dd9e-e37b-75d3-ba21-18aed1461b1a/nexora-phase26a-baseline';
const before = JSON.parse(fs.readFileSync(path.join(baselineDir, 'inventory.json'), 'utf8'));
const tracked = git('ls-files', '-z').split('\0').filter(Boolean);
const untracked = git('ls-files', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean);
const entries = [...new Set([...tracked, ...untracked])].sort().filter(p => !/(^|\/)\.env(?:\.|$)/.test(p)).map(p => {
  const bytes = fs.readFileSync(p);
  return { path: p, bytes: bytes.length, sha256: sha(bytes) };
});
const oldEntries = old.files ?? old.inventory ?? [];
const differences = oldEntries.filter(e => !/(^|\/)\.env(?:\.|$)/.test(e.path)).flatMap(e => {
  // The previous manifest deliberately has no self hash.
  if (e.path === oldPath && e.sha256 === null) return [];
  const current = entries.find(c => c.path === e.path);
  return !current || current.sha256 !== e.sha256 ? [{ path: e.path, previous: e.sha256, current: current?.sha256 ?? null }] : [];
});
const migrations = entries.filter(e => /^supabase\/migrations\/\d{4}_/.test(e.path));
const register = fs.readFileSync('NEXORA_PHASE_2_6A_MIGRATION_REGISTER.md', 'utf8');
const registerChecks = migrations.map(e => ({ ...e, matchesRegister: register.includes(`| ${path.basename(e.path)} | \`${e.sha256}\` |`) }));
const original = fs.readFileSync(path.join(baselineDir, '0024-original.sql'), 'utf8');
const corrected = original.replace('IF kind IS DISTINCT FROM CASE r.category', 'IF kind IS DISTINCT FROM (CASE r.category').replace("ELSE 'general_investigation' END THEN", "ELSE 'general_investigation' END) THEN");
const approvedCorrection = corrected === fs.readFileSync('supabase/migrations/0024_phase25_governed_decisions.sql', 'utf8');
const earlier = (before.files ?? before.inventory ?? []).filter(e => /^supabase\/migrations\/00(?:0\d|1\d|2[0-3])_/.test(e.path));
const initialChecks = earlier.map(e => ({ path: e.path, matchesOriginalManifest: migrations.find(m => m.path === e.path)?.sha256 === e.sha256 }));
const result = { timestamp: new Date().toISOString(), branch: git('branch', '--show-current'), head: git('rev-parse', 'HEAD'), status: git('status', '--porcelain=v1', '--untracked-files=all'), diffSummary: git('diff', '--stat'), tracked, untracked, files: entries, comparedWith: oldPath, differences, registerChecks, initialChecks, approvedCorrection, excluded: 'All .env files excluded from reads and hashes; .env.local was not read.' };
if (result.branch !== 'fix/security-remediation-phase-2' || result.head !== '0a1267ae7a01e8b17db33d417a7adfbc88f102ad') throw new Error('Repository identity mismatch');
if (differences.length || registerChecks.some(e => !e.matchesRegister) || initialChecks.some(e => !e.matchesOriginalManifest) || !approvedCorrection) {
  console.log(JSON.stringify({ differences, failedRegisters: registerChecks.filter(e => !e.matchesRegister), failedInitial: initialChecks.filter(e => !e.matchesOriginalManifest), approvedCorrection }, null, 2));
  throw new Error('Preservation discrepancy; stop and investigate');
}
fs.mkdirSync('artifacts/phase26b', { recursive: true });
fs.writeFileSync('artifacts/phase26b/baseline.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify({ timestamp: result.timestamp, branch: result.branch, head: result.head, differences, migrations: registerChecks.length, originalMigrationChecks: initialChecks.length, approvedCorrection, tracked: tracked.length, untracked: untracked.length, statusLines: result.status.split('\n').length, output: 'artifacts/phase26b/baseline.json' }, null, 2));
