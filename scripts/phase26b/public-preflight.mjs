import fs from 'node:fs';
import { validateSupabaseConfiguration, STAGING_ORIGIN, STAGING_PROJECT_REF } from '../../src/lib/supabase/config.mjs';

// Public GET endpoints only. Never read .env.local or privileged credentials.
const evidence = { timestamp: new Date().toISOString(), expectedProject: STAGING_PROJECT_REF, expectedOrigin: STAGING_ORIGIN, requests: [], remoteSQLExecuted: false };
try {
  const contents = fs.readFileSync('.env.staging.local', 'utf8');
  const read = name => {
    const match = contents.match(new RegExp('^' + name + '\\s*=\\s*(.*)$', 'm'));
    return match?.[1].trim().replace(/^(['"])(.*)\1$/, '$2');
  };
  const config = validateSupabaseConfiguration({ environment: 'staging', url: read('NEXT_PUBLIC_SUPABASE_URL'), publishableKey: read('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') });
  evidence.publicConfigurationAccepted = true;
  for (const endpoint of ['/auth/v1/settings', '/rest/v1/']) {
    try {
      const response = await fetch(STAGING_ORIGIN + endpoint, { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(15000), headers: { apikey: config.publishableKey, Accept: 'application/json' } });
      const ref = response.headers.get('sb-project-ref');
      const item = { endpoint, method: 'GET', status: response.status, returnedProject: ref, identityMatches: ref === STAGING_PROJECT_REF };
      if (ref !== STAGING_PROJECT_REF) {
        evidence.requests.push(item);
        break;
      }
      const body = await response.json();
      if (endpoint === '/auth/v1/settings' && response.ok) {
        item.authSettings = Object.fromEntries(Object.entries(body).filter(([name,value]) => ['disable_signup','autoconfirm','mailer_autoconfirm','phone_autoconfirm'].includes(name) && typeof value === 'boolean'));
        item.externalProviders = Object.fromEntries(Object.entries(body.external ?? {}).filter(([, value]) => typeof value === 'boolean'));
      } else if (endpoint === '/rest/v1/' && response.ok) {
        item.openAPIVersion = body.swagger ?? body.openapi ?? null;
        item.exposedRPCNames = Object.keys(body.paths ?? {}).filter(p => p.startsWith('/rpc/')).map(p => p.slice(5));
      }
      evidence.requests.push(item);
    } catch {
      evidence.requests.push({ endpoint, status: 'blocked', reason: 'Public HTTPS request did not complete; credentials and raw errors suppressed.' });
    }
  }
} catch {
  evidence.publicConfigurationAccepted = false;
  evidence.blocker = 'Public staging configuration unavailable or rejected; raw values suppressed.';
}
fs.mkdirSync('artifacts/phase26b', { recursive: true });
fs.writeFileSync('artifacts/phase26b/public-preflight.json', JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence, null, 2));
