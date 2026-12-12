# CausalShield AI

**Recover. Reconstruct. Validate. Explain.**

CausalShield AI is a security-gated, human-controlled AI incident operations platform built on the **GroundMesh-On-Call** foundation (Apache-2.0). It detects synthetic checkout failures, collects SHA-256 fingerprinted evidence through a default-deny Security Gateway, runs bounded Google Gemini AI investigations, generates strictly typed remediation proposals on disposable preview candidates, verifies recovery independently, and enforces hash-bound human approval before any release.

---

## 1. Project Overview

Modern incident response requires correlating live telemetry, prior healthy baselines, configuration files, source code, and runbooks under time pressure. CausalShield AI demonstrates an end-to-end, verifiable incident workflow where AI accelerates diagnosis and remediation without ever gaining unrestricted shell access, arbitrary filesystem writes, or autonomous production deployment privileges.

## 2. Problem Statement

When a configuration or deployment bug breaks a critical checkout flow, engineers must manually reconcile scattered logs, configs, and runbooks. Generic AI coding agents can hallucinate root causes, leak sensitive credentials into prompts or reports, or execute unsafe shell/filesystem mutations without proving that a proposed fix actually resolves the incident.

## 3. Proposed Solution

CausalShield AI embeds **evidence integrity, least-privilege tool gating, independent verification, and human sign-off** directly into the runtime workflow:
- **Default-Deny Security Gateway:** AI agents cannot run shell commands, access arbitrary files, or auto-deploy. All evidence reads pass through `executeTool()` with role-based allowlists, Zod schema validation, secret redaction, and a tamper-evident SHA-256 hash-chained audit log.
- **Bounded AI Diagnosis:** Gemini Developer API calls (`x-goog-api-key`) are bounded to `256 KiB` responses, protected by concurrency/cooldown locks, and validated against real collected evidence IDs.
- **Disposable Candidate Remediation & Independent Verification:** Original baselines (`demo/config.production.json`, `demo/config.preview.json`) are never mutated. Remediation targets disposable candidates verified across 9 deterministic checks before human sign-off.
- **Hash-Bound Human Approval:** Reviewers approve or reject verified candidates bound to exact SHA-256 digests with stale-candidate and replay protection.

## 4. Existing Solutions Comparison

Prior to implementation, 9 open-source incident-response, AI-security, and reliability repositories were audited (`NightWarden`, `RunbookHermes`, `nightmend`, `oktsec`, `vigil`, `SREGym`, `casa`, `sentry-loop`, and `GroundMesh-On-Call`). Across those 9 repositories, no single system connected application-level RCA, inline deterministic AI-agent security with SHA-256 audit chaining, causal evidence graphs, and isolated candidate verification with hash-bound human approval. See [Reports/Research_Reports/01_MASTER_RESEARCH_SUMMARY_V2.md](./Reports/Research_Reports/01_MASTER_RESEARCH_SUMMARY_V2.md) and [Reports/Research_Reports/11_FEATURE_COMPARISON_MATRIX_V2.csv](./Reports/Research_Reports/11_FEATURE_COMPARISON_MATRIX_V2.csv) for the full comparison.

## 5. System Architecture

