# Architecture Decision Records (20 Mandatory Technical Decisions)

1. **Does CausalShield need both an AI Investigator and AI Remediator?**
   **Decision:** Yes, as **two distinct LangGraph roles/nodes** sharing a checkpointed state, not two separate services. The Investigator is strictly read-only (`query_graph`, `query_events`) and must pass a falsification step before the Remediator generates a minimal diff.
2. **Should the Verifier be an AI agent, deterministic test engine, or hybrid system?**
   **Decision:** **Primarily deterministic test engine** (`pytest` + `httpx` + `git diff` tamper check). An LLM may optionally summarize failure logs for humans, but **only** deterministic exit codes and assertions may mark a patch verified.
3. **Should the Security Guard run inline before agent tools are executed?**
   **Decision:** **Yes.** Every AI-agent tool call must pass synchronously through the deterministic Security Guard (`POST /guard/tool-call`) before the tool executes (`oktsec` pattern).
4. **How will agent identity be authenticated?**
   **Decision:** Each registered agent/service authenticates with a **signed service token / HMAC or Ed25519 key** (`oktsec` pattern) bound to an `agent_id` and `tenant_id`, separate from the end-user's `session_token`.
5. **How will an API request be linked to the correct agent action?**
   **Decision:** Propagate W3C OpenTelemetry `trace_id` + `span_id` alongside `session_id` and `agent_run_id` headers from the College ERP to the Security Guard and telemetry ingest.
6. **How will evidence be correlated across services?**
   **Decision:** Deterministic correlation keys (`trace_id`, `session_id`, `user_id`, `agent_run_id`, `tool_call_id`, `commit_sha`) indexed in `source_events` and linked in `evidence_nodes`/`evidence_edges`.
7. **How will the system avoid incorrectly claiming causality?**
   **Decision:** Every edge carries `epistemic_status` (`DIRECTLY_OBSERVED`, `DETERMINISTICALLY_DERIVED`, `MODEL_INFERRED`, `UNVERIFIED_HYPOTHESIS`). Temporal proximity alone never creates a `caused` edge.
8. **How will event timestamps and missing telemetry be handled?**
   **Decision:** Store both `occurred_at` (source UTC) and `collected_at` (server UTC). Missing telemetry is recorded explicitly as a blind spot (inspired by `vigil/core/response/step_confidence.py:24-27`), lowering confidence rather than fabricating links.
9. **How will secrets be redacted?**
   **Decision:** Global pre-storage `RedactionFilter` (inspired by `nightmend/backend/app/core/log_redaction.py:21-74`) scrubbing Bearer tokens, API keys, passwords, and PII **before** writing to Redis/PostgreSQL or sending to LLMs.
10. **How will tenant isolation be enforced?**
    **Decision:** Every table includes `tenant_id`; FastAPI dependencies enforce `tenant_id` scoping on all queries (avoiding `sentry-loop`'s `DisclosureBanner.tsx:27` single-tenant flaw).
11. **How will a malicious or incorrect AI-generated patch be contained?**
    **Decision:** Remediator outputs a patch diff applied only inside an ephemeral, `--network=none`, non-root Docker sandbox; production code is never touched without human PR approval.
12. **How will the verifier prevent test tampering?**
    **Decision:** Immutable test specifications and replay probes are bind-mounted `:ro` from the host, and the verifier checks `git diff --name-only` to reject any patch that edits test files or policy configs.
13. **How will the sandbox avoid accessing host resources?**
    **Decision:** Dedicated `sandbox-runner` service holds the Docker socket; target container has no Docker socket, `--privileged=false`, `--cap-drop=ALL`, `--security-opt=no-new-privileges:true`, CPU/RAM/PID limits, and no host secret mounts.
14. **How will a successful repair be independently demonstrated?**
    **Decision:** Before-and-after replay: unpatched sandbox reproduces HTTP 500/attack; patched sandbox resolves the failure, passes legitimate ERP workflows, blocks security probes, and passes regression tests.
15. **What happens when telemetry is missing?**
    **Decision:** Investigator flags `blind_spots`, caps confidence below auto-remediation threshold, and escalates to human review.
16. **What happens when LLM API calls fail?**
    **Decision:** Bounded retries with exponential backoff (`tenacity`); if exhausted, incident transitions to `MANUAL_REVIEW_REQUIRED` while the deterministic Security Guard continues operating unaffected.
17. **What happens when a fix has partial success?**
    **Decision:** Any failed check in the 10-point Verifier marks `verification_runs.passed = false`, blocks Draft PR creation, and feeds the exact failure trace back for up to `MAX_PATCH_ATTEMPTS=2` before escalating to a human.
18. **How will incident memory distinguish verified from unverified outcomes?**
    **Decision:** `pgvector` memory entries store `verification_status` (`VERIFIED_FIXED`, `REJECTED`, `UNVERIFIED`). Only `VERIFIED_FIXED` outcomes may be cited as precedent (`vigil` pattern).
19. **What minimum capabilities are essential for the hackathon?**
    **Decision:** Synthetic College ERP + Telemetry Ingest + 11-table Postgres Evidence Graph + Deterministic IDOR/Tool Guard + LangGraph Investigator + Hardened Docker Sandbox + 10-Point Verifier + Draft PR + Next.js Approval UI.
20. **What should deliberately be postponed?**
    **Decision:** Kubernetes/Kind orchestration, Kafka, Neo4j, Linux eBPF (`casa`), Prometheus/Grafana, gVisor (`runsc`), and multi-framework external connectors (Jira/Datadog/PagerDuty).
