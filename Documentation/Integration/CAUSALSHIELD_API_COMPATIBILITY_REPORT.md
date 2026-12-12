# CAUSALSHIELD AI — API COMPATIBILITY REPORT

**Canonical Application:** `C:\Projects\CausalShield Ai\CausalShield-App` (`http://127.0.0.1:3001`)

---

## 1. Canonical Route Compatibility Table

| Method | Canonical Endpoint | Old Member A Contract | Old Member B Contract | Unified Canonical Behaviour |
|---|---|---|---|---|
| `POST` | `/api/demo/customer/checkout` | `{ scenario }` | `{ quantity }` (`faultMode` server-side) | Preserved Member B synthetic DemoStore checkout (`200` / `500`, `requestId`, `eventId`, `incidentId`) |
| `GET` / `POST` | `/api/demo/fault` | `{ scenario }` + `Bearer`/`x-operator-token` | `{ fault }` + `x-causalshield-operator: developer` | **Unified:** Accepts **both** `{ fault }` and `{ scenario }` (`"normal" \| "configuration_mismatch"`), guarded by `guardOperatorRouteRequest` + `readBoundedJsonBody(4096)` |
| `GET` | `/api/incidents/current` | `{ ...incident, scenario, telemetryCount }` | `{ ...incident, incidentId, state, evidence, hypotheses, audit, proposal, candidate, verification, approval, report, retryEligibility }` | Preserved Member B canonical incident snapshot consumed by all 10 UI workflow nodes |
| `GET` | `/api/security/events` | `AuditEntry[]` + `chainVerification` | `{ events, total, counts }` | **Unified:** Returns `{ events, total, counts, auditChain }` where `auditChain` is validated by `AuditChainVerificationSchema` |
| `POST` | `/api/security/demo` | *Not present in Member A* | Local allowed/blocked tool demo | Retained for local dev; disabled in production (`403 SECURITY_DEMO_DISABLED`), loopback + untrusted header + bounded body enforced |
| `POST` | `/api/incidents/[incidentId]/investigate` | Flat `/api/incidents/investigate` | Dynamic `[incidentId]` route | Dynamic `[incidentId]` canonical route preserved |
| `POST` | `/api/incidents/[incidentId]/remediate` | Flat `/api/incidents/remediate` | Dynamic `[incidentId]` route | Dynamic `[incidentId]` canonical route preserved |
| `POST` | `/api/incidents/[incidentId]/verify` | Flat `/api/incidents/verify` | Dynamic `[incidentId]` route | Dynamic `[incidentId]` canonical route preserved |
| `POST` | `/api/incidents/[incidentId]/approve` | Flat `/api/incidents/approve` + operator token | Dynamic `[incidentId]` + `submitApprovalDecision` | Dynamic `[incidentId]` canonical route + `rejectUntrustedBrowserHeaders` + `readBoundedJsonBody(8192)` |
| `POST` | `/api/incidents/[incidentId]/reject` | Flat `/api/incidents/reject` + operator token | Dynamic `[incidentId]` + `submitRejectionDecision` | Dynamic `[incidentId]` canonical route + `rejectUntrustedBrowserHeaders` + `readBoundedJsonBody(8192)` |
| `GET`/`POST` | `/api/incidents/[incidentId]/report` | `GET /api/incidents/report` (`json\|markdown`) | `GET/POST` (`json\|html`) | Dynamic `[incidentId]` JSON & printable HTML export preserved |
| `POST` | `/api/incidents/reset` | Token-protected reset | Loopback safe reset | Preserved Member B safe in-memory reset |
| `GET` | `/api/workflow/stream` | *Not present in Member A* | SSE + polling cursor | Preserved real backend SSE event stream |

---

## 2. Authentication & Error Response Unification

- **Operator Auth (`lib/security/operator-auth.ts`):**
  - When `CAUSALSHIELD_OPERATOR_TOKEN` or `CAUSALSHIELD_FAULT_TOKEN` is set, only constant-time `timingSafeEqual` matches on `Authorization: Bearer <token>` or `x-operator-token` are accepted (the `developer` header is rejected with `403 OPERATOR_UNAUTHORIZED`).
  - When no token env var is set in local non-production mode, `x-causalshield-operator: developer` is permitted **only** on verified loopback origins (`127.0.0.1`, `localhost`, `::1`).
- **Untrusted Browser Header Rejection:** Supplying `x-agent-role`, `x-reviewer-id`, `x-auto-approve`, `x-bypass-security-gateway`, etc. returns `403` with `{ error, code: "UNTRUSTED_BROWSER_AUTH_CLAIM", auditEvent }`.
- **Oversized Payloads:** Exceeding byte limits returns `413` with `{ error, code: "*_PAYLOAD_TOO_LARGE" }`.
