# CausalShield AI

**Autonomous Intelligence, Verified Recovery, Human Control.**

CausalShield AI is a security-gated AI incident operations platform built on the **GroundMesh-On-Call** foundation. It detects synthetic checkout failures, collects SHA-256 fingerprinted evidence through a server-side Security Gateway, runs bounded Gemini AI investigations, generates strictly typed remediation proposals on disposable preview candidates, verifies recovery independently, and requires hash-bound human approval before any release.

---

## 1. Problem Statement
When a configuration or deployment bug breaks a critical checkout flow, engineers must reconcile live telemetry, prior healthy baselines, configuration state, source code, and runbooks. Generic AI coding agents can hallucinate root causes, leak secrets, or execute unsafe shell/filesystem writes without proving that a proposed fix actually works.

## 2. Proposed Solution
CausalShield AI makes **evidence integrity, least-privilege tool gating, independent verification, and human sign-off** mandatory parts of the runtime workflow:
- No AI agent can execute shell commands, access arbitrary files, or auto-merge/deploy.
- All evidence reads pass through a server-side Security Gateway with secret redaction and audit logging.
- Remediation is restricted to typed operations on disposable preview candidates—original baselines remain untouched.
- Human reviewers approve or reject verified candidates bound to exact SHA-256 digests.

## 3. Main Features
- **DemoStore (`/store`):** Synthetic storefront with normal (`HTTP 200`) and configuration-mismatch (`HTTP 500`) checkout flows and server-side incident deduplication.
- **Security Gateway:** Role-based allowlists (`Investigator`, `Remediator`, `Verifier`, `Reviewer`), strict Zod argument validation, secret redaction, and immutable audit timeline.
- **Bounded Gemini Investigation:** Native Gemini Developer API REST integration (`x-goog-api-key`), structured error classification (`RATE_LIMITED`, `QUOTA_EXHAUSTED`, `BILLING_RESTRICTED`, `AUTHENTICATION_FAILED`, `MODEL_NOT_AVAILABLE`), concurrency locks, cooldowns, and `cachedEvidence` reuse.
- **10-Node Live Operations Workspace (`/`):** Real-time SSE-driven workflow graph, collapsible **System Diagnostics**, `PARTIAL` vs `VALIDATED` Evidence Graph, Remediation, Verification, Human Approval/Rejection, and JSON/HTML Incident Reports.

## 4. Ten-Node Workflow

| Node | Name | Purpose |
|---|---|---|
| **01** | Incident Detection | Captures synthetic HTTP 500 checkout failure and deduplicates by `service + scenarioVersion`. |
| **02** | Evidence Collection | Gathers customer failure, pre-fault baseline, config keys, code, and runbook via the gateway. |
| **03** | Security Gateway | Enforces role allowlists, blocks unauthorized tools, redacts secrets, records audit events. |
| **04** | AI Investigation | Runs bounded Gemini diagnosis with strict schema validation and retry/cooldown locks. |
| **05** | Hypothesis Validation | Rejects invented or unavailable evidence IDs and unsafe suggested commands. |
| **06** | Evidence Graph | Displays `PARTIAL EVIDENCE — INVESTIGATION NOT COMPLETED` or `VALIDATED EVIDENCE GRAPH`. |
| **07** | Remediation | Generates policy-approved `RENAME_CONFIGURATION_KEY` proposal and disposable candidate. |
| **08** | Independent Verification | Tests original baseline (`HTTP 500`) vs. disposable candidate (`HTTP 200`) and hashes candidate. |
| **09** | Human Approval | Hash-bound reviewer approval or rejection with stale-candidate and replay protection. |
| **10** | Incident Report | Generates sanitized report with JSON download and printable HTML export. |

## 5. Technology Stack
- **Framework:** Next.js `16.2.6` (App Router, Turbopack), React `19.2.6`, TypeScript `5.9.3`
- **Validation:** Zod `^4.4.3`
- **Icons & UI:** `lucide-react`, custom dark-navy CSS workflow canvas
- **AI Provider:** Google Gemini Developer API (`generativelanguage.googleapis.com/v1beta`)
- **Testing:** Vitest `^4.1.10`

## 6. Environment Setup & Windows Installation

### Prerequisites
- **Node.js** `>= 22.13.0`
- **npm**

### Configuration
1. Copy `.env.example` to `.env.local` (`.env.local` is gitignored) or set `GEMINI_API_KEY` in your Windows User environment:
   ```env
   APP_ENV=local
   PAYMENTS_API_URL=https://payments-preview.example.test
   GROUND_MESH_INCIDENT_ID=INC-1042
   GEMINI_API_KEY=REPLACE_WITH_YOUR_GEMINI_API_KEY
   CAUSALSHIELD_AI_MODEL=gemini-3-flash-preview
   ```
   *Use a Gemini Developer API key (`AIza...`) from Google AI Studio with `Generative Language API` enabled.*

### Install & Run on Windows (PowerShell)
```powershell
cd "C:\Projects\CausalShield Ai\CausalShield-App"
npm ci --ignore-scripts
npm run dev -- --hostname 127.0.0.1 --port 3001
```
Open `http://127.0.0.1:3001` in your browser.

## 7. Walkthrough Usage
1. **DemoStore (`/store`):** Click **Mock Payment** in Normal mode (`HTTP 200`) to capture a pre-fault baseline, then switch Developer Fault Selector to **Configuration Mismatch (HTTP 500)** and click **Mock Payment** (`HTTP 500`, creates incident).
2. **AI Investigation (`/`):** Click **Start Investigation** in the toolbar.
3. **Remediation (`NODE 07`):** Click **Generate Remediation Proposal**.
4. **Verification (`NODE 08`):** Click **Run Independent Verification**.
5. **Approval / Rejection (`NODE 09`):** Check confirmation, enter a comment, and click **Approve Verified Proposal** or **Reject Proposal**.
6. **Incident Report (`NODE 10`):** Click **Generate Report**, then **Download JSON** or **Print / View HTML Report**.

## 8. Running Tests & Quality Checks
```powershell
npm run typecheck
npm test
npm run build
```

## 9. Security & Known Limitations
- **Synthetic Local Reviewer Identity:** Uses loopback-only server-resolved synthetic principals (`127.0.0.1` / `localhost`); not enterprise SSO/JWT authentication.
- **Local Persistence & Single-Process Locks:** Incident, audit, candidate, approval, and report records are stored in memory and local `incident-data/*.json` files.
- **Manual Production Release:** CausalShield AI never auto-merges or auto-deploys to production.
- **External AI Quota/Auth:** Gemini availability depends on a valid Gemini Developer API key and active project quota in Google AI Studio.

## 10. GroundMesh Attribution & Future Improvements
Built on the **GroundMesh-On-Call** foundation (Apache License 2.0, see [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)).  
Future improvements: real SSO/OIDC authentication, persistent database storage (PostgreSQL/Drizzle), multi-service canary verification, and signed audit trails.
