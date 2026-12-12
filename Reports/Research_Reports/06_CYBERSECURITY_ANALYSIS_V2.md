# 06 — Cybersecurity & AI-Agent Security Analysis (V2 — Source-Verified)

## 1. Security Capability Matrix (V2)

| Capability | NightWarden (`ce1b7838`) | RunbookHermes (`7fd2b9a`) | nightmend (`8fd51de`) | oktsec (`50e2666`) | vigil (`8899c26b`) | SREGym (`ffb0a1dc`) | casa (`9014b3f`) | sentry-loop (`f773be7`) | GroundMesh (`0ab2a43`) |
|---|---|---|---|---|---|---|---|---|---|
| **API / UI AuthN & AuthZ** | **VERIFIED YES** (`auth/authorize.ts:14-53`) | **PARTIAL** (`api_auth.py:79-109` Bearer/read-write) | **VERIFIED YES** (`core/security.py`, `ws_auth.py`) | **VERIFIED YES** (`identity/`, `dashboard/auth.go`) | **VERIFIED YES** (`core/auth/`: WebAuthn, TOTP, SSO) | **NO** | **NO** | **PARTIAL** (`proxy.ts:37` excludes `/api/*`) | **NO** (`chatgpt-auth.ts` unused) |
| **Prompt Injection Detection** | **NO** | **NO** | **NO** | **PARTIAL** (Rule/Aguara-based: `engine/scanner.go:105-234`, `rules/ipi-arena.yaml`, `window.go`) | **PARTIAL** (`telemetry_sanitizer.py`, `rule_guide`) | **NO** | **NO** | **NO** | **NO** |
| **Tool Permission Enforcement** | **PARTIAL** (Sandbox toolset + git diff) | **VERIFIED YES** (`execution.py:21-112` allowlist + 2nd confirm) | **VERIFIED YES** (`safety.py:53-130` regex/prefix) | **VERIFIED YES** (`gateway/toolpolicy.go:15-150`) | **VERIFIED YES** (`effect_classes.py`, `INTENT.md:91-107`) | **PARTIAL** (`k8s_proxy.py:1-57` hides chaos NS) | **NO** (Observe-only) | **PARTIAL** (Read-only tools) | **PARTIAL** (Post-hoc `policy.ts:14-22`) |
| **Agent Identity & Delegation** | **NO** | **NO** | **PARTIAL** (`agent_auth.py`) | **VERIFIED YES** (`identity/signer.go:16-41`, `delegation.go:20-116`) | **VERIFIED YES** (`tool_principal.py`) | **NO** | **PARTIAL** (OS PID/UID) | **NO** | **NO** |
| **Egress / SSRF Protection** | **VERIFIED YES** (`sandbox/proxy.ts:102-150`) | **NO** | **NO** | **PARTIAL** (`forward.go:41-136` no HTTPS MITM; `ssrf.go`) | **PARTIAL** (`medic_dockerproxy`) | **VERIFIED YES** (`internet_policy.py:17-120`) | **PARTIAL** (`sys_enter_connect` alerts) | **NO** | **NO** |
| **Audit Integrity Verification** | **PARTIAL** (`audit/schema.ts` SQLite) | **PARTIAL** (`execution.py` JSONL) | **PARTIAL** (`audit_logs` table) | **VERIFIED YES** (`audit/chain.go:63-80` `VerifyChain`) | **VERIFIED YES** (`services/agent/package.json:15` `ledger:verify`) | **NO** | **PARTIAL** (JSONL logs) | **NO** | **NO** (In-memory) |
| **Secret Redaction** | **PARTIAL** (diff check) | **PARTIAL** (config mask) | **VERIFIED YES** (`log_redaction.py:21-74`) | **VERIFIED YES** (`scanner.go:48-57`) | **VERIFIED YES** (`telemetry_sanitizer.py`) | **NO** | **NO** | **NO** | **PARTIAL** (`context-pack.ts:14-18`) |

## 2. Verified Gaps & Concrete Vulnerabilities
1. **Inline Web/API Attack Correlation Missing:** None of the 9 repos correlates web-app attacks (SQLi, XSS, brute-force, IDOR) with AI-agent tool calls and database queries.
2. **Verified Security Flaws in Audited Code:**
   - `sentry-loop/frontend/proxy.ts:37` excludes `/api/*` from Neon Auth; `backend/utils/email_body.py:39,53` interpolates unescaped LLM text into HTML emails; `DisclosureBanner.tsx:27` discloses zero multi-tenant isolation.
   - `GroundMesh-On-Call/app/api/hermes/runs/route.ts:5-15` accepts unauthenticated `body.input`; `hermes -z` executes unsandboxed in `process.cwd()`.
3. **CausalShield AI Enforcement Principle:** Security Guard must be **deterministic and outside LLM control**—backend RBAC/ABAC + parameter validation (e.g., `session.student_id == requested.student_id`) is the primary defense; prompt-injection detection is a secondary risk signal.
