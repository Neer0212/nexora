# NEXORA — PHASE 1: COMPREHENSIVE APPLICATION SECURITY AUDIT REPORT

**Document ID:** SEC-AUDIT-2026-PHASE1  
**Assessment Date:** November 7, 2026  
**Assessment Type:** Independent Static Code Analysis, Live Database RPC Verification, Deployment Posture & Supply-Chain Audit  
**Classification:** Confidential — Security Assessment  
**Audit Mode:** READ-ONLY (No code changes, no database state mutations, no migrations applied)

---

## 1. Executive Summary & Final Verdict

### Final Verdict: **NOT READY — HIGH-RISK SECURITY ISSUES IDENTIFIED**

Nexora demonstrates strong foundational security architecture in its core database design (strict Row Level Security across migrations 0001–0016, tenant isolation by `business_id`, parameterized queries via Supabase client, and exclusion of service-role keys from source control).

However, Phase 1 security verification identified **three critical/high-severity blockers** that prevent production release certification:

1. **Unapplied Critical Migrations & State Desynchronization (HIGH):**  
   Database migrations `0017_decision_scenarios.sql`, `0018_recommendations_governance.sql`, and `0019_autopilot_execution_governance.sql` have **never been applied** to the active Supabase instance (`ymoavopubdtkvfrcsjal.supabase.co`). Probing the live REST API confirms that `decision_scenarios`, `recommendation_lifecycle_events`, `autopilot_actions`, and `autopilot_action_events` return `HTTP 404 (PGRST205)`. Autopilot RPCs return `HTTP 404 (PGRST202)`. In production, Autopilot silently falls back to an ephemeral in-memory Node.js `Map`, bypassing database persistence, tenant RLS, and immutable audit logging entirely, while desynchronizing state across serverless lambda instances.
2. **Known Unpatched Framework Vulnerabilities with Unauthenticated RCE/SSRF (HIGH):**  
   The application depends on `next@16.3.3`, which contains multiple known CVEs including **GHSA-2464-fhr4-w9xw (Unauthenticated Remote Code Execution in Image Optimization via SVG)**, **GHSA-cjq9-62q9-8jv4 (SSRF in Image Optimization)**, **GHSA-mcj8-r9mp-w47p (Cache Poisoning)**, and **GHSA-p3m5-59mp-jv5r (Server Actions Denial of Service)**.
3. **Missing Production Security Hardening Headers & Permissive CORS (MEDIUM):**  
   The live Vercel deployment (`https://nexora-ten-beta.vercel.app/`) completely omits `Content-Security-Policy`, `X-Frame-Options` (Clickjacking), `X-Content-Type-Options: nosniff` (MIME sniffing), and `Referrer-Policy`, while returning `Access-Control-Allow-Origin: *` on server-rendered HTML documents.
4. **Defense-in-Depth Deficits in Server Actions & Unhandled Route Errors (MEDIUM / LOW):**  
   Multiple POS Server Actions (`saveExpense`, `saveCustomer`, `getCustomerHistory`) omit explicit server-side business membership verification in TypeScript/JavaScript, relying 100% on database RLS. Furthermore, unauthenticated requests to `/pos/customers`, `/pos/expenses`, `/pos/purchases`, and `/pos/suppliers` crash into Next.js error boundaries displaying `AUTH_REQUIRED` rather than cleanly redirecting to `/login`.

---

## 2. Overall Threat Model & Architecture Overview

Nexora is a multi-tenant business intelligence, point-of-sale, and automated decision-support system. The core trust boundaries and asset assets are modeled below:

