# CAUSALSHIELD AI — COMPLETE MEMBER A + MEMBER B INTEGRATION AUDIT REPORT

**Parent Directory:** `C:\Projects\CausalShield Ai`  
**Member A Actual Application Root:** `C:\Projects\CausalShield Ai\CausalShield_Research\CausalShield_Research\causalshield-oncall`  
**Member B Application Root:** `C:\Projects\CausalShield Ai\CausalShield-App`  
**Audit Date:** 2026-12-12  
**Mode:** Audit-only (zero source files, manifests, or fixtures modified)

---

## 1. Executive Summary

Both Member A (`causalshield-oncall`, Git commit `4439afc`, Stage 9) and Member B (`CausalShield-App`, Phases 1–8 + rebranding) have built **complete, independent, full-stack Next.js 16.2.6 applications** derived from the `GroundMesh-On-Call` Apache-2.0 foundation:
- **Member A (`causalshield-oncall`)** focused on deep backend security hardening: HMAC-signed reviewer tokens (`lib/operator-auth.ts`), SHA-256 hash-chained audit logs (`lib/audit-engine.ts`), bounded request bodies (`lib/request-guard.ts`), multi-provider AI adapter (`lib/ai-provider.ts` supporting OpenAI/Anthropic/Gemini), 10-check verification (`lib/verifier.ts`), and 13 passing Vitest suites (94 tests).
- **Member B (`CausalShield-App`)** focused on the complete **CausalShield AI** product UI, **DemoStore** (`/store`), **10-node Live Operations** SSE canvas (`app/page.tsx`, `components/workflow/*`), **System Diagnostics**, `PARTIAL`/`VALIDATED` Evidence Graph, printable HTML/JSON reports, Gemini 429/retry/auth diagnostics (`lib/hermes.ts`), and 9 passing Vitest suites (79 tests).

Because both teams built parallel full-stack implementations independently, **their API routes, request/response schemas, and module layouts have major incompatibilities** if merged wholesale—even though both apps share identical `package.json` runtime dependencies.

---

## 2. Project Inventory

### Member A (`C:\Projects\CausalShield Ai\CausalShield_Research`)
Top-level folders: `casa`, `CausalShield_Research`, `GroundMesh-On-Call`, `nightmend`, `NightWarden`, `oktsec`, `RunbookHermes`, `sentry-loop`, `SREGym`, `vigil`.  
- The 9 named research repositories are external reference/research repos.
- Member A's actual CausalShield backend is nested at:  
  `CausalShield_Research\CausalShield_Research\causalshield-oncall`
  - **API Routes (`app/api/`):** `causalshield/{baseline,logs,reset,status}`, `demo/{customer/checkout,diagnostics,fault,[target]/checkout,[target]/health}`, `github/summary`, `hermes/{capabilities,health,runs,runs/[id]}`, `incidents/{approval,approve,current,investigate,reject,remediate,report,reset,start,verify}`, `security/{audit,evaluate,events}`, `store/checkout`.
  - **Backend Modules (`lib/`):** `ai-provider.ts`, `approval-http.ts`, `approval-store.ts`, `approvals.ts`, `audit-engine.ts`, `context-pack.ts`, `contracts.ts`, `demo.ts`, `evidence-freshness.ts`, `evidence-store.ts`, `hermes.ts`, `incident-report.ts`, `incidents.ts`, `investigator.ts`, `operator-auth.ts`, `policy.ts`, `redaction.ts`, `remediator.ts`, `request-guard.ts`, `security-gateway.ts`, `synthetic-state.ts`, `telemetry.ts`, `tool-dispatcher.ts`, `verification-checks.ts`, `verifier.ts`, `causalshield/{baseline,contracts,detection,store}.ts`.
  - **Tests (`tests/`):** 13 Vitest `.test.ts` files (Stage 0–9 + `demo.test.ts`), `rendered-html.test.mjs`, `test_scaffold.py`.

