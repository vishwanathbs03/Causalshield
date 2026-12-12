# THIRD-PARTY NOTICES & ATTRIBUTION

## 1. Original Foundation Attribution

**CausalShield AI** is built on the **GroundMesh-On-Call** foundation repository:
- **Project:** GroundMesh-On-Call (`C:\Projects\CausalShield Ai\CausalShield_Research\GroundMesh-On-Call`)
- **Licence:** Apache License, Version 2.0 (see [LICENSE](./LICENSE))
- **Baseline Commit:** `0ab2a43758ba2e86407f358f9d8a7ec7017c2cc7` (branch `main`)
- **Preservation:** All original GroundMesh-On-Call licence terms, attribution, and unmodified research files are preserved. CausalShield AI was developed in a separate working copy (`CausalShield-App`).

---

## 2. CausalShield AI-Specific Components

The following subsystems were designed and implemented specifically for **CausalShield AI** on top of the GroundMesh-On-Call foundation:
- Synthetic **DemoStore** (`/store`) and customer checkout telemetry/deduplication (`lib/telemetry.ts`, `app/api/demo/customer/checkout/route.ts`, `app/api/demo/fault/route.ts`).
- **Security Gateway**, allowlisted tool execution, sensitive-data redaction, and audit feed (`lib/security/gateway.ts`, `lib/security/redaction.ts`, `lib/security/audit.ts`, `app/api/security/`).
- **Bounded AI Investigation**, evidence collector, pre-fault observations, Gemini Developer API adapter, error classification, retry locks, and provider diagnostics (`lib/hermes.ts`, `lib/investigation/evidence.ts`, `lib/investigation/engine.ts`).
- **Typed Remediation & Independent Verification** (`lib/remediation/`, `lib/policy.ts`, `lib/verification/`).
- **Human Approval, Replay/Stale Protection & Incident Report Export** (`lib/approval/store.ts`, `lib/reports/incident-report.ts`, `app/api/incidents/[incidentId]/approve`, `reject`, `report`).
- **Live Operations 10-Node Workflow Dashboard & SSE Stream** (`app/page.tsx`, `components/workflow/`, `lib/workflow/`).

---

## 3. Third-Party Open Source Libraries

Runtime and development dependencies declared in `package.json`:

| Package | Version | Licence | Role |
|---|---|---|---|
| `next` | `16.2.6` | MIT | React full-stack framework & API routes |
| `react` / `react-dom` | `19.2.6` | MIT | UI rendering |
| `lucide-react` | `^1.24.0` | ISC | Workflow & UI icons |
| `motion` | `^12.42.2` | MIT | UI transitions |
| `zod` | `^4.4.3` | MIT | Strict schema validation for tools, proposals, diagnoses, and APIs |
| `drizzle-orm` | `0.45.2` | Apache-2.0 | Schema/ORM dependency retained from starter |
| `typescript` | `5.9.3` | Apache-2.0 | Static type checking |
| `vitest` | `^4.1.10` | MIT | Automated unit & integration test runner |
| `eslint` / `eslint-config-next` | `9.39.4` / `16.2.6` | MIT | Linting |
| `tailwindcss` / `@tailwindcss/postcss` | `4.2.1` | MIT | CSS tooling |

*All third-party packages remain subject to their respective upstream licences.*
