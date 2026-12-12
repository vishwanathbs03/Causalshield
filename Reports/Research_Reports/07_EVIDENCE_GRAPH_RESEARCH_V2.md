# 07 — Evidence Graph & Causal Reasoning Research (V2 — Strengthened)

> **Scope Statement:** Across the 9 repositories investigated, the research did not identify a complete implementation of the proposed cross-layer evidence model connecting `User Request → AI Agent → Tool Call → API → Database → Application Error → Deployment Change`.

## 1. Existing Approaches Across All 9 Repositories

1. **RunbookHermes** (`runbook_hermes/rca_guard.py:91-118`): `build_evidence_graph()` creates an **in-memory** JSON dict with `service`, `dependency`, `evidence`, and `signal` nodes and `depends_on`, `has_evidence`, `supports_signal` edges. Limited to `SIGNAL_PATTERNS` regexes tailored to the 3 payment demo scenarios (`rca_guard.py:12-56`); no user-session or AI-agent tool-call nodes.
2. **oktsec** (`internal/graph/graph.go:18-160`, `internal/audit/store.go:99-115`): `AgentGraph` computes agent-to-agent and agent-to-tool topology (`Node`, `Edge`, `ToolNode`, `ACLEdge`, `ShadowEdge`, `UnusedACL`, `UnrepresentedRoute`) plus `agent_hierarchy` (parent/root/depth). Covers agent/MCP topology, not app errors, DB queries, or deployments.
3. **NightWarden** (`apps/api/src/agent/evidence-id.ts:6-46`, `agent/loop/injection.ts:14-29`): Stamps monotonic `e1`/`e2` evidence IDs onto `tool_result` transcript rows and injects Alertmanager `groupKey` alerts into active sessions. Flat transcript timeline rather than a queryable causal graph.
4. **casa** (`user/internal/pipeline/pipeline.go:58-143`, `user/internal/context/history.go`): Tracks Linux `ppid -> pid` lineage, unwraps shell wrappers, and computes temporal behavioral rules (`sensitive_then_network`, `write_then_exec_same_path`, `connect_then_exec`) exported as OTLP spans. OS-syscall level only.
5. **GroundMesh-On-Call** (`lib/contracts.ts:3-36`, `lib/context-pack.ts:42-68`): `IncidentContextPackSchema` links `sources[]` (12-char SHA-256 fingerprints) to `claims[]` and `conflicts[]`, but `claims` and `conflicts` at `lib/context-pack.ts:65-66` are **hardcoded** in memory.
6. **nightmend** (`backend/app/models/service_dependency.py`, `remediation_log.py`): Stores static `ServiceDependency` topology and `RemediationLog` records; no dynamic per-incident causal graph.
7. **sentry-loop** (`backend/graph/state/state.py`): Accumulates an append-only `evidence_log` list and prose `investigation_summary`; **no graph edges** are generated.
8. **vigil** (`core/response/step_confidence.py:45-50`, `core/api/v1/entity_facts_router.py`): Correlates `entity_context` (host, user, IP) and `entity_facts` across SIEM/EDR cases; not software-reliability/commit correlation.
9. **SREGym** (`sregym/traces/`, `atif_converter/`): Collects OTel/Jaeger traces and benchmark artifacts post-run; **not** a live causal graph reasoning engine.

---

## 2. Strengthened PostgreSQL Evidence Graph Schema

Use a single **PostgreSQL 16 + JSONB + `pgvector`** database with **11 core tables**:

- `incidents` (`id`, `tenant_id`, `category`, `severity`, `status`, `title`, `created_at`)
- `source_events` (`id`, `tenant_id`, `source_system`, `source_event_id`, `trace_id`, `span_id`, `session_id`, `user_id`, `agent_id`, `tool_call_id`, `commit_sha`, `occurred_at`, `collected_at`, `redacted_payload` JSONB, `payload_sha256` CHAR(64))
- `evidence_nodes` (`id`, `tenant_id`, `incident_id`, `source_event_id`, `node_type`, `label`, `evidence_type`, `confidence`, `occurred_at`, `metadata` JSONB)
- `evidence_edges` (`id`, `tenant_id`, `incident_id`, `from_node_id`, `to_node_id`, `relationship_type`, `evidence_source`, `rule_or_reason`, `confidence`, `epistemic_status`, `supporting_evidence_ids` UUID[])
- `user_sessions`, `agent_runs`, `agent_tool_calls`, `service_dependencies`, `deployment_events`, `verification_runs`, `audit_events` (hash-chained).

### Epistemic Discipline (Preventing False Causality)
Never label an edge `caused` from timestamp proximity alone. Every edge in `evidence_edges.epistemic_status` MUST be one of:
1. `DIRECTLY_OBSERVED` (e.g., shared `trace_id` + `parent_span_id`, or `agent_run_id` → `tool_call_id`).
2. `DETERMINISTICALLY_DERIVED` (e.g., policy rule match: `tool_call.student_id != session.student_id`).
3. `MODEL_INFERRED` (e.g., LLM hypothesis linking `deploy_commit` to `app_error`, citing `supporting_evidence_ids`).
4. `UNVERIFIED_HYPOTHESIS` (pending falsification/replay).

---

## 3. Graph Query Benchmark Plan (Replacing Unverified Latency Claims)

*(V1's `<5 ms` claim for 8-hop PostgreSQL CTEs has been removed because no benchmark was executed.)*

Before production or hackathon claims, run a repeatable `pytest` + `EXPLAIN ANALYZE` benchmark on PostgreSQL 16 measuring p50/p95/p99 query latency across:
- **Graph sizes:** 10, 100, 500, and 1,000 `evidence_nodes` per incident (and 10k–100k background rows).
- **Traversal depths:** 2-hop, 4-hop, and 8-hop `WITH RECURSIVE` neighborhood queries.
- **Index comparison:** Unindexed sequential scan vs. composite B-tree `(tenant_id, incident_id, from_node_id)` + GIN index on `metadata`.