```mermaid
flowchart TD
    subgraph Public Internet
        Attacker["Untrusted Client / Attacker"]
        LegitUser["Authenticated Business Operator"]
    end

    subgraph Edge & Vercel Infrastructure ["Vercel Edge Platform (nexora-ten-beta.vercel.app)"]
        NextProxy["Next.js App Router / Middleware"]
        PublicPages["Public Landing Page (/)"]
        ProtectedPages["Protected Dashboard & POS Pages"]
        ServerActions["Server Actions (/pos/*, /autopilot, etc.)"]
        InMemoryState["Ephemeral Node.js In-Memory Map (Autopilot Fallback)"]
    end

    subgraph Supabase BaaS ["Supabase Managed Infrastructure (PostgreSQL 15+)"]
        PostgREST["PostgREST API Engine"]
        RLS["PostgreSQL Row Level Security Engine"]
        CoreTables["Core Tenant Tables (0001-0016: businesses, orders, inventory, etc.)"]
        MissingTables["Missing Tables (0017-0019: scenarios, autopilot_actions, etc.) [404]"]
        SecDefRPC["SECURITY DEFINER RPCs (create_business, transition_* [404])"]
    end

    Attacker -->|Probe / Exploit Next.js CVEs / Clickjacking| NextProxy
    Attacker -->|Direct Anon Key REST Probing| PostgREST
    LegitUser -->|Session Cookie| NextProxy

    NextProxy --> PublicPages
    NextProxy --> ProtectedPages
    ProtectedPages --> ServerActions

    ServerActions -->|Fallback when DB fails| InMemoryState
    ServerActions -->|PostgREST Anon Token + User JWT| PostgREST
    PostgREST --> RLS
    RLS --> CoreTables
    PostgREST -.->|Table Not Found 404| MissingTables
```

### Threat Actors & Trust Boundaries:
1. **Unauthenticated Public Users:** Must have zero access to private tenant data, internal financial metrics, orders, or operational logs. Can only access public landing page and auth endpoints (`/login`, `/signup`).
2. **Tenant Cross-Contamination (Malicious Authenticated User):** An authenticated user belonging to Business A attempting to read, update, or delete data belonging to Business B.
3. **Privilege Escalation:** An unprivileged member attempting to execute owner-only governance actions (e.g., executing Autopilot recommendations, approving high-impact decisions).
4. **Platform Infrastructure / Supply Chain Attackers:** Targeting vulnerabilities in Next.js image optimization, Node.js packages, or Next.js server actions.

---

## 3. Scope & Attack Surface Inventory

### 3.1 Targets Assessed
- **Production URL:** `https://nexora-ten-beta.vercel.app/`
- **Database Backend:** `https://ymoavopubdtkvfrcsjal.supabase.co`
- **Local Codebase:** Branch `feat/landing-page-redesign` (HEAD: `a92261d`)
- **Database Migrations:** `supabase/migrations/0001_initial_schema.sql` through `0019_autopilot_execution_governance.sql`
- **Application Endpoints:** 49 App Router route files, 7 Server Action modules, Supabase Client configuration.

### 3.2 Key Dependencies Evaluated
- `next`: `16.3.3` (Vulnerable)
- `react`: `19.2.4` / `react-dom`: `19.2.4`
- `@supabase/supabase-js`: `^2.95.3`
- `@supabase/ssr`: `^0.8.0`
- `zod`: `^3.22.4` (Vulnerable)
- `lucide-react`: `^1.16.0`

---

## 4. Security Findings Grouped by Severity

```
+---------------------------------------------------------------------------------------+
|                                    FINDINGS SUMMARY                                   |
+-------------------+-------------+-----------------------------------------------------+
| Severity Level    | Total Count | Key Problem Areas                                   |
+-------------------+-------------+-----------------------------------------------------+
| Critical          | 0           | None directly verified in application custom logic  |
| High              | 2           | Unapplied DB Migrations 0017-0019; Next.js CVEs    |
| Medium            | 3           | Missing Security Headers; CORS; Server Action Auth  |
| Low               | 2           | POS Uncaught Error Boundary; Public RPC Visibility  |
| Informational     | 2           | Trigger function current_user nuance; Zod DoS       |
+-------------------+-------------+-----------------------------------------------------+
```

---

### HIGH SEVERITY FINDINGS

#### [SEC-HIGH-01] Production Database Desynchronization: Migrations 0017–0019 Unapplied
- **Vulnerability Type:** Operational Security Failure / Data Integrity & Governance Bypass
- **Affected Components:**
  - `supabase/migrations/0017_decision_scenarios.sql`
  - `supabase/migrations/0018_recommendations_governance.sql`
  - `supabase/migrations/0019_autopilot_execution_governance.sql`
  - `src/app/autopilot/actions.ts`
