# CausalShield AI — 3-Minute Hackathon Demo Script

## Primary Live Demo Sequence

### 0:00–0:25 — Problem & Vision
- **Say:** "When a config typo breaks production checkout, generic AI agents either guess root causes or run unsafe shell/write commands. **CausalShield AI** enforces a security-gated, evidence-grounded, hash-verified pipeline where a human always stays in control."
- **Show:** `http://127.0.0.1:3001/` (Live Operations 10-node workflow canvas).

### 0:25–0:50 — Normal & Faulty Checkout (`/store`)
- **Click:** Top nav **DemoStore** (`/store`).
- **Click:** **Mock Payment** in Normal mode -> **Judges see:** `HTTP 200` (`Pre-Fault Observation` captured).
- **Click:** Developer Fault Selector -> **Configuration Mismatch (HTTP 500)** -> **Mock Payment** -> **Judges see:** `HTTP 500`, `PAYMENTS_API_URL is not configured`, and a deduplicated Incident ID (`INC-...`).

### 0:50–1:20 — Incident Detection & Gemini Investigation
- **Click:** Return to **Live Operations** (`/`) -> **Start Investigation**.
- **Judges see:** `NODE 01` (`COMPLETED`), `NODE 02` (`EVIDENCE COLLECTION`), `NODE 04` (`AI INVESTIGATION` calling Gemini with strict Zod schema).

### 1:20–1:45 — Evidence Graph & Security Gateway
- **Click:** `NODE 03 (SECURITY GATEWAY)` -> show `ALLOWED` evidence reads, `DENIED` blocked actions (handler never invoked), and redacted audit records.
- **Click:** `NODE 06 (EVIDENCE GRAPH)` -> show `VALIDATED EVIDENCE GRAPH` (or `PARTIAL EVIDENCE — INVESTIGATION NOT COMPLETED` if Gemini is unavailable).

### 1:45–2:15 — Typed Remediation & Disposable Candidate
- **Click:** `NODE 07 (REMEDIATION)` -> **Generate Remediation Proposal**.
- **Judges see:** Strict policy-approved `RENAME_CONFIGURATION_KEY` (`PAYMENT_API_URL` -> `PAYMENTS_API_URL`) written only to a disposable candidate in `incident-data/` with SHA-256 digests. Original `demo/config.production.json` and `demo/config.preview.json` remain untouched.

### 2:15–2:35 — Independent Verification
- **Click:** `NODE 08 (INDEPENDENT VERIFICATION)` -> **Run Independent Verification**.
- **Judges see:** Original baseline still returns `HTTP 500`; corrected disposable candidate returns `HTTP 200`; `PASS` verdict with candidate SHA-256 hash.

### 2:35–2:50 — Human Approval or Rejection
- **Click:** `NODE 09 (HUMAN APPROVAL)` -> check confirmation -> **Approve Verified Proposal** (or **Reject Proposal**).
- **Judges see:** Hash-bound `APPROVED` / `REJECTED` audit record; deployment remains manual.

### 2:50–3:00 — Incident Report & Conclusion
- **Click:** `NODE 10 (INCIDENT REPORT)` -> **Generate Report** -> **Download JSON** / **Print / View HTML Report**.
- **Conclude:** "Every step is audited, evidence-backed, independently verified, and human-approved."

---

## Backup Demo Sequence (When Live Gemini Is Unavailable)

> **IMPORTANT:** Clearly state to judges that the backup sequence uses **labelled synthetic test fixtures (`TEST FIXTURE — NOT A LIVE GOOGLE RESPONSE`)**, never a live Google Gemini response.

1. Open **System Diagnostics** to show real server-side error classification (`QUOTA_EXHAUSTED`, `AUTHENTICATION_FAILED`, or `BILLING_RESTRICTED`), retry lock (`Retry Permitted: No`), and `NODE 06` honest `PARTIAL EVIDENCE — INVESTIGATION NOT COMPLETED` state.
2. On loopback development mode (`127.0.0.1`), activate the isolated dev/test stub (`POST /api/demo/provider-stub` with `rate_limit_429` -> wait 5s cooldown -> `recovered_supported`) to demonstrate:
   - Live cooldown countdown (`Cooldown (5s)…`) and retry lock.
   - Single-click recovery with `cachedEvidence` reuse (`+0` duplicate Security Gateway reads).
   - Downstream deterministic Phase 5 & Phase 6 automated proof (`npm test`).
3. Keep `stubMode` set back to `"live"` after the demonstration.
