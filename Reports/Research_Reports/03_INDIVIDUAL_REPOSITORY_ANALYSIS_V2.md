# 03 — Individual Repository Analysis (V2 — Source-Verified)

All claims below cite exact repository paths and line ranges inspected in `CausalShield_Research/`.

---

## 1. NightWarden (`ce1b78384f94bb44f07852d5cbaf2caa7a41896d`)
- **Licence:** AGPL-3.0 (`NightWarden/LICENSE`, `NightWarden/NOTICE:1-19`).
- **Implemented & Verified in Source:**
  - Fail-closed Fastify route authorization (`NightWarden/apps/api/src/auth/authorize.ts:43-53` throws at boot if `route.config?.permission === undefined`; enforces `user.mfaRequired` and `isAllowed` at `:14-40`).
  - Dual-homed Tinyproxy Docker egress firewall (`NightWarden/apps/api/src/sandbox/proxy.ts:43-67,102-150`) using `Internal: true` Docker network and `FilterDefaultDeny Yes`.
  - Sandbox container builder (`NightWarden/apps/api/src/sandbox/docker.ts:40-61,79-99`) with SHA-256 verified `mise` binary and `runsc` (gVisor) detection.
  - Transcript-folded agent loop guardrails (`NightWarden/apps/api/src/agent/loop/guardrails.ts:15-31,77-150`) and monotonic `e1`/`e2` evidence IDs (`NightWarden/apps/api/src/agent/evidence-id.ts:6-46`).
  - Draft GitHub PR creation (`NightWarden/apps/api/src/sandbox/tools/open-pull-request.ts:31-81`, `draft: true`).
  - **89** `*.test.ts` files (Vitest), unexecuted here (`node_modules` absent).
- **Not Implemented:** Inline AI-agent runtime security, prompt-injection defense, incident replay/regression suite.

---

## 2. RunbookHermes (`7fd2b9a75cf4930491e9af46a93bf4e5b3f3871e`)
- **Licence:** MIT (`RunbookHermes/LICENSE`, Nous Research).
- **Implemented & Verified in Source:**
  - `runbook_hermes/` overlay on `hermes-agent`: `rca_guard.py:12-118` (deterministic `SIGNAL_PATTERNS`, `build_evidence_graph()`, 3 demo-specific `DEFAULT_RCA_RULES`), `action_policy.py:29-46` (memory can tighten policy, never bypass approvals), `approval.py:19-83`, `execution.py:21-112` (fail-closed `_operation_allowed` + `_second_confirmation_ok`), `api_auth.py:79-109`, `webhook_security.py:42-120` (AES-CBC/HMAC + replay cache).
  - 3-service FastAPI/MySQL/Redis/Prometheus/Loki/Jaeger demo (`RunbookHermes/demo/payment_system/docker-compose.yml`).
- **Discrepancy / Limitation:** **709** `test_*.py` and **28** `*.test.ts` files belong to upstream Hermes; **0** `*runbook*` unit tests exist in `tests/`. Upstream `.github/workflows` were archived (`d651fd6`).

---

## 3. nightmend (`8fd51de4650e98685f74596c5672de30025601d4`)
- **Licence:** Apache-2.0 (`nightmend/LICENSE`).
- **Implemented & Verified in Source:**
  - `nightmend/backend/app/remediation/agent.py:61-130` (`RemediationAgent`), `safety.py:53-130` (hardcoded `FORBIDDEN_PATTERNS`, `ALLOWED_COMMAND_PREFIXES`, `RateLimiter`, `CircuitBreaker`), `command_executor.py:45-130` (AsyncSSH, `dry_run=True` default).
  - Global logging secret redaction (`nightmend/backend/app/core/log_redaction.py:21-74`).
  - FastMCP server (`nightmend/backend/app/mcp/server.py:49-120`, auto-rejects `execute_command` in MCP loop).
  - **61** `test_*.py` files across `backend/tests/` and `agent/tests/` (unexecuted: no DB/Redis/venv).
- **Not Implemented:** Application source-code repair, Docker sandboxing, GitHub PRs.

---

## 4. oktsec (`50e2666a60e49cfad3239333b1a5c97f88a02afa`)
- **Licence:** Apache-2.0 (`oktsec/LICENSE:1-190`, Copyright 2026 Gustavo Aragon).
- **Implemented & Verified in Source:**
  - 5 runtime surfaces: `/v1/message` 10-stage proxy (`oktsec/internal/proxy/handler.go:158-402`), Streamable HTTP MCP Gateway (`internal/gateway/gateway.go:108-650`, `toolpolicy.go:15-150`), 17-client stdio MCP wrapper (`internal/proxy/stdio.go:24-145`), HTTP hooks (`internal/hooks/handler.go:79-246`), HTTP/CONNECT forward proxy (`internal/proxy/forward.go:41-136`).
  - Lock-free `atomic.Pointer[aguara.Scanner]` (`internal/engine/scanner.go:105-234`) + YAML rules (`rules/embed.go:5-11`, `rules/*.yaml`).
  - Ed25519 v1/v2 signing & `DelegationChain` (`internal/identity/signer.go:16-41`, `delegation.go:20-116`).
  - SHA-256 hash-chained audit log v2 + Ed25519 `_proxy` signature (`internal/audit/chain.go:14-106`).
  - `AgentGraph` topology computation (`internal/graph/graph.go:18-160`).
  - **186** `*_test.go` + **3** `test_*.py` files (unexecuted: `go` not installed).