### Member B (`C:\Projects\CausalShield Ai\CausalShield-App`)
- **Pages (`app/`):** `page.tsx` (Live Operations, Incidents, Reports), `store/page.tsx` + `store/layout.tsx` (DemoStore), `layout.tsx`, `manifest.ts`.
- **Workflow Components (`components/workflow/`):** `WorkflowStatusBar`, `SystemDiagnosticsPanel`, `WorkflowToolbar`, `WorkflowCanvas`, `WorkflowNode`, `WorkflowEdge`, `NodeDetailsPanel`, `EvidenceGraph`, `RemediationPanel`, `VerificationPanel`, `ApprovalPanel`, `IncidentReportPanel`, `LiveExecutionLog`.
- **API Routes (`app/api/`):** `demo/{customer/checkout,diagnostics,fault,provider-stub,[target]/checkout,[target]/health}`, `github/summary`, `hermes/{capabilities,health,runs,runs/[id]}`, `incidents/{current,reset,start,[incidentId]/approve,[incidentId]/investigate,[incidentId]/reject,[incidentId]/remediate,[incidentId]/report,[incidentId]/verify}`, `security/{demo,events}`, `workflow/stream`.
- **Backend Modules (`lib/`):** `contracts.ts`, `context-pack.ts`, `demo.ts`, `hermes.ts`, `incidents.ts`, `policy.ts`, `telemetry.ts`, `approval/store.ts`, `investigation/{engine,evidence}.ts`, `remediation/{engine,proposal}.ts`, `reports/incident-report.ts`, `security/{audit,gateway,redaction}.ts`, `verification/{oracle,verdict}.ts`, `workflow/{contracts,events}.ts`.
- **Tests (`tests/`):** 9 Vitest `.test.ts` files (`approval`, `demo`, `demostore`, `incident-report`, `investigation`, `safety`, `security-gateway`, `verification`, `workflow-dashboard`).

---

## 3. Member A Implementation Audit (`causalshield-oncall`)

| Capability | File(s) | Status | Notes / Limitations |
|---|---|---|---|
| **Incident Detection & Baseline** | `lib/incidents.ts`, `lib/causalshield/detection.ts`, `lib/causalshield/baseline.ts` | **Complete** | Synchronous per-`scenarioVersion` reservation + immutable `FailingBaseline` hashes (`customerConfigHash`, `productionConfigHash`, `previewConfigHash`, `checkoutCodeHash`, `runbookHash`). In-memory `globalThis` store. |
| **Synthetic State & Telemetry** | `lib/synthetic-state.ts`, `lib/telemetry.ts` | **Complete** | Isolated `SCENARIO_TEMPLATES`, `scenarioVersion` counter, bounded telemetry list. |
| **Security Gateway & Dispatcher** | `lib/security-gateway.ts`, `lib/tool-dispatcher.ts` | **Complete** | Default-deny ACL (`investigator`, `remediator`, `verifier`, `operator`), untrusted browser header rejection, `verifyDiskAndBaselineIntegrity()`. |
| **Redaction & Audit Chain** | `lib/redaction.ts`, `lib/audit-engine.ts` | **Complete** | Scrubs secrets + runtime env literals; SHA-256 hash-chained `verifyAuditChain()`. |
| **AI Provider & Investigation** | `lib/ai-provider.ts`, `lib/investigator.ts`, `lib/context-pack.ts` | **Complete** | Multi-provider (`openai`, `anthropic`, `gemini`), 256 KiB cap, 3–5 step bounded loop, rejects invented source IDs. *No `RATE_LIMITED` cooldown or `BILLING_RESTRICTED`/`QUOTA_EXHAUSTED` distinction.* |
| **Remediation & Policy** | `lib/remediator.ts`, `lib/policy.ts` | **Complete** | `TypedCorrectionProposalSchema`, strict 1-file `demo/config.preview.json` / `candidate_preview` scope, `proposalDigest`. |
| **Verification Engine** | `lib/verifier.ts`, `lib/verification-checks.ts` | **Complete** | 10 mandatory checks (`CHECK_A`..`CHECK_J`), recomputes digests, never auto-approves. |
| **Approval & Reporting** | `lib/approval-http.ts`, `lib/approvals.ts`, `lib/approval-store.ts`, `lib/incident-report.ts` | **Complete** | HMAC-signed `HumanReviewerIdentity` (`lib/operator-auth.ts`), replay/stale protection, JSON & Markdown/text reports (*no HTML export*). |
| **Safe Reset** | `lib/incidents.ts` (`resetDemo`), `app/api/incidents/reset/route.ts` | **Complete** | `refuseIfActive: true` blocks reset during active stages; requires operator auth token. |

