# FINAL TEAM RESPONSIBILITIES — CAUSALSHIELD AI

## Member B — Frontend, Product Integration, QA, Documentation & Presentation
- **Live Operations Dashboard (`app/page.tsx`, `app/globals.css`, `components/workflow/`):**
  - 10-node connected workflow canvas with pan, zoom, fit-to-screen, and reset view.
  - Header refinement, collapsible **System Diagnostics** panel, and simplified Incident Control toolbar.
  - Node Details panels for Evidence Graph (`PARTIAL` vs `VALIDATED`), Remediation, Independent Verification, Human Approval, and Incident Report (JSON & printable HTML).
  - Live Execution Log connected to Server-Sent Events (`/api/workflow/stream`).
- **DemoStore (`app/store/page.tsx`, `app/store/store.css`):**
  - Synthetic shopping experience, quantity selector, Mock Payment flow, and developer-only fault selector.
- **QA & Testing:**
  - Workflow dashboard tests (`tests/workflow-dashboard.test.ts`), DemoStore tests (`tests/demostore.test.ts`).
  - Human-style browser QA across Desktop, Laptop, Tablet, and Mobile viewports.
- **Documentation & Presentation:**
  - `README.md`, `THIRD_PARTY_NOTICES.md`, `docs/architecture.md`, `docs/HACKATHON_DEMO_SCRIPT.md`, `docs/FINAL_SUBMISSION_CHECKLIST.md`, and `PHASE_7_FINAL_RELEASE_READINESS_REPORT.md`.

## Member A — Backend Stability, Security, AI Integration & Verification
- **Phase 1 Security Hardening:** Disabled unsafe Hermes CLI execution, disabled automatic GitHub commits/pushes/PRs, removed `git restore` / `git checkout` reset logic.
- **Security Gateway (`lib/security/`):** `executeTool()` enforcement, role permission matrix (`Investigator`, `Remediator`, `Verifier`, `Reviewer`), server-side synthetic identity resolution, secret redaction, and immutable audit timeline.
- **AI Provider & Investigation (`lib/hermes.ts`, `lib/investigation/`):** Gemini Developer API REST adapter (`x-goog-api-key`), structured error classification (`RATE_LIMITED`, `QUOTA_EXHAUSTED`, `BILLING_RESTRICTED`, `AUTHENTICATION_FAILED`, `MODEL_NOT_AVAILABLE`), concurrency lock, cooldowns, `canRetryInvestigation()`, and `cachedEvidence` reuse.
- **Remediation & Verification (`lib/remediation/`, `lib/policy.ts`, `lib/verification/`):** Strict typed remediation proposal policy, disposable preview candidate isolation, SHA-256 baseline/candidate digests, and independent verification oracle.
- **Approval & Reporting (`lib/approval/store.ts`, `lib/reports/incident-report.ts`):** Hash-bound approval/rejection, stale-candidate and replay protection, and sanitized JSON/HTML report generation.

## Shared Responsibilities
- End-to-end integration testing across Phases 1–6.
- Live Gemini API verification and failure-mode validation.
- Final release readiness review and hackathon presentation rehearsal.