```mermaid
flowchart TB
  subgraph Client["Frontend (Next.js App Router + Plumbline Dark-First UI)"]
    Store["DemoStore (/store)"]
    Ops["Live Operations 10-Node Canvas (/)"]
    Diag["System Diagnostics & Reports"]
  end

  subgraph Guard["Server Edge Guards"]
    ReqGuard["Request Guard (lib/security/request-guard.ts)\nBounded JSON Bodies + Untrusted Header Rejection"]
    OpAuth["Operator Auth (lib/security/operator-auth.ts)\nLoopback Check + timingSafeEqual Token"]
  end

  subgraph Core["Backend & AI Core"]
    Tel["Telemetry & Incident Store (lib/telemetry.ts, lib/incidents.ts)"]
    GW["Security Gateway (lib/security/gateway.ts) + Redaction"]
    Audit["SHA-256 Hash-Chained Audit (lib/security/audit.ts)"]
    Eng["Investigation Engine (lib/investigation/engine.ts)"]
    Gem["Gemini Adapter (lib/hermes.ts)\nx-goog-api-key + 256 KiB Cap + Error Classifier"]
    Rem["Remediation & Policy (lib/remediation/, lib/policy.ts)"]
    Ver["Verification Oracle (lib/verification/) — 9 Checks"]
    App["Approval Store (lib/approval/store.ts)"]
    Rep["JSON & HTML Reports (lib/reports/incident-report.ts)"]
  end

  Store -->|"POST /api/demo/customer/checkout"| Tel
  Store -->|"POST /api/demo/fault"| OpAuth --> ReqGuard --> Tel
  Ops <-->|"SSE /api/workflow/stream"| Tel
  Ops -->|"POST /api/incidents/[id]/investigate"| Eng
  Eng -->|"executeTool()"| GW --> Audit
  Eng -->|"256 KiB Bounded"| Gem
  Ops -->|"POST /api/incidents/[id]/remediate"| Rem
  Rem -->|"POST /api/incidents/[id]/verify"| Ver
  Ver -->|"POST /api/incidents/[id]/approve|reject"| ReqGuard --> App
  App -->|"GET/POST /api/incidents/[id]/report"| Rep
```

See [Documentation/Architecture/CAUSALSHIELD_FINAL_ARCHITECTURE.md](./Documentation/Architecture/CAUSALSHIELD_FINAL_ARCHITECTURE.md) for full details.

## 6. Main Components

- **DemoStore (`app/store/page.tsx`, `app/api/demo/`):** Synthetic storefront supporting normal (`HTTP 200`) and configuration-mismatch (`HTTP 500`) checkout flows with server-side incident deduplication.
- **Live Operations Workspace (`app/page.tsx`, `components/workflow/`):** Real-time SSE-driven 10-node workflow canvas, collapsible System Diagnostics, Evidence Graph, Remediation, Verification, Approval, and Report panels.
- **Security Gateway & Edge Guards (`lib/security/`):** Role-based tool allowlists, secret redaction, bounded request bodies (`413`), untrusted browser header rejection (`403`), loopback + `timingSafeEqual` operator auth, and SHA-256 hash-chained audit logging.
- **AI Investigation Engine (`lib/investigation/`, `lib/hermes.ts`):** Collects fingerprinted evidence, invokes Gemini Developer API with `x-goog-api-key`, classifies `429`/`401`/`403`/`404` errors, enforces cooldowns, and validates cited evidence IDs.
- **Remediation, Verification & Approval (`lib/remediation/`, `lib/verification/`, `lib/approval/`):** Generates policy-approved `RENAME_CONFIGURATION_KEY` proposals on disposable candidates, runs 9 independent verification checks, and enforces hash-bound human approval/rejection.
- **Incident Reporting (`lib/reports/incident-report.ts`):** Exports sanitized JSON and printable HTML incident reports.

## 7. Complete Workflow

1. **Incident Detection (`NODE 01`):** Captures synthetic `HTTP 500` checkout failures and deduplicates by `service + scenarioVersion`.
2. **Evidence Collection (`NODE 02` & `NODE 03`):** Gathers failure telemetry, pre-fault baseline, config keys, source code, and runbook strictly via the Security Gateway.
3. **AI Diagnosis (`NODE 04` & `NODE 05`):** Runs bounded Gemini investigation with strict Zod schema validation, rejecting invented evidence IDs or unsafe commands.
4. **Evidence Graph (`NODE 06`):** Renders `PARTIAL EVIDENCE — INVESTIGATION NOT COMPLETED` or `VALIDATED EVIDENCE GRAPH`.
5. **Remediation Proposal (`NODE 07`):** Generates a typed `RENAME_CONFIGURATION_KEY` proposal targeting a disposable candidate.
6. **Isolated Testing & Independent Verification (`NODE 08`):** Tests the original broken baseline (`HTTP 500`) vs. the disposable candidate (`HTTP 200`) across 9 checks and computes the candidate SHA-256 digest.
7. **Hash-Bound Human Approval (`NODE 09`):** Requires explicit human reviewer approval or rejection bound to the verified candidate SHA-256 hash.
8. **Controlled Execution & Reporting (`NODE 10`):** Never auto-merges or auto-deploys; generates sanitized JSON and printable HTML incident reports.

