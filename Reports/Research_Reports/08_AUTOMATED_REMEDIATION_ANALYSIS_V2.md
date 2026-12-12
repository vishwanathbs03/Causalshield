# 08 — Automated Remediation, Sandboxing & Independent Verification (V2)

## 1. Hardened Sandbox Isolation Architecture

`NightWarden/docker-compose.yml:34` mounts `/var/run/docker.sock` directly into the API container; `GroundMesh` runs `hermes -z` unsandboxed in `process.cwd()`. Both are unacceptable for untrusted code or hostile inputs.

### CausalShield AI Hackathon Sandbox Design
1. **Separate Sandbox Runner Service:** Isolate Docker control in a dedicated `sandbox-runner` process; the LLM/investigator container **never** has `/var/run/docker.sock` or Docker CLI access.
2. **Zero Production Credentials:** Never mount `.env`, DB passwords, or GitHub tokens into the target sandbox container. Host-side `github_pr` service performs `git push` and Draft PR creation after verification.
3. **Container Hardening Flags:**
   - `--user 1000:1000` (non-root execution)
   - `--privileged=false`, `--cap-drop=ALL`, `--security-opt=no-new-privileges:true`
   - `--cpus=1.0`, `--memory=1g`, `--pids-limit=128`, hard wall-clock timeout (e.g., `120s`)
   - `--read-only` rootfs with `--tmpfs /tmp:rw,noexec,nosuid,size=128m` and writable `/workspace` copy only
   - `--network=none` during test execution (or `Internal: true` network + Tinyproxy allowlist only during dependency prep, following `NightWarden/apps/api/src/sandbox/proxy.ts:43-150` pattern)
4. **Immutable Test Specifications:** Mount the independent test harness and scenario replay probes as `:ro` (read-only) from a host-controlled directory outside the Remediator's workspace, and destroy the container immediately after collecting results.

### Isolation Technology Evaluation (Hackathon Feasibility)
- **Hardened Standard Docker (Selected for Hackathon):** Cross-platform (Windows/macOS/Linux Docker Desktop), zero extra kernel setup, enforces non-root, cap-drop, resource limits, read-only rootfs, and `--network=none`.
- **Rootless Docker (Recommended for Linux Prod):** Prevents root-equivalent daemon escalation at low overhead, but adds Windows/WSL2 setup friction for a hackathon laptop.
- **gVisor (`runsc`, used optionally by `NightWarden/apps/api/src/sandbox/docker.ts:79-99`):** Stronger syscall interception, but Linux-only and degrades I/O/test performance. **Defer** to post-hackathon Linux deployment.

---

## 2. Deterministic 10-Point Independent Verifier

The Verifier is a **deterministic test engine** (pytest + Playwright/httpx + `git diff` checker), **not** an LLM. An LLM may summarize failure logs, but **cannot** override a failed check or mark a fix verified.

1. **Reproduce:** Run failing/attack probe against unpatched sandbox → assert failure/vulnerability reproduces.
2. **Isolate & Patch:** Apply proposed patch to a fresh sandbox branch.
3. **Verify Resolution:** Re-run the exact failing/attack probe → assert fixed/blocked.
4. **Verify Legitimate Workflows:** Run positive College ERP tests (login, attendance, authorized grade view, valid payment).
5. **Verify Security:** Run negative security tests (Student A → Student B IDOR, prompt injection, SQLi).
6. **Run Regression Suite:** Execute target app's existing unit/integration tests.
7. **Check Diff Integrity:** Assert `git diff` touches only allowed app source paths and **does not** modify, delete, or weaken immutable test specs or security policies.
8. **Collect Evidence Independently:** Capture raw exit codes, stdout/stderr, HTTP statuses, and timestamps directly from the runner.
9. **Emit Machine-Readable Report:** Generate signed `VerificationRun` JSON (`passed: bool`, per-check breakdown).
10. **Human Gate:** Unlock Draft PR creation only when all 9 checks pass; human approval remains mandatory before merge.
