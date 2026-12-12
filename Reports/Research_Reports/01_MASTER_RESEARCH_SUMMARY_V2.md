# 01 — Master Research Summary (V2 — Corrected & Validated)

**Date:** 2026-12-10  
**Scope:** Second-stage technical validation and correction of V1 research across all 9 repositories in `CausalShield_Research/`, grounded in verified commit SHAs and source-file line references.

---

## Key Corrections Made in V2

1. **Testing Status Corrected:** V1 `RESEARCH_PROGRESS.md` marked all testing phases complete even though most test suites were never executed on this unprovisioned Windows host (`go` and `docker` not installed, `node_modules` absent, `GroundMesh` pytest failed collection with exit code 2). V2 separates **Test Inventory** (`TEST INVENTORY COMPLETE`) from **Test Execution** (`EXECUTION BLOCKED` / `TEST FAILED` / `TEST EXECUTION PARTIAL`).
2. **Feature & Verification Matrix Split:** V1 conflated audit hash-chain verification (`oktsec/internal/audit/chain.go:63-80`) with incident-recovery and code-patch verification. V2 splits verification into 5 dimensions: Audit Integrity, Security Enforcement, Incident Recovery, Functional Verification, and Code Patch Verification.
3. **Test File Counts Corrected:** Exact counts re-verified against filesystem: `NightWarden` has **89** `*.test.ts` files (V1 said 40+); `casa` has **19** `*_test.go` files (V1 said 13); `sentry-loop` has **0** unit/integration tests (`test_single_case.py` is an eval script); `vigil` has **49** `.py` files in `tests/` (**17** `test_*.py`); `SREGym` has **309** `test_*.py` files; `RunbookHermes` has **709** `test_*.py` + **28** `*.test.ts` (0 `*runbook*` unit tests in `tests/`).
4. **Unsupported Originality & Latency Claims Removed:** Removed V1's unbenchmarked `<5 ms` 8-hop PostgreSQL CTE claim (`07_EVIDENCE_GRAPH_RESEARCH.md`) and replaced global uniqueness phrasing with precise 9-repo scope.
5. **Scope Tightened for Hackathon Feasibility:** Reduced MVP target to **one synthetic College ERP** with 4 deterministic end-to-end demonstration scenarios, deferring Kubernetes, Kafka, Neo4j, and eBPF.

---

## Executive Conclusions

Across the 9 repositories investigated, **no complete implementation** was identified that connects **application reliability RCA**, **inline deterministic AI-agent security**, **cross-layer causal evidence graphs** (`User Request → AI Agent → Tool Call → API → DB → Application Error → Deployment Change`), and **isolated incident replay + independent deterministic verification + draft PRs**.

- **Strongest Sandboxed Code-Repair & Evidence-Citation Reference:** `NightWarden` (`ce1b7838`, **AGPL-3.0** — study and independently reimplement only; do not copy code).
- **Strongest AI-Agent Security & Tamper-Evident Audit Reference:** `oktsec` (`50e2666`, **Apache-2.0**).
- **Strongest Autonomy Governance, Deterministic Confidence & Auth Reference:** `vigil` (`8899c26b`, **Apache-2.0**).
- **Strongest Benchmark & Independent Oracle Reference:** `SREGym` (`ffb0a1dc`, **MIT**; `SREGym-applications` submodule uninitialized).
- **Strongest Runbook Policy & Evidence-Graph Prototype:** `RunbookHermes` (`7fd2b9a`, **MIT**).
- **Strongest Infra Runbook Safety & Log Redaction Reference:** `nightmend` (`8fd51de`, **Apache-2.0**).
- **Strongest Before/After HTTP Verification Pattern:** `GroundMesh-On-Call` (`0ab2a43`, **Apache-2.0**).
- **Restricted / Non-Reusable Codebases:** `casa` (`9014b3f`, **NO LICENSE**) and `sentry-loop` (`f773be7`, **NO LICENSE**).