## 8. Technology Stack

- **Framework:** Next.js `16.5.1` (App Router, Turbopack), React `19.2.6`, TypeScript `5.9.3`
- **Validation & ORM:** Zod `^4.4.3`, Drizzle ORM `0.45.2` (retained schema/migration layer)
- **UI & Styling:** Tailwind CSS `4.2.1`, `lucide-react`, `motion`, custom dark-first CSS workflow canvas
- **AI Provider:** Google Gemini Developer API (`generativelanguage.googleapis.com/v1beta`, `gemini-3-flash-preview`)
- **Testing & Quality:** Vitest `^4.1.10`, ESLint `9.39.4`, TypeScript `tsc --noEmit`

## 9. Folder Structure

```text
Causalshield/
├── CausalShield-App/           # Complete Next.js full-stack application, tests, and fixtures
│   ├── app/                    # App Router pages & REST/SSE API routes
│   ├── components/             # 10-node workflow canvas, DemoStore, Overview, and UI components
│   ├── db/ & drizzle/          # Drizzle schema and SQL migrations
│   ├── demo/                   # Protected fixtures, runbooks, and sample logs
│   ├── lib/                    # Security gateway, audit chain, Gemini adapter, investigation, remediation, verification, approval
│   ├── public/                 # Static assets and SVG/PNG icons
│   ├── scripts/                # Utility scripts (reset-demo, Gemini auth test)
│   └── tests/                  # Vitest automated unit & integration test suites
├── Documentation/
│   ├── Architecture/           # Final unified architecture specification
│   ├── Implementation/         # Implementation audit and remaining issues
│   ├── Integration/            # API compatibility, integration audit, implementation, and test reports
│   └── Security/               # Security controls summary
├── Reports/
│   ├── Final_QA_Reports/       # Final manual QA, AI/Gemini, security audit, judge, and release readiness reports
│   └── Research_Reports/       # V2 validated comparative research reports (01–18, ADRs, acceptance tests)
├── Research/
│   ├── CausalShield_Research/  # Research attribution & baseline commit references
│   └── Research_Summary/       # Consolidated research findings
├── .gitignore
├── LICENSE                     # Apache License 2.0
└── README.md
```

## 10. Installation Instructions

### Prerequisites
- **Node.js** `>= 22.13.0`
- **npm**

### Install Dependencies
```powershell
cd CausalShield-App
npm ci --ignore-scripts
```

## 11. Environment Variable Setup

Copy `CausalShield-App/.env.example` to `CausalShield-App/.env.local` (never commit `.env.local`):

```env
APP_ENV=local
PAYMENTS_API_URL=https://payments-preview.example.test
GROUND_MESH_INCIDENT_ID=INC-1042

GEMINI_API_KEY=YOUR_GEMINI_API_KEY
CAUSALSHIELD_AI_MODEL=gemini-3-flash-preview
```

Optional for shared/staging demonstrations:
- `CAUSALSHIELD_OPERATOR_TOKEN` (or `CAUSALSHIELD_FAULT_TOKEN`): enables `Authorization: Bearer <token>` / `x-operator-token` enforcement on `/api/demo/fault`.

## 12. Backend Execution Instructions

Next.js App Router serves both the backend API routes (`/api/*`, SSE `/api/workflow/stream`) and the frontend from a single server:

```powershell
cd CausalShield-App
npm run dev -- --hostname 127.0.0.1 --port 3001
```

For production build and start:
```powershell
cd CausalShield-App
npm run build
npm run start -- --hostname 127.0.0.1 --port 3001
```

## 13. Frontend Execution Instructions

Once the server is running:
- **Live Operations 10-Node Workspace:** `http://127.0.0.1:3001/`
- **DemoStore (Fault Injection & Checkout):** `http://127.0.0.1:3001/store`
- **Overview:** `http://127.0.0.1:3001/overview`

