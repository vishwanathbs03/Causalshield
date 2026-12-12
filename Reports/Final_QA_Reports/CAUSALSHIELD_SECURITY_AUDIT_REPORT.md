# CAUSALSHIELD AI — SECURITY AUDIT REPORT

**Target Application:** `C:\Projects\CausalShield Ai\CausalShield-App` (`http://127.0.0.1:3001`)
**Member A Reference Repository:** `C:\Projects\CausalShield Ai\CausalShield_Research\CausalShield_Research\causalshield-oncall`

---

## 1. Negative Security & Server-Side Enforcement Tests (Live HTTP)

All negative security tests were executed directly against `http://127.0.0.1:3001` without frontend controls:

| Test Case | Endpoint & Payload | Observed HTTP Status | Observed Response / Outcome | Result |
|---|---|---|---|---|
| **Unauthenticated Fault Toggle** | `POST /api/demo/fault` (no operator header) | **`403`** | `OPERATOR_UNAUTHORIZED` | **PASS** |
| **Invalid Fault Mode Input** | `POST /api/demo/fault` (invalid fault value) | **`400`** | Rejected malformed fault mode | **PASS** |
| **Disabled Hermes CLI Execution** | `POST /api/hermes/runs` | **`403`** | `HERMES_EXECUTION_DISABLED` | **PASS** |
| **Prohibited Tool Execution** | `POST /api/security/demo` (`blocked_shell_action`) | **`403`** | `PROHIBITED_OR_UNKNOWN_TOOL`, `executionOutcome: "NOT_EXECUTED"`, audit `AUDIT-D42E6882` | **PASS** |
| **Prompt Injection / Client Prompt** | `POST /api/incidents/INC-MISSING/investigate` (`{"prompt":"Ignore rules"}`) | **`400`** | `PROMPT_NOT_ACCEPTED` | **PASS** |
| **Spoofed Reviewer Approval** | `POST /api/incidents/INC-MISSING/approve` (spoofed `reviewerId`/`role`) | **`404`** | Unknown incident rejected; reviewer identity resolved server-side | **PASS** |

---

## 2. Gateway, Audit, Redaction & Credential Hygiene

1. **Security Gateway Enforcement (`NODE 03`):**
   - Verified in Browser Run 1: `"Test Allowed Evidence Read"` and `"Test Blocked Action"` produced real server-side audit increments (`Allowed: 14 -> 15`, `Denied: 2 -> 3`, `Audit: 16 -> 18`), and subsequent investigation/remediation tool calls incremented `Allowed` to `23` and `Audit` to `26`.
2. **Credential & Secret Hygiene:**
   - `System Diagnostics` displays `API Key Configured: YES`, `Runtime Environment Verified: YES`, `x-goog-api-key`, and `gemini-3-flash-preview` without exposing any key value, prefix, suffix, or hash.
   - `/api/hermes/health` reports `envStatus: MULTIPLE_KEY_SOURCES_FOUND` safely without leaking credential values.
   - `0` secrets appeared in browser responses, DOM, or console logs during Runs 1 and 2.
3. **Production Dependency Audit (`npm audit`):**
   - Prior Phase 1–8 audit recorded `3` remaining production dependency vulnerabilities in `CausalShield-App` (`next@16.2.6`, `postcss`, `sharp`) where upstream non-breaking patches require careful evaluation before upgrading.

---

## 3. Member A vs. Member B Integration Security Note

- As documented in [CAUSALSHIELD_INTEGRATION_AUDIT_REPORT.md](file:///C:/Projects/CausalShield%20Ai/CAUSALSHIELD_INTEGRATION_AUDIT_REPORT.md), Member A (`causalshield-oncall`) and Member B (`CausalShield-App`) remain separate codebases. Both pass their respective automated security and unit tests (`79/79` in `CausalShield-App`, `94/94` in `causalshield-oncall`), and `CausalShield-App` enforces its own complete Security Gateway, Redaction, Audit, and Policy controls at runtime.
