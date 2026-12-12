# CausalShield AI — Security Controls Summary

This document summarizes the runtime security controls implemented in `CausalShield-App` and verified in [CAUSALSHIELD_SECURITY_AUDIT_REPORT.md](../../Reports/Final_QA_Reports/CAUSALSHIELD_SECURITY_AUDIT_REPORT.md) and [CAUSALSHIELD_INTEGRATION_TEST_REPORT.md](../Integration/CAUSALSHIELD_INTEGRATION_TEST_REPORT.md).

## 1. Edge Request & Header Guards (`CausalShield-App/lib/security/request-guard.ts`)

- **Bounded Request Bodies (`readBoundedRequestBody`, `readBoundedJsonBody`):** Enforces strict byte caps (e.g., `4 KiB` on `/api/demo/fault`, `8 KiB` on `/api/incidents/[incidentId]/approve` and `reject`) for both `Content-Length` and streaming bodies, returning HTTP `413` (`*_PAYLOAD_TOO_LARGE`) on oversized input.
- **Untrusted Browser Header Rejection (`rejectUntrustedBrowserHeaders`):** Rejects client-supplied privilege or identity claims (`x-reviewer-id`, `x-agent-role`, `x-auto-approve`, `x-bypass-security-gateway`, etc.) with HTTP `403` (`UNTRUSTED_BROWSER_AUTH_CLAIM`) and records a `DENIED` audit entry.

## 2. Operator Authentication (`CausalShield-App/lib/security/operator-auth.ts`)

- **Loopback Origin Enforcement (`isLoopbackOrigin`):** Validates request URL, `Host`, `Origin`, `X-Forwarded-For`, and `X-Real-IP` so local developer fault toggles are restricted to loopback origins (`127.0.0.1`, `localhost`, `::1`).
- **Constant-Time Token Verification:** When `CAUSALSHIELD_OPERATOR_TOKEN` or `CAUSALSHIELD_FAULT_TOKEN` is configured, requires constant-time `timingSafeEqual` matching on `Authorization: Bearer <token>` or `x-operator-token` (rejecting the local `developer` header with `403 OPERATOR_UNAUTHORIZED`).

## 3. Default-Deny Security Gateway (`CausalShield-App/lib/security/gateway.ts`, `redaction.ts`)

- **Role-Based Tool Allowlists:** Separates `Investigator`, `Remediator`, `Verifier`, and `Reviewer` capabilities. No AI agent can execute shell commands, access arbitrary filesystem paths, or auto-deploy.
- **Strict Schema Validation:** All tool arguments and AI outputs are validated with Zod (`CausalShield-App/lib/contracts.ts`). Client-supplied prompts to `/api/incidents/[incidentId]/investigate` are rejected (`400 PROMPT_NOT_ACCEPTED`).
- **Secret Redaction:** Redacts sensitive tokens and credentials before evidence is exposed to AI prompts or exported reports.

## 4. Tamper-Evident SHA-256 Audit Chain (`CausalShield-App/lib/security/audit.ts`)

- Every `recordAuditEvent()` links `seq`, `prevHash`, and `entryHash` using SHA-256 (`GENESIS_HASH` for sequence 1).
- `verifyAuditChain()` validates chain integrity and is exposed via `GET /api/security/events`.

## 5. Bounded AI Provider Adapter (`CausalShield-App/lib/hermes.ts`)

- Authenticates to Google Gemini Developer API via `x-goog-api-key` header (never logged or exposed to the browser).
- Enforces `MAX_PROVIDER_RESPONSE_BYTES = 262_144` (256 KiB) via `readBoundedProviderText()` before JSON parsing.
- Classifies `429` / `401` / `403` / `404` failures (`RATE_LIMITED`, `QUOTA_EXHAUSTED`, `BILLING_RESTRICTED`, `AUTHENTICATION_FAILED`, `MODEL_NOT_AVAILABLE`) with concurrency locks and cooldowns.

## 6. Disposable Candidate Remediation & Hash-Bound Approval (`lib/remediation/`, `lib/verification/`, `lib/approval/store.ts`)

- Protected baselines (`demo/config.production.json`, `demo/config.preview.json`) are never mutated; remediation operates on disposable candidates.
- Independent verification runs 9 deterministic checks comparing baseline (`HTTP 500`) vs. candidate (`HTTP 200`) and hashes the candidate with SHA-256.
- Human approval/rejection binds to the exact candidate SHA-256 digest with stale-candidate and replay protection.