---

## 4. Member B Implementation Audit (`CausalShield-App`)

- **DemoStore (`app/store/page.tsx`):** Complete white/blue storefront with quantity selector (`1–5`), Mock Payment (`POST /api/demo/customer/checkout`), real HTTP 200/500 rendering, and Developer Fault Controls (`GET/POST /api/demo/fault` with `x-causalshield-operator: "developer"`). Uses real backend responses, zero fake payments.
- **Live Operations (`app/page.tsx`, `components/workflow/*`):** 10-node pan/zoom canvas connected to real SSE (`/api/workflow/stream` + 2.5s poll fallback), collapsible **System Diagnostics**, `PARTIAL` vs `VALIDATED` Evidence Graph, Security Decision Timeline (`POST /api/security/demo`), Remediation, 9-check Verification, Human Approval/Rejection, JSON & printable HTML Incident Reports, and `Reset Demo`.
- **Gemini Integration (`lib/hermes.ts`):** Native Gemini Developer API (`x-goog-api-key`), `.env.local` precedence, structured 429/401/403 error classification (`RATE_LIMITED`, `QUOTA_EXHAUSTED`, `BILLING_RESTRICTED`, `AUTHENTICATION_FAILED`, `MODEL_NOT_AVAILABLE`), `canRetryInvestigation()`, `verifyGeminiProviderRecovery()`, and dev-only `provider-stub` (`403` in production).

---

## 5. API Compatibility Matrix

| Method | Endpoint | Member A (`causalshield-oncall`) | Member B (`CausalShield-App`) | Status | Key Differences |
|---|---|---|---|---|---|
| `POST` | `/api/demo/customer/checkout` | `app/api/demo/customer/checkout/route.ts` | `app/api/demo/customer/checkout/route.ts` | **PARTIAL MATCH** | Both return `200`/`500` + `requestId`/`eventId`/`incidentId`; Member A uses `scenario` + `service: "checkout"`, Member B uses `faultMode` + `service: "demostore-checkout"` + `preFaultObservation`. |
| `POST` | `/api/demo/fault` | `app/api/demo/fault/route.ts` | `app/api/demo/fault/route.ts` | **MISMATCH** | Member A expects `{ scenario }` + `Authorization: Bearer` / `x-operator-token`; Member B sends `{ fault }` + `x-causalshield-operator: "developer"`. |
| `GET` | `/api/incidents/current` | `app/api/incidents/current/route.ts` | `app/api/incidents/current/route.ts` | **MISMATCH** | Member A returns `{ ...incident, scenario, telemetryCount, aiProvider, hermesAdapter }`; Member B expects `{ ...incident, incidentId, state, evidence, hypotheses, audit, proposal, candidate, verification, approval, report, retryEligibility, releaseStatus }`. |
| `GET` | `/api/security/events` | `app/api/security/events/route.ts` | `app/api/security/events/route.ts` | **MISMATCH** | Member A returns `AuditEntry` (`verdict`, `permissionDecision`, `redactedSummary`, `chainVerification`); Member B UI expects `SecurityAuditEvent` (`auditId`, `action`, `decision`, `reason`, `executionOutcome`). |
| `POST` | `/api/security/demo` | *Missing* | `app/api/security/demo/route.ts` | **BACKEND MISSING** (in A) | Member B Node 03 "Test Allowed/Blocked" buttons call this route. |
| `POST` | `/api/incidents/approve` vs `/api/incidents/[incidentId]/approve` | Flat `/api/incidents/approve` | Dynamic `/api/incidents/[incidentId]/approve` | **MISMATCH** | Different URL structure + Member A requires operator Bearer/`x-operator-token` + `confirm: true`; Member B sends `{ proposalId, candidateId, verificationId, candidateDigest, confirmed, comment }`. |
| `POST` | `/api/incidents/reject` vs `/api/incidents/[incidentId]/reject` | Flat `/api/incidents/reject` | Dynamic `/api/incidents/[incidentId]/reject` | **MISMATCH** | Different URL structure + auth header/body differences. |
| `GET/POST` | `/api/incidents/report` vs `/api/incidents/[incidentId]/report` | `GET /api/incidents/report` (`json\|markdown\|md\|text`) | `GET/POST /api/incidents/[incidentId]/report` (`json\|html`) | **MISMATCH** | Different URL, Member A lacks `POST` & `html` format, and returns `Stage7IncidentReport` (`incidentSummary`) vs Member B's `IncidentReport`. |
| `POST` | `/api/incidents/investigate` / `remediate` / `verify` | Flat `/api/incidents/{investigate,remediate,verify}` | Dynamic `/api/incidents/[incidentId]/{investigate,remediate,verify}` | **MISMATCH** | URL structure & response shapes differ. |
| `GET` | `/api/workflow/stream` | *Missing* | `app/api/workflow/stream/route.ts` | **BACKEND MISSING** (in A) | Required for Member B's Live Operations SSE & polling cursor. |
| `POST` | `/api/incidents/reset` | `app/api/incidents/reset/route.ts` | `app/api/incidents/reset/route.ts` | **PARTIAL MATCH** | Member A requires `Authorization: Bearer` / `x-operator-token` and refuses if active (`409`); Member B accepts unauthenticated loopback `POST` and clears diagnostics/locks. |

