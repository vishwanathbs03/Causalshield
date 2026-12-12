# 13 — Gaps & Defensible Innovation Opportunities (V2)

> **Scope Statement:** Across the nine repositories investigated, the research did not identify a complete implementation of the proposed cross-layer workflow connecting application reliability, AI-agent security, evidence-based causal investigation, and independently verified recovery. (This statement applies strictly to the 9 audited repositories and does not claim global uniqueness.)

## 1. Classification of Capabilities

- **Already Implemented in Investigated Repos:**
  - Inline agent proxy, MCP gateway, and hash-chained audit logs (`oktsec`).
  - Declarative autonomy ceilings and deterministic 7-factor confidence (`vigil`).
  - Sandbox Docker egress proxy and draft PR generation (`NightWarden`).
  - Global regex log redaction and circuit-breaker safety (`nightmend`).
- **Partially Implemented:**
  - Evidence graphs (`RunbookHermes` in-memory signal graph; `oktsec` agent/tool topology).
  - Incident recovery verification (`GroundMesh` 10x HTTP POST; `SREGym` K8s oracles).
- **Combined Differently & Proposed New Contributions by CausalShield AI:**
  1. **Cross-Layer Causal Evidence Graph with Epistemic Tagging:** Connecting `User Session → AI Agent → Tool Call → API → DB → App Error → Commit` in PostgreSQL while separating `DIRECTLY_OBSERVED` from `MODEL_INFERRED` edges.
  2. **Unified Reliability + AI-Agent Security Plane:** Correlating both operational failures (e.g., fee payment HTTP 500) and semantic agent security violations (e.g., Student A → Student B IDOR via prompt injection) under one deterministic policy and investigation engine.
  3. **Deterministic 10-Point Independent Verifier with Diff-Tamper Guard:** Rejecting AI-generated patches that fix the symptom but break legitimate workflows, weaken security, or modify immutable test specs.
- **Not Yet Validated:** End-to-end latency, false-positive rate, and patch acceptance rate on the controlled 10–15 incident benchmark (deferred to implementation + evaluation phase).