- **Impact:**
  - The live production Supabase instance is missing the schemas for Decision Scenarios, Recommendation Governance, and Autopilot Action Governance.
  - Calling `transition_recommendation_status` or `transition_autopilot_action_status` fails with `404 PGRST202`.
  - In `src/app/autopilot/actions.ts`, lines 73–84 and 107–119 contain a silent catch-and-fallback mechanism: when Supabase table `autopilot_actions` cannot be queried or updated, the action falls back to an **in-memory JavaScript `Map`** (`memoryActionStore`).
  - **Security Consequence:** Because Vercel executes Server Actions across multiple ephemeral serverless function instances, in-memory state is not shared between instances and is wiped on cold starts. Actions approved by an operator in one instance appear unapproved or disappear entirely in another instance. Crucially, the in-memory fallback **completely circumvents database Row Level Security and immutable audit logging**.
- **Runtime Evidence:**
  Direct queries using the public Supabase API key against `https://ymoavopubdtkvfrcsjal.supabase.co` returned:
  ```http
  GET /rest/v1/decision_scenarios?limit=1
  HTTP/2 404 Not Found
  {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.decision_scenarios' in the schema cache"}

  GET /rest/v1/autopilot_actions?limit=1
  HTTP/2 404 Not Found
  {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.autopilot_actions' in the schema cache"}

  POST /rest/v1/rpc/transition_autopilot_action_status
  HTTP/2 404 Not Found
  {"code":"PGRST202","details":null,"hint":null,"message":"Could not find the function public.transition_autopilot_action_status in the schema cache"}
  ```
- **Recommended Remediation:**
  Apply migrations `0017`, `0018`, and `0019` to the production Supabase database via standard deployment pipelines (`supabase db push` or migration runner). Remove the silent in-memory fallback in `src/app/autopilot/actions.ts` so that database failures fail closed rather than silently degrading into an ungoverned, ephemeral in-memory state.

---

#### [SEC-HIGH-02] Supply Chain Vulnerabilities: Critical & High CVEs in Next.js 16.3.3
- **Vulnerability Type:** Known Component Vulnerabilities (OWASP A06:2021 — Vulnerable and Outdated Components)
- **Affected Component:** `package.json` (`next: 16.3.3`)
- **CVE References:**
  - **GHSA-2464-fhr4-w9xw (Critical):** Remote Code Execution in Next.js Image Optimization via malformed SVG.
  - **GHSA-cjq9-62q9-8jv4 (High):** Server-Side Request Forgery (SSRF) in Image Optimization component.
  - **GHSA-mcj8-r9mp-w47p (High):** Cache Poisoning vulnerability in Next.js.
  - **GHSA-p3m5-59mp-jv5r (High):** Denial of Service (DoS) in App Router Server Actions.
- **Impact:**
  Unauthenticated external attackers can exploit Next.js internal image processing endpoints (e.g. `/_next/image`) to conduct SSRF against cloud internal metadata services (`http://169.254.169.254/`) or trigger unauthenticated denial of service and memory exhaustion against App Router Server Actions.
- **Verification Evidence:**
  Running `npm audit --json` on the repository produces:
  ```json
  "vulnerabilities": {
    "next": {
      "severity": "high",
      "via": ["GHSA-2464-fhr4-w9xw", "GHSA-cjq9-62q9-8jv4", "GHSA-mcj8-r9mp-w47p", "GHSA-p3m5-59mp-jv5r"],
      "range": ">=16.0.0 <16.4.5"
    }
  }
  ```
- **Recommended Remediation:**
  Upgrade `next` to `>=16.4.5` (or the latest stable release) in `package.json` and reinstall lockfile via `npm install`.

---

### MEDIUM SEVERITY FINDINGS