---

## 6. Shared Types & Schema Compatibility

- **Incident Status Enum:** Member A uses `"idle" | "detected" | "investigating" | "context_ready" | "running" | "ready" | "blocked" | "failed"`; Member B uses `"idle" | "detected" | "running" | "ready" | "blocked" | "failed"`.
- **Evidence & Hypotheses:** Member A uses `IncidentContextPack` (`sources[]`, `missingSources[]`, `relationships[]`) and `stage4Investigation`; Member B uses `investigation.evidenceNodes[]`, `evidenceEdges[]`, `hypotheses[]`. Member B's UI **cannot** render Member A's `/api/incidents/current` payload without a translation adapter.
- **Remediation Target:** Member A uses `target: "demo/config.preview.json"` / `"candidate_preview"`; Member B uses `targetId: "demo-store/preview-config"`.
- **Recommendation:** Establish `lib/contracts.ts` in `CausalShield-App` as the single shared schema authority, and add compatibility types/mappers only for any adopted Member A security primitives (`AuditChain`, `RequestGuard`, `OperatorAuth`).

---

## 7. Dependency Compatibility

Both `causalshield-oncall/package.json` and `CausalShield-App/package.json` share the **exact same core stack**:
- `node >=22.13.0`, `next: 16.2.6`, `react: 19.2.6`, `react-dom: 19.2.6`, `zod: ^4.4.3`, `lucide-react: ^1.24.0`, `motion: ^12.42.2`, `drizzle-orm: 0.45.2`, `typescript: 5.9.3`, `vitest: ^4.1.10`.
- **Zero dependency or version conflicts** exist between Member A's backend modules and Member B's Next.js app. Member A's modules can run cleanly inside `CausalShield-App` without installing new packages.

---

## 8. File Ownership & Conflict Matrix

- **High-Conflict Overlapping Files (Exist in Both Roots with Divergent Implementations):**
  - `lib/contracts.ts`, `lib/incidents.ts`, `lib/policy.ts`, `lib/telemetry.ts`, `lib/hermes.ts`, `lib/demo.ts`, `lib/context-pack.ts`
  - `app/api/incidents/current/route.ts`, `reset/route.ts`, `start/route.ts`, `app/api/demo/customer/checkout/route.ts`, `fault/route.ts`, `app/api/security/events/route.ts`
- **Client/Server Boundary Check:** In `CausalShield-App`, `app/page.tsx` and `components/workflow/*` import only types (`import type ...`) and pure client-safe helpers (`lib/workflow/contracts.ts`). No server-only secrets (`GEMINI_API_KEY`, `node:fs`, `node:crypto`) are imported into client bundles.

---

## 9. Gemini Integration Compatibility

