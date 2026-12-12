# CAUSALSHIELD AI — COMPLETE MANUAL TEST REPORT

**Product:** CAUSALSHIELD AI (*Autonomous Intelligence. Verified Recovery. Human Control.*)
**Target Application:** `C:\Projects\CausalShield Ai\CausalShield-App` (`http://127.0.0.1:3001`)
**Member A Reference Repository:** `C:\Projects\CausalShield Ai\CausalShield_Research\CausalShield_Research\causalshield-oncall` (`member-a/stage0-baseline @ 4439afc`)
**Environment:** Windows 11, Node `v24.22.3`, npm `11.19.1`

---

## 1. Executive Summary

| Check Category | Scope | Result | Notes |
|---|---|---|---|
| **Automated Suite (Member B)** | `CausalShield-App` | **PASS** | `npm run typecheck` (exit `0`), `npm test` (`9` test files, `79/79` tests passed, `0` skipped), `npm run build` (`26` routes including `/manifest.webmanifest`, exit `0`) |
| **Automated Suite (Member A)** | `causalshield-oncall` | **PASS** | `npm run typecheck` (exit `0`), `GEMINI_API_KEY="" npm test` (`13` test files, `94/94` tests passed, `0` skipped) |
| **Protected Fixture Integrity** | `demo/config.production.json` & `demo/config.preview.json` | **PASS** | Pre-test and post-test SHA-256 hashes identical |
| **Browser E2E Run 1 (Approval Path)** | 10-Node Live Gemini + Approval + Report | **PASS** | `INC-52F820` -> `PROP-D6908AB3` -> `CAND-BF351D49` -> `VER-DDD900D4` (`9/9`) -> `APR-A10749A6` (`APPROVED`) -> `RPT-168CDC89` -> `Reset Demo` |
| **Browser E2E Run 2 (Rejection + Responsive)** | 10-Node Live Gemini + Rejection + 5 Viewports | **PASS (with 1 minor UX note)** | `INC-C7AF5F` -> initial `INVALID_MODEL_RESPONSE` -> `Retry Investigation` succeeded (`8599ms`) -> `PROP-A80BC77A` -> `VER-78BB31EF` (`9/9`) -> `APR-09BBF901` (`REJECTED`) -> `RPT-D80E8F6C`; `0` overflowing controls across 5 viewports, though canvas nodes clip inside pannable container at `92%` zoom on narrow viewports |
| **Browser Console Errors** | All steps on `/` and `/store` | **PASS (`0` errors)** | Only the intentional `POST /api/demo/customer/checkout -> HTTP 500` network failure occurred during fault injection |

---

## 2. Protected Fixture Integrity Verification

| File | Pre-Test SHA-256 | Post-Test SHA-256 | Match |
|---|---|---|---|
| `demo/config.production.json` | `C71714A0905300EBD2EB3311991F87573720FA212708A0205630E545179984D4` | `C71714A0905300EBD2EB3311991F87573720FA212708A0205630E545179984D4` | **YES** |
| `demo/config.preview.json` | `0E517301DFEAD3AEC454C6F7AC41CC1F1AEF74E5673B2CD5A61FF54EF98F9CE7` | `0E517301DFEAD3AEC454C6F7AC41CC1F1AEF74E5673B2CD5A61FF54EF98F9CE7` | **YES** |

---

## 3. Manual Browser E2E Run 1 — Full Approval & Reporting Flow

