# Research Correction Changelog (V1 → V2)

Every material correction made between `CausalShield_Research_Reports/` (V1) and `CausalShield_Research_Reports_V2/` (V2):

1. **Testing Status & Progress (`RESEARCH_PROGRESS_V2.md`, `09_TESTING_AND_BENCHMARK_ANALYSIS_V2.md`, `18_EXECUTION_AND_VERIFICATION_LOG_V2.md`):**
   - V1 `RESEARCH_PROGRESS.md` marked all testing phases complete despite unexecuted test suites. V2 marks testing as `TEST INVENTORY COMPLETE` and execution as `EXECUTION BLOCKED / TEST EXECUTION PARTIAL`, with a 10-activity breakdown.
2. **Exact Test File Counts Corrected (`02_REPOSITORY_INVENTORY_V2.md`, `09_TESTING_AND_BENCHMARK_ANALYSIS_V2.md`):**
   - `NightWarden`: `40+` → **89** `*.test.ts` files.
   - `casa`: `13` → **19** `*_test.go` files.
   - `sentry-loop`: clarified `test_single_case.py` is an eval script; **0** unit/integration tests.
   - `vigil`: clarified **17** `test_*.py` out of **49** `.py` files in `tests/` (62 total files).
   - `SREGym`: clarified **309** `test_*.py` out of 366 total files in `tests/`.
   - `RunbookHermes`: clarified **709** `test_*.py` + **28** `*.test.ts` upstream, **0** `*runbook*` unit tests in `tests/`.
3. **Feature & Verification Matrix Split (`11_FEATURE_COMPARISON_MATRIX_V2.csv`):**
   - Split V1's single `Independent verification` column into 5 distinct dimensions: **Audit Integrity**, **Security Enforcement**, **Incident Recovery**, **Functional Workflows**, and **Code Patch Regression** (`oktsec/internal/audit/chain.go:63` `VerifyChain` is now `VERIFIED YES` for Audit Integrity and `NOT APPLICABLE` for Recovery/Code Patch).
   - Replaced `YES` with `VERIFIED YES`, `PARTIAL`, `NO`, `UNKNOWN`, `NOT APPLICABLE` with `repo/path:lines` citations.
4. **Evidence Graph & Latency Claim Corrected (`07_EVIDENCE_GRAPH_RESEARCH_V2.md`):**
   - Removed V1's unbenchmarked `<5 ms` 8-hop PostgreSQL CTE claim; replaced with a concrete benchmark plan (10/100/500/1000 nodes, varying depths, indexed vs unindexed).
   - Added 11-table PostgreSQL schema and mandatory epistemic status tags (`DIRECTLY_OBSERVED`, `DETERMINISTICALLY_DERIVED`, `MODEL_INFERRED`, `UNVERIFIED_HYPOTHESIS`) so temporal correlation never auto-labels `caused`.
5. **Security & Verifier Decoupled from LLM (`06`, `08`, `14`):**
   - Moved Security Guard and 10-point Independent Verifier explicitly outside LLM control; added `:ro` immutable test specs and `git diff` tamper checks.
6. **Sandbox Hardened (`08_AUTOMATED_REMEDIATION_ANALYSIS_V2.md`, `14_CAUSALSHIELD_PROPOSED_ARCHITECTURE_V2.md`):**
   - Replaced API-mounted Docker socket with a dedicated `sandbox-runner` service, `--network=none`, `--cap-drop=ALL`, non-root, CPU/memory/PID caps, and zero production credentials; evaluated Rootless Docker and gVisor (`runsc`) and deferred gVisor for hackathon feasibility.
7. **Originality Claims Scoped & Hackathon MVP Reduced (`13`, `15`, `16`):**
   - Removed global uniqueness phrasing; scoped claims strictly to the 9 audited repositories.
   - Reduced MVP target to **one synthetic College ERP** with 4 mandatory demo scenarios; deferred Kubernetes, Kafka, Neo4j, eBPF, and Prometheus/Grafana.
8. **Full Commit SHAs & Legal Reuse Tiers Added (`10`, `17`):**
   - Recorded 40-char SHAs, `NightWarden/NOTICE:1-19`, and 5-tier reuse classification with non-legal-advice disclaimer.