#### [SEC-MED-01] Missing Essential HTTP Security Headers in Production Deployment
- **Vulnerability Type:** Insecure Deployment Configuration (OWASP A05:2021 — Security Misconfiguration)
- **Affected Host:** `https://nexora-ten-beta.vercel.app/`
- **Missing Headers:**
  - `Content-Security-Policy` (CSP)
  - `X-Frame-Options` or `Content-Security-Policy: frame-ancestors`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy`
  - `Permissions-Policy`
- **Impact:**
  - **Clickjacking:** Without `X-Frame-Options: DENY` or `frame-ancestors 'none'`, third-party malicious websites can embed Nexora inside an invisible `<iframe>` and trick authenticated operators into clicking approval buttons on recommendations or simulated decisions.
  - **MIME Sniffing:** Browsers may interpret non-script responses as executable JavaScript if `X-Content-Type-Options: nosniff` is omitted.
  - **Cross-Site Scripting Mitigation:** Absence of CSP removes the primary defense-in-depth barrier against stored or reflected XSS and script injection.
- **Runtime Evidence:**
  HTTP request against `https://nexora-ten-beta.vercel.app/`:
  ```http
  GET / HTTP/2
  Host: nexora-ten-beta.vercel.app
  
  HTTP/2 200 OK
  strict-transport-security: max-age=63072000
  access-control-allow-origin: *
  x-matched-path: /
  x-vercel-id: bom1::8s9n4-1773034988713-d49909772ef9
  (Headers X-Frame-Options, Content-Security-Policy, X-Content-Type-Options are absent)
  ```
- **Recommended Remediation:**
  Configure security headers in `next.config.ts`:
  ```typescript
  const nextConfig = {
    async headers() {
      return [
        {
          source: "/(.*)",
          headers: [
            { key: "X-Frame-Options", value: "DENY" },
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
            { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://*.supabase.co;" }
          ]
        }
      ];
    }
  };
  ```

---

#### [SEC-MED-02] Overly Permissive `Access-Control-Allow-Origin: *` on Web HTML Responses
- **Vulnerability Type:** Insecure Cross-Origin Resource Sharing (CORS) Configuration
- **Affected URL:** `https://nexora-ten-beta.vercel.app/`
- **Impact:**
  While wildcard CORS is appropriate for public APIs, returning `access-control-allow-origin: *` on application HTML and Server Action responses can expose internal application structure and responses to unauthorized cross-origin reading when combined with browser credentialed fetches or misconfigured reverse proxies.
- **Runtime Evidence:**
  ```http
  curl.exe -I https://nexora-ten-beta.vercel.app/
  HTTP/2 200 
  access-control-allow-origin: *
  ```
- **Recommended Remediation:**
  Ensure wildcard CORS headers are restricted exclusively to dedicated public API routes (e.g. `/api/v1/public/*`) and removed from general server-rendered pages and dashboard routes.

---

#### [SEC-MED-03] Defense-in-Depth Deficit: POS Server Actions Omit Application-Level Business Membership Checks
- **Vulnerability Type:** Missing Server-Side Authorization Layer (Single Layer of Defense)
- **Affected Files:**
  - `src/app/pos/expenses/actions.ts` (`saveExpense`, `deleteExpense`)
  - `src/app/pos/customers/actions.ts` (`saveCustomer`, `getCustomerHistory`)
- **Detailed Code Analysis:**
  In `src/app/pos/expenses/actions.ts`:
  ```typescript
  export async function saveExpense(formData: FormData) {
    const supabase = await createClient();
    const businessId = formData.get("businessId") as string;
    // NOTICE: No check for user authentication (supabase.auth.getUser())
    // NOTICE: No query to verify user is a member of businessId in business_users
    const expenseData = {
      business_id: businessId,
      ...
    };
    const { data, error } = await supabase.from("expenses").insert(expenseData);
  }
  ```
  In `src/app/pos/customers/actions.ts`:
  ```typescript
  export async function getCustomerHistory(customerId: string) {
    const supabase = await createClient();
    // NOTICE: Zero authentication or authorization check in TypeScript
    const { data: orders } = await supabase.from("orders").select(...).eq("customer_id", customerId);
  }
  ```
- **Impact:**
  These actions delegate **100% of the authorization and multi-tenant boundary checks to database RLS**. While database RLS is properly enforced in migration `0001_initial_schema.sql` (where `expenses` and `customers` require `business_id IN (SELECT business_id FROM business_users WHERE user_id = auth.uid())`), standard secure coding practices require Defense-in-Depth. If an administrator alters an RLS policy or if service role credentials are ever introduced in a future refactor, these actions would immediately allow unauthorized cross-tenant insertion and data reading.