- **Member A (`lib/ai-provider.ts`):** Supports `openai`, `anthropic`, and `gemini` via `CAUSALSHIELD_AI_PROVIDER`, `GEMINI_API_KEY` or `GOOGLE_API_KEY`, with a 256 KiB response cap (`MAX_PROVIDER_RESPONSE_BYTES`), 20–60s timeout, and `MAX_OUTBOUND_PROMPT_CHARS = 120_000`. Does **not** classify 429 `RATE_LIMITED` vs `QUOTA_EXHAUSTED` vs `BILLING_RESTRICTED` or enforce cooldowns.
- **Member B (`lib/hermes.ts`):** Focused Gemini Developer API REST (`x-goog-api-key`, `gemini-3-flash-preview`), prefers `.env.local` over stale Windows env, implements `classifyGeminiHttpError()`, `canRetryInvestigation()`, `verifyGeminiProviderRecovery()`, cooldowns, and `cachedEvidence` reuse.
- **Recommendation:** Retain Member B's `lib/hermes.ts` Gemini adapter as the single provider implementation, optionally adopting Member A's 256 KiB response size cap (`MAX_PROVIDER_RESPONSE_BYTES`).

---

## 10. Security & Integrity Review

- **Member A Strengths Worth Adopting:**
  1. `lib/request-guard.ts` (`readBoundedRequestBody()`): Prevents oversized JSON DoS payloads on `POST` routes.
  2. `lib/audit-engine.ts` (`verifyAuditChain()`): Tamper-evident SHA-256 hash chain over audit records.
  3. `lib/operator-auth.ts`: Constant-time `timingSafeEqual` token check + HMAC-signed `HumanReviewerIdentity` + untrusted header rejection (`x-agent-role`, `x-reviewer-id`, `x-auto-approve`).
- **Member B Strengths Already Active:**
  - Server-side `executeTool()` gateway, `provider-stub` 403 in production, SHA-256 candidate/baseline digests, stale & replay protection, `.env.local` isolation, and zero secrets in client bundles.

---

## 11. Testing Results (Executed Safely Offline, Zero Gemini Quota Spent)

| Project | Command | Exit Code | Result |
|---|---|---|---|
| **Member A (`causalshield-oncall`)** | `npm run typecheck` | `0` | **PASS** |
| **Member A (`causalshield-oncall`)** | `GEMINI_API_KEY="" npm test` | `0` | **PASS** — **13 test files passed (13), 94 tests passed (94)** |
| **Member B (`CausalShield-App`)** | `npm run typecheck` | `0` | **PASS** |
| **Member B (`CausalShield-App`)** | `npm test` | `0` | **PASS** — **9 test files passed (9), 79 tests passed (79)** |

---

## 12. End-to-End Data Flow (Current `CausalShield-App` Integrated Architecture)

```mermaid
flowchart LR
  Store["DemoStore (app/store/page.tsx)"] -->|"POST /api/demo/customer/checkout"| Tel["Telemetry & Deduplication (lib/telemetry.ts)"]
  Tel -->|"HTTP 500"| Inc["Incident Store (lib/incidents.ts)"]
  Ops["Live Operations (app/page.tsx)"] <-->|"SSE /api/workflow/stream"| Bus["Workflow Events (lib/workflow/events.ts)"]
  Ops -->|"POST /api/incidents/[id]/investigate"| Eng["Investigation Engine (lib/investigation/engine.ts)"]
  Eng -->|"executeTool()"| GW["Security Gateway (lib/security/gateway.ts)"]
  GW --> Red["Redaction & Audit (lib/security/)"]
  Eng -->|"x-goog-api-key"| Gem["Gemini Adapter (lib/hermes.ts)"]
  Ops -->|"POST /api/incidents/[id]/remediate"| Rem["Remediation & Policy (lib/remediation/, lib/policy.ts)"]
  Rem -->|"POST /api/incidents/[id]/verify"| Ver["Verification Oracle (lib/verification/)"]
  Ver -->|"POST /api/incidents/[id]/approve or reject"| App["Approval Store (lib/approval/store.ts)"]
  App -->|"GET/POST /api/incidents/[id]/report"| Rep["JSON & HTML Reports (lib/reports/incident-report.ts)"]
```

---

## 13. Integration Blockers

