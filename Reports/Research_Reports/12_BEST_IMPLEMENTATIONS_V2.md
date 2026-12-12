# 12 — Best Implementations Across All 9 Repositories (V2)

| Capability | Winner | Verified Source Location | Legal Reuse Status |
|---|---|---|---|
| **Sandboxed Code Repair & Draft PRs** | **NightWarden** (`ce1b7838`) | `apps/api/src/sandbox/{docker.ts:40-99,proxy.ts:43-150}`, `apps/api/src/sandbox/tools/open-pull-request.ts:31-81` | **AGPL-3.0:** Study & reimplement independently only. |
| **AI-Agent Security & Hash-Chained Audit** | **oktsec** (`50e2666`) | `internal/proxy/handler.go:158-402`, `internal/gateway/toolpolicy.go:15-150`, `internal/audit/chain.go:14-106`, `internal/identity/delegation.go:20-116` | **Apache-2.0:** Safe to adapt with attribution. |
| **Autonomy Ceiling, Confidence & Auth** | **vigil** (`8899c26`) | `INTENT.md:1-120`, `core/response/step_confidence.py:1-120`, `core/agents/run_limits.py:16-35`, `core/auth/` | **Apache-2.0:** Safe to adapt with attribution. |
| **Agent Loop Guardrails & Evidence IDs** | **NightWarden** (`ce1b7838`) | `apps/api/src/agent/evidence-id.ts:6-46`, `apps/api/src/agent/loop/guardrails.ts:15-150` | **AGPL-3.0:** Study & reimplement independently only. |
| **Independent Benchmark Oracles & API Proxy** | **SREGym** (`ffb0a1d`) | `sregym/conductor/conductor.py:58-120`, `sregym/service/k8s_proxy.py:1-57`, `sregym/service/internet_policy.py:17-120` | **MIT:** Safe to adapt with attribution. |
| **Runbook Policy & Approval Gates** | **RunbookHermes** (`7fd2b9a`) | `runbook_hermes/{rca_guard.py:91-118,action_policy.py:29-46,execution.py:21-112,approval.py:19-83}` | **MIT:** Safe to adapt with attribution. |
| **Infra Runbook Safety & Global Redaction** | **nightmend** (`8fd51de`) | `backend/app/remediation/safety.py:53-130`, `backend/app/core/log_redaction.py:21-74` | **Apache-2.0:** Safe to adapt with attribution. |
| **Before/After HTTP Verification** | **GroundMesh** (`0ab2a43`) | `lib/incidents.ts:165-201` (`verifyOverHttp`, `verifyPullRequest`) | **Apache-2.0:** Safe to adapt with attribution. |
| **eBPF Syscall Telemetry** | **casa** (`9014b3f`) | `ebpf/probes/{main.c,execve.c}`, `user/internal/pipeline/pipeline.go:27-144` | **NO LICENSE:** Study only; do not copy. |