- **Recommended Remediation:**
  Enforce explicit authentication and tenant verification inside every Server Action before calling the database:
  ```typescript
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("UNAUTHORIZED");
  const { data: membership } = await supabase
    .from("business_users")
    .select("role")
    .eq("business_id", businessId)
    .eq("user_id", user.id)
    .single();
  if (!membership) throw new Error("FORBIDDEN: User not a member of target business");
  ```

---

### LOW SEVERITY FINDINGS

#### [SEC-LOW-01] Authentication Error Boundary Crashes on POS Protected Routes
- **Vulnerability Type:** Inconsistent Error Handling & Session Flow
- **Affected Routes:**
  - `src/app/pos/customers/page.tsx`
  - `src/app/pos/expenses/page.tsx`
  - `src/app/pos/purchases/page.tsx`
  - `src/app/pos/suppliers/page.tsx`
- **Description:**
  All four routes call `getWorkspaceContext()`, which throws `new Error("AUTH_REQUIRED")` when `auth.getUser()` is null. In `/autopsy` and `/dashboard`, this error is caught or handled by explicitly issuing `redirect("/login")`. However, on the POS sub-routes, the error is unhandled, causing Next.js to trigger the nearest `error.tsx` boundary.
- **Impact:**
  Unauthenticated users navigating directly to `/pos/customers` or `/pos/expenses` see a raw application error component displaying `Customers Error: AUTH_REQUIRED` rather than an immediate HTTP 307 redirect to the login page. While no sensitive data is disclosed, this violates clean session lifecycle expectations and exposes internal error identifiers.
- **Recommended Remediation:**
  Wrap `getWorkspaceContext()` in a try/catch block on all POS pages and issue `redirect("/login")` when `AUTH_REQUIRED` is encountered.

---

#### [SEC-LOW-02] PostgREST RPC Execute Permissions Not Explicitly Revoked from `PUBLIC`
- **Vulnerability Type:** Unnecessary Attack Surface Exposure on Database Functions
- **Affected Functions:**
  - `public.process_pos_checkout`
  - `public.process_pos_return`
- **Description:**
  PostgreSQL grants execute permissions to `PUBLIC` by default on newly created functions unless explicitly revoked. While `process_pos_checkout` is defined as `SECURITY INVOKER` and operates under the caller's RLS constraints (meaning an anonymous attacker cannot manipulate rows without a valid session), the RPC endpoint remains callable by the anonymous PostgREST role.
- **Impact:**
  Unauthenticated clients can invoke the function directly via `POST /rest/v1/rpc/process_pos_checkout`. The function executes down to its parameter validation logic before raising an exception (`Business not found`), needlessly consuming database CPU cycles.
- **Recommended Remediation:**
  Add explicit revocation in database migrations:
  ```sql
  REVOKE EXECUTE ON FUNCTION public.process_pos_checkout FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION public.process_pos_checkout TO authenticated;
  ```

---

### INFORMATIONAL FINDINGS

#### [SEC-INFO-01] Trigger Function `current_user` Semantics in Migration 0019
- **Observation:**
  Migration `0019_autopilot_execution_governance.sql` defines:
  ```sql
  CREATE OR REPLACE FUNCTION public.enforce_autopilot_action_initial_state()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  ...
  IF current_user IN ('authenticated', 'anon') THEN
  ```
  Inside a `SECURITY DEFINER` function, PostgreSQL changes `current_user` to the role that owns the function (e.g. `postgres`). Therefore, `current_user` will never be `'authenticated'` inside this trigger! To inspect the actual client role in Supabase PostgREST, `SESSION_USER`, `auth.role()`, or `current_setting('request.jwt.claim.role', true)` should be used instead.
- **Impact:** Informational for current deployment because migration 0019 is not yet applied, but must be fixed before migration 0019 is pushed to production.

#### [SEC-INFO-02] Zod DoS Vulnerability (GHSA-mrhx-c7xc-m3w5)
- **Observation:**
  `zod@3.22.4` contains a potential memory exhaustion DoS vulnerability when parsing deeply nested schema definitions. Update to `zod@^3.24.1`.

---

## 5. Security Control Matrix

