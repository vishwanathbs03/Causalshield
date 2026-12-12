# CAUSALSHIELD AI — HACKATHON JUDGE EVALUATION REPORT

**Product:** CAUSALSHIELD AI (*Autonomous Intelligence. Verified Recovery. Human Control.*)
**Evaluated Build:** `C:\Projects\CausalShield Ai\CausalShield-App` (`http://127.0.0.1:3001`)

---

## 1. Judge Evaluation Criteria & Observed Evidence

| Criterion | Score / Rating | Evidence Observed During Live QA |
|---|---|---|
| **End-to-End Completeness (10-Node Workflow)** | **Strong** | All 10 nodes (`NODE 01`–`NODE 10`) executed end-to-end in both Approval (`INC-52F820`) and Rejection (`INC-C7AF5F`) runs. |
| **Real AI Grounding & Schema Safety** | **Strong** | Live `gemini-3-flash-preview` diagnosed the `PAYMENTS_API_URL` vs `PAYMENT_API_URL` mismatch (`9283ms` and `8599ms`), and strictly rejected malformed JSON (`INVALID_MODEL_RESPONSE`) before recovering on retry. |
| **Security & Guardrails** | **Strong** | Server-side enforcement blocked unauthorized fault toggles (`403`), disabled Hermes CLI (`403`), blocked prohibited tools (`403`), rejected client prompts (`400`), and enforced human-only release decisions (`NODE 09`). |
| **Independent Verification & Integrity** | **Strong** | Typed remediation (`PROP-D6908AB3`, `PROP-A80BC77A`) modified only disposable candidates (`CAND-BF351D49`, `CAND-43EF2BD1`) with SHA-256 baseline/candidate digests, verified `9/9` checks (`V01`–`V09`), and left protected fixtures untouched. |
| **Human Control & Auditability** | **Strong** | Both `APPROVED` (`APR-A10749A6`) and `REJECTED` (`APR-09BBF901`) paths are enforced and faithfully reflected in JSON/HTML incident reports (`RPT-168CDC89`, `RPT-D80E8F6C`). |
| **UI/UX & Responsiveness** | **Good (Minor Polish Note)** | Clean dark-navy Live Operations canvas, collapsible System Diagnostics, `0` console errors, `0` overflowing controls across 5 viewports (`1920x1080` down to `375x812`). On narrower viewports (`<=1366px`), workflow nodes clip inside the pannable canvas container at default `92%` zoom. |
| **Member A + Member B Integration** | **Needs Attention** | Member A (`causalshield-oncall`) and Member B (`CausalShield-App`) both pass their own test suites (`94/94` and `79/79`), but remain separate unmerged repositories. |

---

## 2. Judge Demo Reproducibility Checklist

1. Start `CausalShield-App` on `http://127.0.0.1:3001` with a valid `GEMINI_API_KEY` in `.env.local` (note: `envStatus` currently reports `MULTIPLE_KEY_SOURCES_FOUND`, though the active runtime key authenticates and generates cleanly).
2. Confirm clean `IDLE` state on `/` (`Reset Demo` if needed).
3. Open `/store`: run a Normal checkout (`HTTP 200`), switch to `configuration_mismatch`, and run a Faulty checkout (`HTTP 500`) to create an incident.
4. Return to `/`: optionally test `NODE 03` allowed/denied gateway buttons, then click `Start Investigation` once. (If Gemini returns `INVALID_MODEL_RESPONSE`, click `Retry Investigation`.)
5. Walk through `NODE 07` (Remediation Proposal), `NODE 08` (Independent Verification `9/9`), `NODE 09` (Human Approval or Rejection), and `NODE 10` (JSON/HTML Incident Report).
