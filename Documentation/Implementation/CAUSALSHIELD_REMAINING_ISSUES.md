# CAUSALSHIELD AI — REMAINING ISSUES & LIMITATIONS

**Canonical Application:** `C:\Projects\CausalShield Ai\CausalShield-App`

---

## 1. Documented Limitations & Remaining Items

1. **External Gemini Quota / Rate Limits:**
   - Live Gemini calls depend on the configured `GEMINI_API_KEY` project quota (`gemini-3-flash-preview`). During this integration run, offline tests (`86/86` passing) were used to avoid consuming live quota, while prior live QA already verified both `9283ms` / `8599ms` live runs and `INVALID_MODEL_RESPONSE` retry recovery.
2. **Audit Persistence Across Legacy Files:**
   - If an older `incident-data/security-audit.json` file from before hash-chaining exists on disk, `verifyAuditChain()` checks hash-chained entries (`seq`, `prevHash`, `entryHash`). Calling `POST /api/incidents/reset` or starting with a fresh `incident-data/` directory yields a clean `EMPTY` / `VALID_COMPLETE` chain.
3. **Production Dependency Vulnerabilities (`npm audit`):**
   - Prior audit noted `3` production dependency vulnerabilities (`next@16.2.6`, `postcss`, `sharp`) that were intentionally left untouched to preserve lockfile stability during integration.
4. **No `.git` Repository Inside `CausalShield-App`:**
   - `CausalShield-App` was originally copied without a `.git` folder (`HAS_GIT=False`), whereas `causalshield-oncall` is on Git branch `member-a/stage0-baseline` (`4439afc`). A pre-integration snapshot was saved to the scratch directory instead of initializing commits without explicit user authorization.
5. **Narrow-Viewport Canvas Clipping:**
   - At viewports `<=1366px`, the pannable 10-node workflow canvas clips outer right nodes at default `92%` zoom until panned or clicked via `Fit to screen` (`0` page-level horizontal overflow).

---

## 2. Recommended Next Actions

1. Initialize Git in `CausalShield-App` (when ready to commit) with `.env.local` and `incident-data/` ignored.
2. Configure `CAUSALSHIELD_OPERATOR_TOKEN` in `.env.local` for any shared or staging demonstration environment.
3. Evaluate `next` / `sharp` patch upgrades in a dedicated dependency maintenance pass after hackathon evaluation.