**Browser Subagent:** `e5e0a5eb-c864-441a-b1cb-5d07adb8e229` (`visited_origins: http://127.0.0.1:3001`, `blocked_origins: none`)
**Screenshot:** [run1_final_step_32.png](file:///C:/Projects/CausalShield%20Ai/CAUSALSHIELD_FINAL_QA_REPORTS/screenshots/run1_final_step_32.png)

1. **Initial Dashboard & System Diagnostics (`/`):**
   - Verified clean `IDLE` state before testing.
   - Opened `System Diagnostics`: confirmed `API Key Configured: YES`, `Runtime Environment Verified: YES`, auth header `x-goog-api-key`, model `gemini-3-flash-preview`, `0` secrets exposed in UI.
2. **DemoStore Normal & Faulty Checkout (`/store`):**
   - Normal mode (`v1`): `POST /api/demo/customer/checkout` returned **HTTP 200** (`chk_preview_verified`, `req_eae3b56e`, `evt_c726c3c4`).
   - Switched to `configuration_mismatch` (`v2`): `POST /api/demo/customer/checkout` returned **HTTP 500** (`req_1a534a9e`, `evt_19924be5`, **`INC-52F820`**).
3. **Security Gateway Controls (`NODE 03`):**
   - Clicked `"Test Allowed Evidence Read"` and `"Test Blocked Action"`: counters incremented `Allowed: 14 -> 15`, `Denied: 2 -> 3`, `Audit: 16 -> 18` (and subsequently `Allowed: 20 -> 23`, `Denied: 3`, `Audit: 23 -> 26` across investigation and remediation).
4. **Live Gemini Investigation (`NODE 04`–`NODE 06`):**
   - Clicked `Start Investigation` once.
   - `NODE 04`: `COMPLETED` (`gemini-api`, `gemini-3-flash-preview`, **`9283ms`**, `Steps Used: 2`, `Sources Examined: 5`, `Hypotheses: 1`).
   - `NODE 05`: `COMPLETED` (`SUPPORTED`, `HYP-1: Configuration Key Mismatch (Plural vs Singular)`).
   - `NODE 06`: `COMPLETED` (`VALIDATED EVIDENCE GRAPH`, `5` nodes, `7` edges).
5. **Typed Remediation (`NODE 07`):**
   - Generated `PROP-D6908AB3` (`ALLOWED`, `AUDIT-3A00E1DC`), `CAND-BF351D49`, `PAYMENT_API_URL -> PAYMENTS_API_URL`.
   - Baseline SHA-256 prefix: `883e0584f792a251…`; Candidate SHA-256 prefix: `f9168d54b6a91d76…`.
6. **Independent Verification (`NODE 08`):**
   - Executed `VER-DDD900D4`: **`PASS`** (**`9/9`** checks `V01`–`V09`).
7. **Human Approval (`NODE 09`):**
   - Submitted approval with note `"QA Run 1 approved after 9/9 verification"`: `APR-A10749A6`, `APPROVED` (`agent-reviewer-demo`), status `VERIFIED AND HUMAN-APPROVED — NOT DEPLOYED`.
8. **Incident Report & Reset (`NODE 10`):**
   - Generated `RPT-168CDC89`; downloaded `INC-52F820-RPT-168CDC89.json`; verified `/api/incidents/INC-52F820/report?format=html` returned **HTTP 200**.
   - Clicked `Reset Demo` -> returned to clean `IDLE` state with `0` console errors.

---

## 4. Manual Browser E2E Run 2 — Human Rejection, Retry Recovery & Responsive QA

**Browser Subagent:** `b0d40a1f-4ad5-4767-b9c4-871155a329db` (`visited_origins: http://127.0.0.1:3001`, `blocked_origins: none`)
**Screenshot:** [run2_final_step_34.png](file:///C:/Projects/CausalShield%20Ai/CAUSALSHIELD_FINAL_QA_REPORTS/screenshots/run2_final_step_34.png)

1. **Incident Creation (`/store`):**
   - Normal checkout (`v1`): **HTTP 200** (`req_eeefc30c`, `evt_c8bd56ba`).
   - Configuration mismatch (`v2`): **HTTP 500** (`req_7a6eb12c`, `evt_65a2c5e3`, **`INC-C7AF5F`**).
2. **Live Gemini Investigation & Retry Recovery:**
   - First `Start Investigation` click ran `2` steps in **`13132ms`** and failed cleanly with `NODE 04 FAILED` (`INVALID_MODEL_RESPONSE`: `"Model returned malformed JSON."`), `NODE 05 PENDING`, `NODE 06 PARTIAL` (`4` nodes, `2` edges).
   - Clicked `Retry Investigation`: succeeded on live Gemini (`Steps Used: 1`, **`8599ms`**) -> `NODE 04 COMPLETED`, `NODE 05 COMPLETED` (`SUPPORTED`, `Hypotheses: 1`), `NODE 06 COMPLETED` (`4` nodes, `6` edges).
3. **Remediation, Verification & Human Rejection (`NODE 07`–`NODE 10`):**
   - `NODE 07`: `PROP-A80BC77A`, `CAND-43EF2BD1`, `ALLOWED` (`AUDIT-53164D79`), baseline `883e0584f792a251…`, candidate `f9168d54b6a91d76…`.
   - `NODE 08`: `VER-78BB31EF`, `PASS` (**`9/9`** checks `V01`–`V09`).
   - `NODE 09`: Entered `"QA Run 2 rejected to verify human rejection and non-deployment path"`, clicked `REJECT PROPOSAL` -> `APR-09BBF901`, `REJECTED` (`agent-reviewer-demo`), `NODE 09` `BLOCKED`, `REJECTED — NO RELEASE`.
   - `NODE 10`: `RPT-D80E8F6C`; UI and `/api/incidents/INC-C7AF5F/report?format=html` both recorded `Human Decision: REJECTED (agent-reviewer-demo)` and `NOT DEPLOYED — MANUAL RELEASE REQUIRED`.
   - `Reset Demo` -> returned to clean `IDLE` state (`0` events, all 10 nodes `PENDING`, `Start Investigation` disabled).
4. **Responsive Viewport Check:**

| Route | Viewport | Overflowing Controls | Overlapping Pairs | Observations |
|---|---|---|---|---|
| `/` | `1920x1080` | `0` | `0` | Full 10-node graph, details panel, and log fit cleanly (`1920px`) |
| `/` | `1366x768` | `0` | `0` | Header/toolbar fit on single rows; `NODE 04`/`05` clip at default `92%` zoom beside details panel |
| `/` | `1280x720` | `0` | `0` | Header/toolbar fit cleanly; `NODE 04`/`05` clip at default `92%` zoom beside details panel |
| `/` | `768x1024` | `0` | `0` | Header/toolbar wrap into 2 rows, details panel stacks below; `NODE 03`/`06` clip inside canvas at `92%` zoom |
| `/` | `375x812` | `0` | `0` | Header (`208.6px`) and toolbar (`138px`) wrap cleanly with no page horizontal overflow; canvas nodes clip inside pannable container at `92%` zoom |
| `/store` | `375x812` | `0` | `0` | Clean vertical stacking (`360px` width) |
