import fs from 'node:fs'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
const base='C:/Users/Neer/.codex/visualizations/2026/11/15/01a1dd9e-e37b-75d3-ba21-18aed1461b1a/'
const baseline=JSON.parse(fs.readFileSync(base+'nexora-phase26a-baseline/inventory.json'))
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const migrations=Object.entries(baseline.migration_hashes).map(([file,original])=>({file,original,current:hash('supabase/migrations/'+file)}))
const original=fs.readFileSync(base+'nexora-phase26a-baseline/0024-original.sql','utf8')
const corrected=fs.readFileSync('supabase/migrations/0024_phase25_governed_decisions.sql','utf8')
const minimumEdit=original.replace('IF kind IS DISTINCT FROM CASE r.category','IF kind IS DISTINCT FROM (CASE r.category').replace("ELSE 'general_investigation' END THEN","ELSE 'general_investigation' END) THEN")
const archive=base+'nexora-phase25-baseline/complete-working-tree.zip'
const originalInventory=JSON.parse(fs.readFileSync(base+'nexora-phase25-baseline/inventory.json')).inventory
const protectedChecks=baseline.protected_checks.map(p=>{
  const record=baseline.files.find(f=>f.path===p.path)??originalInventory.find(f=>f.path===p.path)
  return {path:p.path,exists:fs.existsSync(p.path),unchanged:record?.sha256?fs.existsSync(p.path)&&hash(p.path)===record.sha256:null}
})
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trimEnd()
const result={time:new Date().toISOString(),branch:git('branch','--show-current'),head:git('rev-parse','HEAD'),status:git('status','--short','--untracked-files=all'),diff_summary:git('diff','--stat'),tracked:git('ls-files').split('\n'),untracked:git('ls-files','--others','--exclude-standard').split('\n'),migrations,protectedChecks,only_approved_0024_edit:minimumEdit===corrected,archive_size:fs.statSync(archive).size,archive_preserved:hash(archive)===baseline.archive_sha256}
fs.mkdirSync('artifacts/phase26a',{recursive:true})
fs.writeFileSync('artifacts/phase26a/preservation-current.json',JSON.stringify(result,null,2))
console.log(JSON.stringify({branch:result.branch,head:result.head,archive_preserved:result.archive_preserved,migrations,protectedChecks,only_approved_0024_edit:result.only_approved_0024_edit},null,2))
if(!result.archive_preserved||!result.only_approved_0024_edit||protectedChecks.some(p=>!p.exists||p.unchanged===false)||migrations.some(m=>!m.file.startsWith('0024')&&m.original!==m.current)) process.exitCode=1
