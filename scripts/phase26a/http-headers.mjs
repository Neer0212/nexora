import fs from 'node:fs'
const results=[]
for(const pathname of ['/login','/icon.png']) {
  const url='http://127.0.0.1:3266'+pathname
  const response=await fetch(url,{redirect:'error'})
  const names=['content-security-policy','strict-transport-security','x-frame-options','x-content-type-options','referrer-policy','permissions-policy']
  const headers=Object.fromEntries(names.map(n=>[n,response.headers.get(n)]))
  const passed=response.status===200&&names.every(n=>headers[n])&&!headers['content-security-policy'].includes('unsafe-eval')
  results.push({url,status:response.status,headers,passed,authenticated:false,remote_requests_issued_by_test:0})
  await response.arrayBuffer()
}
fs.writeFileSync('artifacts/phase26a/http-headers.json',JSON.stringify({time:new Date().toISOString(),results},null,2))
console.log(JSON.stringify(results,null,2))
if(results.some(r=>!r.passed))process.exitCode=1