| Security Control | Documented / Intended | Implemented in Code | Runtime Verified on Live Deployment | Operational Status | Evidence & Verification Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Row Level Security (Core Tables)** | Yes | Yes (0001–0016) | Yes | **PASS** | Probed `businesses`, `orders`, `products`, `inventory`, `dataset_rows` with anon key; all return `200 []` (0 rows leaked). |
| **Tenant Isolation by Business ID** | Yes | Yes | Yes | **PASS** | RLS filters all tables with `business_id IN (SELECT business_id FROM business_users WHERE user_id = auth.uid())`. |
| **Service Role Secret Protection** | Yes | Yes | Yes | **PASS** | Zero occurrences of `SUPABASE_SERVICE_ROLE_KEY` in Git history or client bundles. Only publishable key exposed. |
| **Decision Scenario Persistence** | Yes | Yes (0017) | No | **FAIL** | Table `decision_scenarios` returns HTTP 404 on live Supabase instance. Migration 0017 not applied. |
| **Recommendation Governance RPC** | Yes | Yes (0018) | No | **FAIL** | `transition_recommendation_status` returns HTTP 404 on live Supabase instance. Migration 0018 not applied. |
| **Autopilot Execution Governance** | Yes | Yes (0019) | No | **FAIL** | `autopilot_actions` and RPC return HTTP 404. Falls back to ephemeral in-memory Map in serverless lambda. |
| **HTTP Transport Security (HSTS)** | Yes | Yes | Yes | **PASS** | `strict-transport-security: max-age=63072000` verified on Vercel deployment. |
| **Clickjacking Protection** | Yes | No | No | **FAIL** | `X-Frame-Options` and `frame-ancestors` missing on live deployment. |
| **Content Security Policy (CSP)** | Yes | No | No | **FAIL** | `Content-Security-Policy` header completely absent on all routes. |
| **MIME-Type Sniffing Protection** | Yes | No | No | **FAIL** | `X-Content-Type-Options: nosniff` header missing on live deployment. |
| **Defense-in-Depth on Server Actions** | Yes | Partial | Partial | **FAIL** | POS actions (`saveExpense`, `saveCustomer`) lack TS-layer tenant authorization checks. |
| **Unauthenticated Route Redirection** | Yes | Partial | Yes | **FAIL** | `/dashboard` redirects via RSC; `/pos/customers` crashes with unhandled `AUTH_REQUIRED` error boundary. |

---

## 6. Comprehensive Findings Table

| Finding ID | Severity | Title / Vulnerability | Affected Component | Impact | Remediation Summary |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-HIGH-01** | **High** | Migrations 0017–0019 Unapplied in Production | Supabase DB / `actions.ts` | Autopilot and Recommendations state fails DB persistence; silent fallback to ephemeral in-memory Map breaks RLS & audit. | Apply migrations 0017–0019 to production Supabase; remove in-memory fallback. |
| **SEC-HIGH-02** | **High** | Critical & High CVEs in Next.js 16.3.3 | `package.json` (`next`) | Known unauthenticated RCE (SVG image optimization), SSRF, cache poisoning, and DoS vulnerabilities. | Upgrade Next.js to `>=16.4.5`. |
| **SEC-MED-01** | **Medium** | Missing Clickjacking & CSP Headers | `next.config.ts` / Vercel | Site vulnerable to UI redressing (Clickjacking) and lacks CSP defense-in-depth against XSS. | Add `X-Frame-Options: DENY` and CSP headers in `next.config.ts`. |
| **SEC-MED-02** | **Medium** | Permissive `Access-Control-Allow-Origin: *` | Vercel Deployment | Wildcard CORS header returned on server-rendered application HTML responses. | Restrict CORS headers to dedicated public API routes. |
| **SEC-MED-03** | **Medium** | Missing TypeScript Business Membership Checks | POS Server Actions | POS Server Actions rely 100% on DB RLS with zero application-level tenant verification. | Add `auth.getUser()` and `business_users` role verification to all Server Actions. |
| **SEC-LOW-01** | **Low** | Unhandled `AUTH_REQUIRED` on POS Pages | `src/app/pos/*/page.tsx` | Visiting POS routes while unauthenticated crashes into Next.js error boundary instead of redirecting to login. | Wrap `getWorkspaceContext()` in try/catch and invoke `redirect("/login")`. |
| **SEC-LOW-02** | **Low** | Public Execution Grants on POS RPCs | `0015_pos_features.sql` | `process_pos_checkout` callable by `anon` role, exposing RPC signature and consuming database resources. | Add `REVOKE EXECUTE FROM PUBLIC; GRANT TO authenticated`. |
| **SEC-INFO-01**| **Info** | `current_user` in SECURITY DEFINER Trigger | `0019_autopilot_execution` | `current_user` inside SECURITY DEFINER is function owner, making caller checks ineffective. | Use `SESSION_USER` or `auth.role()` in migration 0019. |
| **SEC-INFO-02**| **Info** | Zod ReDoS / Memory Exhaustion | `package.json` (`zod`) | High memory consumption when parsing deeply nested structures. | Upgrade `zod` to `>=3.24.1`. |