| Priority | File(s) | Problem | Why It Matters | Recommended Correction |
|---|---|---|---|---|
| **P0** | `causalshield-oncall/app/api/incidents/{approve,reject,report,investigate,remediate,verify}` vs `CausalShield-App/app/api/incidents/[incidentId]/*` | Flat vs dynamic `[incidentId]` API routes | Frontend calls return 404 if pointed directly at Member A routes. | Keep `CausalShield-App` as main root (or add thin route aliases if exposing flat endpoints). |
| **P0** | `causalshield-oncall/app/api/demo/fault/route.ts` vs `CausalShield-App/app/api/demo/fault/route.ts` | `{ scenario }` + Bearer token vs `{ fault }` + `x-causalshield-operator` | DemoStore fault toggle breaks with 400/401 across projects. | Standardize on one fault contract & operator auth helper. |
| **P0** | `causalshield-oncall/lib/contracts.ts` & `incidents.ts` vs `CausalShield-App/lib/contracts.ts` & `incidents.ts` | Incompatible incident, evidence, audit, and report field names | UI cannot render Member A payloads without translation. | Keep `CausalShield-App/lib/contracts.ts` as canonical shared contract. |
| **P1** | `causalshield-oncall` missing `/api/workflow/stream` & `/api/security/demo` | Member A lacks SSE stream and security demo endpoint | Live Operations canvas & Node 03 demo buttons fail without them. | Retain `CausalShield-App`'s `workflow/stream` and `security/demo`. |
| **P1** | `causalshield-oncall/app/api/incidents/report/route.ts` | Member A lacks `format=html` and `POST /report` | Printable HTML report button in Node 10 fails against Member A. | Retain `CausalShield-App`'s `lib/reports/incident-report.ts`. |
| **P2** | `CausalShield-App/.git` absent | `CausalShield-App` has no `.git` directory yet | Harder to track merge branches cleanly. | Initialize Git or commit baseline before selective hardening cherry-picks. |

---

## 14. Recommended Merge Plan

1. **Main Application Root:** Retain **`C:\Projects\CausalShield Ai\CausalShield-App`** as the canonical unified application (it already has the complete CausalShield AI branding, working DemoStore, 10-node SSE UI, live Gemini 429/auth diagnostics, and full Phase 1–6 backend).
2. **Do NOT Wholesale-Overwrite:** Do not overwrite `CausalShield-App/lib/*` or `CausalShield-App/app/api/*` with `causalshield-oncall/*`, and do **not** copy any of the 9 research repos in `CausalShield_Research/`.
3. **Selective High-Value Backend Porting from Member A (`causalshield-oncall`) into `CausalShield-App`:**
   - Port `lib/request-guard.ts` (`readBoundedRequestBody`) to bound `POST` body sizes on all API routes.
   - Port `verifyAuditChain()` hash-chaining from `lib/audit-engine.ts` into `lib/security/audit.ts`.
   - Port untrusted header rejection (`detectUntrustedApprovalHeaders`) and `timingSafeEqual` operator token support from `lib/operator-auth.ts` into `lib/approval/store.ts` & `app/api/demo/fault/route.ts`.
   - Port `MAX_PROVIDER_RESPONSE_BYTES` (256 KiB cap) from `lib/ai-provider.ts` into `lib/hermes.ts`.
   - Keep `GroundMesh-On-Call`, `THIRD_PARTY_NOTICES.md`, `LICENSE`, and `.env.local` untouched.
4. **Add Integration Tests:** Add tests for bounded request body rejection (`413`), audit hash-chain verification, and untrusted approval header rejection (`403`).

---

## 15. Final Integration Readiness Verdict

**Verdict:** **BLOCKED BY MAJOR COMPATIBILITY ISSUES** *(for a wholesale drop-in merge of Member A's `causalshield-oncall` backend beneath Member B's UI)* — **or READY AFTER MINOR FIXES** *(if retaining `CausalShield-App` as the unified root and selectively porting Member A's security hardening primitives listed in Section 14)*.

**Evidence:** Both codebases pass 100% of their own `typecheck` and offline Vitest suites (Member A: `13` files / `94` tests; Member B: `9` files / `79` tests) and share identical Next.js `16.2.6` / React `19.2.6` / Zod `^4.4.3` dependencies, but direct API/schema replacement is blocked by flat vs `[incidentId]` routes, `{ scenario }` vs `{ fault }` + auth header differences, missing SSE/`security/demo`/HTML report routes in Member A, and divergent `Incident` / `Audit` / `Report` schemas.
