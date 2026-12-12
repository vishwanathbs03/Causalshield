# CausalShield AI — System Architecture

## 1. Overview

CausalShield AI is a Next.js (App Router) full-stack application that implements an autonomous, security-gated incident investigation, typed remediation, independent verification, and human-controlled approval pipeline.

---

## 2. Trust Boundaries & Execution Split

| Layer | Where It Runs | Trust Boundary |
|---|---|---|
| **Browser UI (`app/page.tsx`, `app/store/page.tsx`, `components/workflow/*`)** | Client (Untrusted) | Never holds `GEMINI_API_KEY`, never resolves roles/identities, never executes tools directly. |
| **API Routes (`app/api/**`)** | Server (Node.js runtime) | Validates strict Zod schemas, enforces loopback-only demo/dev guards, delegates to server engines. |
| **Security Gateway (`lib/security/*`)** | Server (Trusted Core) | Resolves server-side synthetic principals, enforces role allowlists, redacts secrets, writes audit log. |
| **AI Provider (`lib/hermes.ts`)** | Server -> Google Gemini REST | Holds `GEMINI_API_KEY`, enforces cooldowns & retry locks, classifies structured errors. |
| **Disposable Candidate & Persistence (`incident-data/`)** | Server Local Filesystem | Isolated from tracked fixtures (`demo/config.production.json`, `demo/config.preview.json`). |

---

## 3. System Architecture Diagram

```mermaid
flowchart LR
  User["User / Reviewer Browser"] --> Store["DemoStore (/store)"]
  User --> Ops["Live Operations (/)"]
  Store -->|"POST /api/demo/customer/checkout"| Telemetry["Telemetry & Incident Deduplication (lib/telemetry.ts)"]
  Telemetry -->|"HTTP 500"| Incidents["Incident Store (lib/incidents.ts)"]
  Ops -->|"SSE /api/workflow/stream"| Events["Workflow Event Bus (lib/workflow/events.ts)"]
  Ops -->|"POST /api/incidents/[id]/investigate"| Engine["Bounded Investigation Engine (lib/investigation/engine.ts)"]
  Engine -->|"executeTool()"| Gateway["Security Gateway (lib/security/gateway.ts)"]
  Gateway -->|"Redact Secrets"| Redaction["Redaction (lib/security/redaction.ts)"]
  Gateway -->|"Record Decision"| Audit["Audit Store (lib/security/audit.ts)"]
  Engine -->|"x-goog-api-key"| Gemini["Google Gemini Developer API"]
  Engine -->|"SUPPORTED"| Rem["Typed Remediation & Policy (lib/remediation/, lib/policy.ts)"]
  Rem -->|"SHA-256 Candidate"| Verify["Independent Verification Oracle (lib/verification/)"]
  Verify -->|"PASS + Hash Match"| Approve["Human Approval / Rejection (lib/approval/store.ts)"]
  Approve --> Report["Incident Report JSON & HTML (lib/reports/incident-report.ts)"]
```

---

## 4. Incident Lifecycle & Data Flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Next.js Server
  participant G as Security Gateway
  participant AI as Gemini API
  participant V as Verification Oracle
  participant R as Human Reviewer

  B->>S: POST /api/demo/customer/checkout (fault=configuration_mismatch)
  S-->>B: HTTP 500 + Incident ID (deduplicated by service + scenarioVersion)
  B->>S: POST /api/incidents/[id]/investigate
  S->>G: executeTool(Investigator, read_evidence)
  G-->>S: ALLOWED + Redacted Evidence (SHA-256 fingerprinted)
  S->>AI: generateContent (x-goog-api-key, bounded retries/cooldown)
  AI-->>S: Structured Diagnosis (or classified error)
  S-->>B: SSE Workflow Events + Node 04/05/06 State
  B->>S: POST /api/incidents/[id]/remediate
  S-->>B: Typed Proposal + Disposable Candidate (incident-data/)
  B->>S: POST /api/incidents/[id]/verify
  S->>V: Test original (500) vs candidate (200)
  V-->>B: PASS + Candidate SHA-256 Digest
  R->>S: POST /api/incidents/[id]/approve (or /reject)
  S-->>B: Hash-bound ApprovalRecord (manual release required)
```

---

## 5. Subsystems

- **Incident Detection (`lib/telemetry.ts`, `lib/incidents.ts`):** Captures pre-fault normal HTTP 200 baselines and deduplicates customer HTTP 5xx failures by `service + scenarioVersion`.
- **Security Gateway (`lib/security/gateway.ts`):** Mandatory `executeTool()` entry point enforcing role allowlists (`Investigator`, `Remediator`, `Verifier`, `Reviewer`), strict Zod argument validation, secret redaction (`lib/security/redaction.ts`), and audit logging (`lib/security/audit.ts`).
- **Evidence Collection & Graph (`lib/investigation/evidence.ts`, `components/workflow/EvidenceGraph.tsx`):** Collects `EVD-CUSTOMER-EVENT`, `EVD-PREFAULT`, `EVD-CONFIG-STATE`, `EVD-CHECKOUT-CODE`, and `EVD-RUNBOOK-CHECKOUT` via `executeTool()`, distinguishing `PARTIAL` evidence from `VALIDATED` graphs.
- **Gemini Integration (`lib/hermes.ts`):** Native Gemini Developer API REST adapter with `canRetryInvestigation()`, `classifyGeminiHttpError()`, `inspectGeminiEnvironment()`, and `verifyGeminiProviderRecovery()`.
- **Remediation & Verification (`lib/remediation/`, `lib/policy.ts`, `lib/verification/`):** Restricts proposals to `RENAME_CONFIGURATION_KEY` on `demo-store/preview-config` inside `incident-data/remediation-candidates/`, verified independently against the unmodified baseline.
- **Human Approval & Reporting (`lib/approval/store.ts`, `lib/reports/incident-report.ts`):** Enforces hash-bound approval/rejection, stale-candidate rejection, replay protection, and sanitized JSON/HTML report export.
- **Workflow Event System (`lib/workflow/contracts.ts`, `lib/workflow/events.ts`):** Monotonic `seq`-ordered SSE stream (`/api/workflow/stream`) preventing older `RUNNING` events from overwriting terminal node states.
