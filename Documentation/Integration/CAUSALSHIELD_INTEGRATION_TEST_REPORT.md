# CAUSALSHIELD AI — INTEGRATION TEST REPORT

**Canonical Application:** `C:\Projects\CausalShield Ai\CausalShield-App`
**Member A Reference:** `C:\Projects\CausalShield Ai\CausalShield_Research\CausalShield_Research\causalshield-oncall`

---

## 1. Automated Test & Build Results (Offline, Zero Gemini Quota Spent)

| Suite / Command | Result | Details |
|---|---|---|
| `npm run typecheck` (`CausalShield-App`) | **PASS** (exit `0`) | Zero TypeScript errors across all source & test files |
| `npm test` (`CausalShield-App`) | **PASS** (exit `0`) | **10 test files passed (10), 86 tests passed (86), 0 skipped** (`approval`: 6, `investigation`: 22, `verification`: 6, `security-gateway`: 13, `incident-report`: 2, `workflow-dashboard`: 10, `member-a-integration`: 7, `demostore`: 8, `demo`: 5, `safety`: 7) |
| `npm run build` (`CausalShield-App`) | **PASS** (exit `0`) | Production Turbopack build succeeded (`26` routes including `/`, `/store`, `/manifest.webmanifest`, and all API routes) |
| `causalshield-oncall` baseline | **PASS** (exit `0`) | `npm run typecheck` + `GEMINI_API_KEY="" npm test` (`13` files, `94/94` tests passed); `git status --short` clean after integration |

---

## 2. Ported Member A Integration Tests (`tests/member-a-integration.test.ts` — 7/7 Passed)

1. **Bounded Request Body Cap:** Streaming payload exceeding `128` bytes rejected with HTTP `413` (`TEST_PAYLOAD_TOO_LARGE`).
2. **Untrusted Browser Header Rejection:** `x-reviewer-id` + `x-auto-approve` detected and rejected on `/api/incidents/[incidentId]/approve` with HTTP `403` (`UNTRUSTED_BROWSER_AUTH_CLAIM`).
3. **Fault Payload & Auth Unification:** `/api/demo/fault` accepts both `{ fault: "configuration_mismatch" }` (`x-causalshield-operator: developer`) and `{ scenario: "normal" }` (`Authorization: Bearer ...` when `CAUSALSHIELD_OPERATOR_TOKEN` is set), while rejecting `developer` when a token is configured (`403`).
4. **Loopback Origin Enforcement:** Non-loopback `Host` (`evil.example.com`) and `X-Forwarded-For` (`203.0.113.10`) rejected with `OPERATOR_ORIGIN_FORBIDDEN`.
5. **SHA-256 Audit Hash Chain & Tamper Detection:** `verifyAuditChain()` returns `VALID_COMPLETE` on valid events, `GET /api/security/events` exposes `auditChain`, and mutating `seq: 1` via `unsafeMutateAuditEventForTest` is caught (`valid: false`, `status: "INVALID"`, `brokenAtSeq: 1`).
6. **256 KiB AI Response Cap:** `readBoundedProviderText()` rejects >`262,144`-byte responses before JSON parsing.
7. **Production Guard on `/api/security/demo`:** Returns `403 SECURITY_DEMO_DISABLED` when `NODE_ENV === "production"` and `APP_ENV !== "local"`.

---

## 3. Live HTTP Security & Protected Fixture Verification (`http://127.0.0.1:3001`)

- `POST /api/demo/fault` (unauthenticated) → `403` (`OPERATOR_UNAUTHORIZED`)
- `POST /api/demo/fault` (`x-auto-approve: true`) → `403` (`UNTRUSTED_BROWSER_AUTH_CLAIM`)
- `POST /api/demo/fault` (`{ scenario: "configuration_mismatch" }`) → `200`
- `POST /api/demo/fault` (`{ fault: "normal" }`) → `200`
- `POST /api/incidents/INC-MISSING/approve` (`x-reviewer-id: spoof`) → `403` (`UNTRUSTED_BROWSER_AUTH_CLAIM`)
- `GET /api/security/events` (fresh clean server) → `200`, `auditChain.valid === true` (`EMPTY` / `VALID_COMPLETE`)
- **Protected Fixture Integrity:**
  - `demo/config.production.json` SHA-256: `C71714A0905300EBD2EB3311991F87573720FA212708A0205630E545179984D4` (**MATCH**)
  - `demo/config.preview.json` SHA-256: `0E517301DFEAD3AEC454C6F7AC41CC1F1AEF74E5673B2CD5A61FF54EF98F9CE7` (**MATCH**)