## 14. Testing Instructions

Run automated typecheck, unit/integration tests, and production build inside `CausalShield-App/`:

```powershell
cd CausalShield-App
npm run typecheck
npm test
npm run build
```

## 15. Security Features

- **Bounded Request Bodies:** `413` on oversized payloads (`4 KiB`–`16 KiB` caps).
- **Untrusted Header Rejection:** `403 UNTRUSTED_BROWSER_AUTH_CLAIM` + `DENIED` audit entry on spoofed `x-reviewer-id`, `x-agent-role`, `x-auto-approve`, or `x-bypass-security-gateway`.
- **Loopback & Constant-Time Operator Auth:** `isLoopbackOrigin()` + `timingSafeEqual` token matching.
- **Default-Deny Tool Gateway & Secret Redaction:** Role-scoped tool allowlists and automatic credential redaction.
- **Tamper-Evident Audit Chain:** SHA-256 `seq` / `prevHash` / `entryHash` chain verified via `verifyAuditChain()`.
- **256 KiB AI Response Cap:** Prevents oversized model responses before JSON parsing.

## 16. Demonstrated Results

- **Automated Verification (`CausalShield-App`):** `npm run typecheck` passed, `npm test` passed (`10` test files, `86/86` tests, `0` skipped), and `npm run build` succeeded (`26` routes). See [Documentation/Integration/CAUSALSHIELD_INTEGRATION_TEST_REPORT.md](./Documentation/Integration/CAUSALSHIELD_INTEGRATION_TEST_REPORT.md).
- **Live E2E QA:** Verified both approval (`INC-52F820`, `9/9` verification checks, `APPROVED`) and rejection + retry recovery (`INC-C7AF5F`, `9/9` checks, `REJECTED`) workflows with `0` secret leaks and intact protected fixtures. See [Reports/Final_QA_Reports/CAUSALSHIELD_FINAL_RELEASE_READINESS.md](./Reports/Final_QA_Reports/CAUSALSHIELD_FINAL_RELEASE_READINESS.md).

## 17. Known Limitations

- **Implemented vs. Partial/Local:**
  - **Implemented:** Full 10-node workflow, DemoStore, Security Gateway, SHA-256 audit chain, bounded Gemini integration, disposable candidate remediation, 9-check verification oracle, hash-bound human approval/rejection, JSON/HTML reporting.
  - **Local/Synthetic Scope:** Uses loopback synthetic reviewer identities and local in-memory + `incident-data/*.json` persistence rather than enterprise SSO/OIDC or live production Kubernetes/PostgreSQL infrastructure.
  - **External Quota Dependency:** Live AI diagnosis requires a valid `GEMINI_API_KEY` with available quota.
  - **UI Viewport Note:** At viewports `<=1366px`, the pannable 10-node canvas clips outer right nodes at default `92%` zoom until panned or fitted.
  - **Dependency Audit:** `3` upstream npm vulnerabilities (`next`, `postcss`, `sharp`) documented in [Documentation/Implementation/CAUSALSHIELD_REMAINING_ISSUES.md](./Documentation/Implementation/CAUSALSHIELD_REMAINING_ISSUES.md).

## 18. Future Improvements

- Enterprise OIDC/SSO reviewer authentication and RBAC.
- Persistent PostgreSQL storage via the existing Drizzle ORM schema.
- Multi-service canary verification and automated draft PR creation.
- Dependency security patch upgrades (`next`, `sharp`, `postcss`).

## 19. Research References

- [Reports/Research_Reports/01_MASTER_RESEARCH_SUMMARY_V2.md](./Reports/Research_Reports/01_MASTER_RESEARCH_SUMMARY_V2.md)
- [Reports/Research_Reports/17_SOURCE_REFERENCES_V2.md](./Reports/Research_Reports/17_SOURCE_REFERENCES_V2.md)
- [CausalShield-App/THIRD_PARTY_NOTICES.md](./CausalShield-App/THIRD_PARTY_NOTICES.md)

## 20. Contributors

- **CausalShield AI Team** (built on the **GroundMesh-On-Call** Apache-2.0 foundation).
