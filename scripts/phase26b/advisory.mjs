import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { createStagingEnvironment } from '../staging-environment.mjs';
const env = createStagingEnvironment(process.env, [], { url: 'https://zhkvjxttphydtzpbraak.supabase.co', publishableKey: 'sb_publishable_synthetic_test_fixture_not_a_credential' });
const args = ['C:/Program Files/nodejs/node_modules/npm/bin/npm-cli.js','audit','--json','--registry=https://registry.npmjs.org','--fetch-retries=0','--fetch-timeout=15000'];
const timestamp = new Date().toISOString();
const result = await new Promise(resolve => {
  const child = spawn(process.execPath,args,{env,shell:false,windowsHide:true});
  let stdout=''; child.stdout.on('data',c=>stdout+=c); child.stderr.on('data',()=>{});
  child.on('error',()=>resolve({timestamp,status:'BLOCKED',reason:'Unable to start npm advisory read.'}));
  child.on('close',code=>{try{const data=JSON.parse(stdout);resolve(data.metadata?{timestamp,status:'VERIFIED',exitCode:code,metadata:data.metadata,vulnerabilities:data.vulnerabilities}:{timestamp,status:'BLOCKED',exitCode:code,errorCode:data.error?.code??null,reason:'Current advisory response unavailable; raw error suppressed.'});}catch{resolve({timestamp,status:'BLOCKED',exitCode:code,reason:'No valid advisory response; raw output suppressed.'});}});
});
fs.writeFileSync('artifacts/phase26b/advisory-refresh.json',JSON.stringify(result,null,2));
console.log(JSON.stringify({timestamp,status:result.status,exitCode:result.exitCode,errorCode:result.errorCode,metadata:result.metadata},null,2));
