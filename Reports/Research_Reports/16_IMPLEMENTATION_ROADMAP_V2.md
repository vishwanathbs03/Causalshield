# 16 — Implementation Roadmap (V2 — Scoped to College ERP MVP)

1. **Phase A — Foundation & Synthetic College ERP:** Build College ERP (login, attendance, grades, fee payment, AI assistant) + FastAPI ingest + Redis Streams + PostgreSQL 16 (11-table schema) + global secret redaction + Next.js dashboard. *Acceptance:* Redacted OTel/log events visible in UI.
2. **Phase B — Deterministic Security Guard:** Inline `POST /guard/tool-call` enforcing RBAC/ABAC (`session.student_id == target.student_id`), parameter validation, rate limits, and SHA-256 hash-chained audit log. *Acceptance:* Scenario 2 blocked (`403`) even under prompt injection.
3. **Phase C — Evidence Graph & LangGraph Investigator:** Correlator populating `evidence_nodes`/`evidence_edges` with epistemic tags (`DIRECTLY_OBSERVED` vs `MODEL_INFERRED`) + LangGraph investigator citing `eID`s + falsification step. *Acceptance:* Scenario 1 RCA cites real DB/commit evidence.
4. **Phase D — Hardened Sandbox & 10-Point Independent Verifier:** Dedicated `sandbox-runner` (`--network=none`, `--cap-drop=ALL`, non-root, `:ro` tests) + deterministic `pytest` verifier + `git diff` tamper check. *Acceptance:* Scenario 3 rejected with exact failing test; Scenario 4 passes all 10 checks.
5. **Phase E — Host GitHub Draft PR & Human Approval:** Host-side `git push` + `draft: true` PR + dashboard Approve/Reject gate. *Acceptance:* No merge without human click.
6. **Phase F — Controlled 12-Case Benchmark:** Run the 10–15 incident evaluation suite and record real metrics (Report 15).