---

## 7. Live Deployment & HTTP Header Analysis

### Host: `https://nexora-ten-beta.vercel.app/`
Direct probe results conducted during the assessment:

```http
# Response Headers for Root Page (GET /)
HTTP/2 200 OK
date: Sat, 07 Mar 2026 05:43:08 GMT
content-type: text/html; charset=utf-8
access-control-allow-origin: *
cache-control: s-maxage=31536000
strict-transport-security: max-age=63072000
x-vercel-id: bom1::8s9n4-1773034988713-d49909772ef9

# Security Header Audit Checklist:
[PASS] Strict-Transport-Security: Present (max-age=63072000)
[FAIL] X-Frame-Options: MISSING
[FAIL] Content-Security-Policy: MISSING
[FAIL] X-Content-Type-Options: MISSING
[FAIL] Referrer-Policy: MISSING
[FAIL] Permissions-Policy: MISSING
[WARN] Access-Control-Allow-Origin: Set to wildcard '*' on root HTML document
```

### Protected Route Probe (`GET /dashboard`)
- Status: `HTTP/2 200 OK`
- Behavior: Instead of an immediate HTTP `307 Temporary Redirect` response header from the edge middleware, Next.js App Router responds with `200 OK` containing a client-side meta refresh:
  ```html
  <meta http-equiv="refresh" content="1;url=/login"/>
  ```
  along with an RSC streaming chunk:
  ```text
  1:D{"digest":"NEXT_REDIRECT;replace;/login;307;;"}
  ```
- **Security Assessment:** No protected business data or customer records are leaked in the initial HTML or RSC payload. However, relying on client-side streaming redirects rather than edge middleware HTTP 307 redirects allows search crawlers and scanners to receive 200 responses on protected paths.

---

## 8. Database Migrations & Runtime Verification Matrix

We tested every migration state against the active Supabase project (`https://ymoavopubdtkvfrcsjal.supabase.co`):

| Migration Range | Target Schema & Tables | Production Status | PostgREST Response | Verification Conclusion |
| :--- | :--- | :---: | :---: | :--- |
| **0001–0016** | `businesses`, `business_users`, `datasets`, `data_imports`, `entities`, `products`, `suppliers`, `customers`, `projects`, `orders`, `order_items`, `invoices`, `payments`, `expenses`, `inventory`, `inventory_transactions`, `business_events`, `recommendations`, `dataset_rows`, `goals`, `purchases`, `purchase_items`, `notifications` | **APPLIED** | `HTTP 200 []` | Tables exist. RLS is actively enforced; unauthenticated requests receive empty sets. |
| **0017** | `decision_scenarios` | **NOT APPLIED** | `HTTP 404 (PGRST205)` | Table does not exist in schema cache. Scenarios cannot be persisted. |
| **0018** | `recommendation_lifecycle_events`, `transition_recommendation_status()` | **NOT APPLIED** | `HTTP 404 (PGRST205 / PGRST202)` | Table and RPC function do not exist. Recommendation state transitions fail. |
| **0019** | `autopilot_actions`, `autopilot_action_events`, `transition_autopilot_action_status()` | **NOT APPLIED** | `HTTP 404 (PGRST205 / PGRST202)` | Table and RPC function do not exist. Triggers in-memory fallback. |

---

## 9. Dependency & Supply Chain Vulnerability Report

Running `npm audit` on the project repository identified **24 package vulnerabilities** (1 Critical, 7 High, 16 Moderate):

