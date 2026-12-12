# CAUSALSHIELD AI — AI AND GEMINI TEST REPORT

**Target Application:** `C:\Projects\CausalShield Ai\CausalShield-App` (`http://127.0.0.1:3001`)
**Provider:** Google Gemini Developer API (`x-goog-api-key` authentication)
**Model:** `gemini-3-flash-preview`

---

## 1. Live Gemini Investigation Observations

During this QA audit, **two separate live Gemini investigations** were executed via `Start Investigation` on real synthetic incidents:

| Run | Incident ID | Attempt | Provider / Model | Elapsed Time | Outcome | Details Observed |
|---|---|---|---|---|---|---|
| **Run 1** | `INC-52F820` | Attempt 1 | `gemini-api` / `gemini-3-flash-preview` | **`9283ms`** | **`COMPLETED` (`SUPPORTED`)** | `Steps Used: 2`, `Sources Examined: 5`, `Hypotheses: 1` (`HYP-1: Configuration Key Mismatch (Plural vs Singular)`), Evidence Graph: `5` nodes, `7` edges |
| **Run 2** | `INC-C7AF5F` | Attempt 1 | `gemini-api` / `gemini-3-flash-preview` | **`13132ms`** | **`FAILED` (`INVALID_MODEL_RESPONSE`)** | `Steps Used: 2`; `"Model returned malformed JSON."`; `NODE 05` remained `PENDING`; `NODE 06` showed `PARTIAL` (`4` nodes, `2` edges) |
| **Run 2** | `INC-C7AF5F` | Attempt 2 (`Retry Investigation`) | `gemini-api` / `gemini-3-flash-preview` | **`8599ms`** | **`COMPLETED` (`SUPPORTED`)** | `Steps Used: 1`, `Hypotheses: 1`, Evidence Graph: `4` nodes, `6` edges |

---

## 2. Key AI Quality & Reliability Findings

1. **Genuine Live Model Execution:**
   - Both `INC-52F820` (`9283ms`) and `INC-C7AF5F` (`13132ms` fail + `8599ms` retry) executed against the live Google Gemini Developer API (`gemini-3-flash-preview`).
2. **Strict Schema Validation & Honest Failure State:**
   - On Run 2 Attempt 1, Gemini returned malformed JSON. CausalShield AI rejected the invalid response (`INVALID_MODEL_RESPONSE`), kept `NODE 05` `PENDING`, and accurately marked `NODE 06` as `PARTIAL` (`4` nodes, `2` edges) rather than fabricating a diagnosis.
3. **Clean Manual Retry Recovery:**
   - Clicking `Retry Investigation` after `INVALID_MODEL_RESPONSE` re-ran the bounded investigation and succeeded in `8599ms`, transitioning `NODE 04`, `NODE 05`, and `NODE 06` to `COMPLETED` (`VALIDATED EVIDENCE GRAPH`).
4. **Offline Unit Test Coverage:**
   - `CausalShield-App`: `79/79` Vitest tests passed (mocked/offline suites).
   - `causalshield-oncall`: `94/94` Vitest tests passed with `GEMINI_API_KEY=""`.