- **Partially Implemented:** `CONNECT` forward proxy enforces domain/SSRF/rate-limit without HTTPS MITM decryption; cloud sync is client-side only.

---

## 5. vigil (`8899c26b22078fdd4f019b72bf50ac63a3b3517b`)
- **Licence:** Apache-2.0 (`vigil/LICENSE`).
- **Implemented & Verified in Source:**
  - Declarative autonomy ceiling (`vigil/INTENT.md:1-120`: `act.reversible: false`, `act.irreversible: false`, `act.four_eyes: false`, `act.hold_crown_jewels: true`).
  - Deterministic 7-factor `step_confidence.py` (`vigil/core/response/step_confidence.py:1-120`, no LLM call; 95% Wilson lower bound).
  - Hard run budget ceilings (`vigil/core/agents/run_limits.py:16-35`: `MAX_COST_USD=100.0`, `MAX_ITERATIONS=40`, `max_turns=200`).
  - Enterprise auth (`vigil/core/auth/`: WebAuthn, TOTP, OAuth/SSO, step-up, break-glass) + BullMQ TS agent (`vigil/services/agent/package.json:1-37`).
  - **17** `test_*.py` files (out of 49 `.py` files in `tests/`, unexecuted: no DB/Redis/venv).
- **Not Implemented:** Software reliability RCA, app-code patching, GitHub PRs.

---

## 6. SREGym (`ffb0a1dcf2f0f8b57a3172d70c2cb0e730fd2159`)
- **Licence:** MIT (`SREGym/LICENSE.txt`).
- **Implemented & Verified in Source:**
  - `Conductor` (`SREGym/sregym/conductor/conductor.py:58-120`), `DiagnosisOracle` (`sregym/conductor/oracles/diagnosis_oracle.py:16-120`), `KubernetesAPIProxy` (`sregym/service/k8s_proxy.py:1-80` hiding chaos namespaces), `InternetPolicy` (`sregym/service/internet_policy.py:17-120`).
  - **309** `test_*.py` files (unexecuted: Python >=3.12 + Kind/K8s/Docker required).
- **Missing:** `SREGym-applications` submodule is empty (`0` files).

---

## 7. casa (`9014b3fd6487d54d67286926d5c8de1bd2524371`)
- **Licence:** **NONE** (`ebpf/probes/main.c:5` has `GPL` solely for kernel eBPF verifier).
- **Implemented & Verified in Source:**
  - 4 eBPF tracepoints (`ebpf/probes/main.c:7-15`, `execve.c:3-49`, `ebpf/headers/common.h:14-29`) → 16MB ringbuf → Go 4-gate pipeline (`user/internal/pipeline/pipeline.go:27-144`) → `google/cel-go` weighted rules (`user/internal/rules/rule.go:82-160`, `user/config/rules.json:1-160`) → `decision.Engine` (`IGNORE`/`LOG`/`ALERT`, `user/internal/decision/decision.go:13-94`) → Jaeger OTLP (`user/internal/telemetry/tracing.go:67-120`).
  - **19** `*_test.go` files (unexecuted: `go` not installed + Linux kernel eBPF required).
- **Not Implemented:** Active blocking, LSM enforcement, dashboard, remediation.

---

## 8. sentry-loop (`f773be7663cc5f16ea06fb8f29052d35ca46a1f2`)
- **Licence:** **NONE**.
- **Implemented & Verified in Source:**
  - LangGraph `StateGraph` (`backend/graph/build_graph.py:15-49`) + `PostgresSaver` + `pgvector` + HMAC `/api/decide` (`backend/main.py:268-317`).
- **Bugs & Contradictions Verified in Source:**
  - `NextStep.tool` (`backend/graph/schemas/schemas.py:8`) emits `"check_service_status"`, while `execute_node.py:31` checks `"checks_service_health_status"` — tool can never match.
  - `backend/tools/get_embeddings.py:9-14` calls hosted HuggingFace `InferenceClient`, contradicting README's local `sentence-transformers` claim.
  - `frontend/proxy.ts:37` excludes `/api/*` from Neon Auth; `backend/utils/email_body.py:39,53` interpolates unescaped LLM text into HTML email.
  - **0** unit/integration tests (`backend/evals/test_single_case.py` is an eval script).

---

## 9. GroundMesh-On-Call (`0ab2a43758ba2e86407f358f9d8a7ec7017c2cc7`)
- **Licence:** Apache-2.0 (`GroundMesh-On-Call/LICENSE`).
- **Implemented & Verified in Source:**
  - Sequential `investigator` → `remediator` → `evaluatePolicy()` (`lib/policy.ts:14-22`) → `verifyOverHttp()` (10/10 POSTs) → `verifier` → `gh pr view` (`lib/incidents.ts:203-255`).
- **Discrepancy / Limitation:** `claims` and `conflicts` in `lib/context-pack.ts:65-66` are **hardcoded**; `app/chatgpt-auth.ts` is unused; `hermes -z` runs unsandboxed in `process.cwd()`. `pytest` scaffold failed collection (exit code 2); `vitest` (`tests/demo.test.ts`) blocked (`node_modules` absent).