| Package | Severity | Advisory ID | Vulnerability Summary | Required Fix |
| :--- | :---: | :--- | :--- | :--- |
| `next` (`16.3.3`) | **Critical** | GHSA-2464-fhr4-w9xw | Remote Code Execution in Image Optimization (SVG parsing) | Upgrade to `next@>=16.4.5` |
| `next` (`16.3.3`) | **High** | GHSA-cjq9-62q9-8jv4 | Server-Side Request Forgery (SSRF) in Image Optimization | Upgrade to `next@>=16.4.5` |
| `next` (`16.3.3`) | **High** | GHSA-mcj8-r9mp-w47p | Cache Poisoning in Next.js Applications | Upgrade to `next@>=16.4.5` |
| `next` (`16.3.3`) | **High** | GHSA-p3m5-59mp-jv5r | Denial of Service in App Router Server Actions | Upgrade to `next@>=16.4.5` |
| `undici` | **High** | GHSA-4w7w-5xrc-9h26 | Cross-user cache poisoning/disclosure via redirects | Transitive via Next.js; resolved with Next upgrade |
| `undici` | **High** | GHSA-2m5v-pch6-74hx | TLS verification bypass in Agent | Transitive via Next.js; resolved with Next upgrade |
| `zod` (`3.22.4`) | **Moderate** | GHSA-mrhx-c7xc-m3w5 | Memory exhaustion via unbounded schema recursion | Upgrade to `zod@^3.24.1` |

---

## 10. Prioritized Remediation Roadmap

### Phase 1: Immediate Blockers (Must resolve before any production release)
1. **Apply Missing Database Migrations:**  
   Execute `0017_decision_scenarios.sql`, `0018_recommendations_governance.sql`, and `0019_autopilot_execution_governance.sql` against the Supabase database.
2. **Correct Trigger Function Caller Check:**  
   In migration `0019_autopilot_execution_governance.sql`, replace `current_user IN ('authenticated', 'anon')` with `auth.role() IN ('authenticated', 'anon')` or `SESSION_USER` prior to deployment.
3. **Patch Next.js Framework:**  
   Update `next` to version `>=16.4.5` to eliminate the Critical RCE and High SSRF/Cache Poisoning vulnerabilities.
4. **Remove Unsafe In-Memory Autopilot Store:**  
   Eliminate `memoryActionStore` in `src/app/autopilot/actions.ts`. Ensure failures to persist to Supabase throw an explicit error rather than silently degrading into an ungoverned in-memory Map.

### Phase 2: Security Hardening (Target within 5 business days)
1. **Inject Hardened HTTP Security Headers:**  
   Add `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and a strict `Content-Security-Policy` to `next.config.ts`.
2. **Implement Defense-in-Depth in POS Server Actions:**  
   Add explicit `supabase.auth.getUser()` and `business_users` role verification to `src/app/pos/expenses/actions.ts` and `src/app/pos/customers/actions.ts`.
3. **Handle Route Authentication Exceptions:**  
   Update `/pos/customers`, `/pos/expenses`, `/pos/purchases`, and `/pos/suppliers` to issue `redirect("/login")` when `getWorkspaceContext()` throws `AUTH_REQUIRED`.

### Phase 3: Long-Term Governance & Attack Surface Minimization
1. **Revoke Public RPC Grants:**  
   Explicitly revoke execute privileges from `PUBLIC` on `process_pos_checkout` and `process_pos_return`, granting execute only to `authenticated`.
2. **Restrict CORS:**  
   Remove `Access-Control-Allow-Origin: *` from the root document and restrict it to specific external APIs.

---

## 11. Residual Risks & Audit Limitations

- **Black-Box Limitation on Third-Party Services:** Supabase managed infrastructure (PostgREST runtime, auth daemon, and storage engine) was assessed from an API boundary; internal hypervisor configuration was not in scope.
- **Dynamic Penetration Testing Limitation:** Active automated vulnerability scanning and DDoS stress testing were not conducted against Vercel edge infrastructure in accordance with read-only rules of engagement.
- **Client Session Secrets:** No secrets were exposed in the client repository or git commit history. All runtime API keys identified in the client bundle are standard public anon keys designed for public distribution alongside Row Level Security.
