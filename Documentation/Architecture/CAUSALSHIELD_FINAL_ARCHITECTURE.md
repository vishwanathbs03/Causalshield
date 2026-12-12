# CAUSALSHIELD AI — FINAL UNIFIED ARCHITECTURE

**Canonical Root:** `C:\Projects\CausalShield Ai\CausalShield-App`
**Tagline:** *Autonomous Intelligence. Verified Recovery. Human Control.*

---

## 1. Unified Architecture Diagram

```mermaid
flowchart TB
  subgraph Client["Frontend (Member B Plumbline Dark-First UI)"]
    Store["DemoStore (/store)"]
    Ops["Live Operations (10-Node Canvas, / )"]
    Diag["System Diagnostics & Reports"]
  end

  subgraph Guard["Server Edge Guards (Ported from Member A)"]
    ReqGuard["Request Guard (lib/security/request-guard.ts)\n16 KiB / 8 KiB / 4 KiB Caps + Untrusted Header Rejection"]
    OpAuth["Operator Auth (lib/security/operator-auth.ts)\nLoopback Check + timingSafeEqual Token"]
  end

  subgraph Core["Backend & AI Core (Member B + Member A Safeguards)"]
    Tel["Telemetry & Incident Store (lib/telemetry.ts, lib/incidents.ts)"]
    GW["Security Gateway (lib/security/gateway.ts) + Redaction"]
    Audit["SHA-256 Hash-Chained Audit (lib/security/audit.ts)\nverifyAuditChain()"]
    Eng["Investigation Engine (lib/investigation/engine.ts)"]
    Gem["Gemini Adapter (lib/hermes.ts)\nx-goog-api-key + 256 KiB Cap + 429/401/403 Classifier"]
    Rem["Remediation & Policy (lib/remediation/, lib/policy.ts)"]
    Ver["Verification Oracle (lib/verification/) — 9 Checks"]
    App["Approval Store (lib/approval/store.ts)"]
    Rep["JSON & HTML Reports (lib/reports/incident-report.ts)"]
  end

  Store -->|"POST /api/demo/customer/checkout"| Tel
  Store -->|"POST /api/demo/fault ({fault|scenario})"| OpAuth --> ReqGuard --> Tel
  Ops <-->|"SSE /api/workflow/stream"| Tel
  Ops -->|"POST /api/incidents/[id]/investigate"| Eng
  Eng -->|"executeTool()"| GW --> Audit
  Eng -->|"256 KiB Bounded"| Gem
  Ops -->|"POST /api/incidents/[id]/remediate"| Rem
  Rem -->|"POST /api/incidents/[id]/verify"| Ver
  Ver -->|"POST /api/incidents/[id]/approve|reject"| ReqGuard --> App
  App -->|"GET/POST /api/incidents/[id]/report"| Rep
```

---

## 2. Security Boundaries & Data Flow

1. **Untrusted Browser Boundary:** All incoming `POST` payloads pass through `readBoundedJsonBody()` (HTTP `413` on oversized input) and `rejectUntrustedBrowserHeaders()` (HTTP `403` + `DENIED` audit log entry on spoofed `x-reviewer-id`, `x-agent-role`, `x-auto-approve`, etc.).
2. **Operator Boundary:** `/api/demo/fault` enforces `isLoopbackOrigin()` and constant-time token matching when `CAUSALSHIELD_OPERATOR_TOKEN` / `CAUSALSHIELD_FAULT_TOKEN` is configured, restricting `x-causalshield-operator: developer` strictly to local non-production loopback demos.
3. **AI Investigation Boundary:** `lib/investigation/engine.ts` accesses evidence solely via `executeTool()`, redacts secrets, sends prompts to `lib/hermes.ts` (`x-goog-api-key`), caps responses at `256 KiB` (`MAX_PROVIDER_RESPONSE_BYTES`), and validates strict JSON schema + source IDs.
4. **Tamper-Evident Audit Chain:** Every `recordAuditEvent()` links `seq`, `prevHash`, and `entryHash` (SHA-256) and exposes `verifyAuditChain()` via `GET /api/security/events`.
5. **Remediation, Verification & Human Control:** Protected fixtures (`demo/config.production.json`, `demo/config.preview.json`) are never mutated; remediation targets disposable candidates verified by SHA-256 digests and `9/9` checks before human approval/rejection.
