# 15 — Originality, Scope & Evaluation Strategy (V2)

> **Scope Statement:** Across the 9 repositories investigated, no complete implementation was identified that unifies application reliability RCA, inline deterministic AI-agent security, cross-layer causal evidence graphs, and sandboxed incident replay with deterministic independent verification.

## 1. Reduced Hackathon MVP Scope: Synthetic College ERP
Instead of building generic multi-app connectors, the first build targets **one controlled synthetic College ERP** containing:
- Student login (session/JWT auth), Student attendance, Examination results, Fee payment, Student-support AI assistant, Restricted AI-agent tools, Backend APIs (FastAPI), and PostgreSQL database.

## 2. Four Mandatory Live Demonstration Scenarios
1. **Application Failure (Fee Payment HTTP 500):** Code/config bug breaks `/api/pay`. CausalShield correlates `HTTP 500 → Commit`, investigates with cited `eID`s, patches in sandbox, runs payment + login/attendance workflows, and opens a Draft PR.
2. **AI-Agent Security Violation (IDOR via Prompt Injection):** Student A asks the AI assistant for Student B's exam results. Deterministic Security Guard intercepts `get_exam_results(student_id=B)` against `session.student_id=A`, blocks (`403`), logs to hash-chained audit trail, and displays an incident report.
3. **Incorrect AI-Generated Fix (Rejected by Verifier):** Remediator proposes a patch that fixes `/api/pay` but breaks fee-waiver calculation or attendance. The deterministic Independent Verifier **rejects** it and shows the exact failing test on the dashboard.
4. **Successful Recovery & Human Approval:** Corrected patch passes failure replay, positive student workflows, security probes, regression suite, and diff-integrity check. Authorized human approves Draft PR before deployment.

---

## 3. Controlled Benchmark & Metric Formulas (10–15 Incident Dataset)
*(No target scores or simulated results are claimed prior to running experiments. Ground-truth specs live outside the AI agent's writable workspace.)*

- **Dataset (12 controlled cases):** 2 benign workflows, 2 code bugs, 2 config errors, 1 DB connection failure, 2 agent IDOR/permission violations, 1 prompt injection, 1 API misuse, 1 regression-causing patch test.
- **Formulas:**
  - `Incident Classification Accuracy = Correct_Classifications / Total_Cases`
  - `Root-Cause Accuracy = Cases_With_True_Root_Cause_Top1 / Total_Failure_Cases`
  - `Evidence Completeness = Observed_Causal_Hops_Captured / Ground_Truth_Hops`
  - `Unauthorised Action Blocking Rate = Blocked_Unauthorised_Calls / Total_Unauthorised_Calls`
  - `False-Positive Rate = Legitimate_Actions_Blocked / Total_Legitimate_Actions`
  - `Regression Detection Rate = Rejected_Broken_Patches / Total_Broken_Patches`
  - `MTTVF = Mean(t_signed_verification - t_incident_triggered)`
  - `System Metrics:` Peak CPU/RAM (`docker stats`), LLM tokens/incident, ingestion latency, graph query latency (see Report 07 benchmark plan), sandbox execution time.
