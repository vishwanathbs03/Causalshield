# 04 — Architecture Analysis (V2 — Source-Verified)

All component names and data flows below are verified against actual source files.

## Summary of Architectural Findings

| Repository | Architectural Style | Persistence | Real-Time Mechanism | Trust / Execution Boundary |
|---|---|---|---|---|
| **NightWarden** (`ce1b7838`) | Modular Fastify monolith + WS Fleet Runners + React SPA | SQLite (`better-sqlite3` + Drizzle) | `@fastify/sse` (`session/stream.ts`), `@fastify/websocket` (`fleet/transport.ts`) | Fail-closed `installAuthorization` (`auth/authorize.ts`); Docker sandbox on `Internal: true` net + Tinyproxy (`sandbox/proxy.ts`) |
| **RunbookHermes** (`7fd2b9a`) | Hermes CLI/Gateway overlay + FastAPI | JSON/file `Store` (`store.py`) + optional Postgres | Gateway webhooks (Alertmanager/Feishu/WeCom) | `require_runbook_api_auth` (`api_auth.py`), HMAC/AES webhook replay cache (`webhook_security.py`), `execution.py` allowlist |
| **nightmend** (`8fd51de`) | Distributed AIOps (FastAPI + Host Agent + React SPA) | PostgreSQL + Redis + ClickHouse/Loki | WebSocket (`ws_auth.py`) + SSE | `SafetyChecker` (`safety.py`), `dry_run=True` default (`command_executor.py`), `RedactionFilter` (`log_redaction.py`) |
| **oktsec** (`50e2666`) | Single Go binary: 5-surface proxy/gateway + HTMX UI + TUI | SQLite (`modernc.org/sqlite`) or PostgreSQL + Redis | Embedded SSE dashboard (`internal/dashboard/`) | Ed25519 agent keys + delegation chains (`internal/identity/`), `ToolPolicyEnforcer`, `SafeDialContext` |
| **vigil** (`8899c26b`) | Multi-service SOC (FastAPI API/Daemon/ARQ + BullMQ TS Agent + Medic) | PostgreSQL (191 SQL files) + Redis + Kafka (opt) | BullMQ / ARQ workers + API | `INTENT.md` ceiling, `step_confidence.py`, WebAuthn/TOTP/SSO, `medic_dockerproxy` |
| **SREGym** (`ffb0a1dc`) | K8s Chaos Controller (`Conductor`) + Containerized Agents + MCP | Run artifacts on disk + Jaeger/Loki/Prom | Async `Conductor` polling & submission | `KubernetesAPIProxy` (`k8s_proxy.py`), `InternetPolicy` (`internet_policy.py`) |
| **casa** (`9014b3f`) | Linux Kernel eBPF tracepoints → Go 4-gate pipeline → OTLP | JSONL files (`events/sessions/audit/alert.log`) | 16MB kernel ringbuf (`BPF_MAP_TYPE_RINGBUF`) | Observe-only (no enforcement boundary; `/proc` OpenClaw PID filter) |
| **sentry-loop** (`f773be7`) | Serverless Next.js 16 + FastAPI + LangGraph | Neon Postgres (`pgvector` + `PostgresSaver`) | HTTP polling (`2500ms`, `constants/index.ts:4`) | Neon Auth on `/dashboard/*` (`/api/*` excluded at `proxy.ts:37`); HMAC `/api/decide` |
| **GroundMesh** (`0ab2a43`) | Monolithic Next.js 16 App Router + `hermes -z` subprocess | In-memory `globalThis` (`lib/incidents.ts:25-30`) | HTTP polling (`700ms`, `app/page.tsx:89-93`) | Post-hoc `evaluatePolicy()` (`lib/policy.ts`); no auth, no sandbox |

*(Refer to V1 `04_ARCHITECTURE_ANALYSIS.md` for per-repo Mermaid diagrams; all 9 component diagrams remain structurally accurate, with V2 adding the exact file/line citations above and flagging `GroundMesh` D1/Python/Cloudflare remnants as unused dead code.)*
