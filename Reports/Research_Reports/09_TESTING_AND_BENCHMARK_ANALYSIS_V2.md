# 09 — Testing, Benchmarks & Implementation Quality (V2 — Corrected)

## 1. Strict Status Terminology

V2 strictly separates **inventory** from **execution** using these statuses:
- `SOURCE REVIEW COMPLETE` — Source code and test files inspected.
- `TEST INVENTORY COMPLETE` — Exact test files counted and categorized.
- `TEST EXECUTION PARTIAL` — Some commands ran; others blocked.
- `EXECUTION BLOCKED` — Required runtime (`go`, `docker`, `node_modules`, DBs, Linux eBPF) unavailable on host.
- `TEST FAILED` — Executed command exited non-zero.
- `TEST PASSED` — Executed command passed.
- `NOT VERIFIED` — No unit/integration test suite exists.

## 2. Per-Repository Testing & Quality Matrix

| Repository | Commit SHA | Source Review | Test Inventory (Exact Counts) | Test Execution Status | Observed Limitation / Evidence |
|---|---|---|---|---|---|
| **oktsec** | `50e2666` | `SOURCE REVIEW COMPLETE` | `TEST INVENTORY COMPLETE`: **186** `*_test.go`, **3** `test_*.py`, `cmd/bench`, `cmd/ipi-bench` | `EXECUTION BLOCKED` | `go` toolchain not installed on Windows host. |
| **SREGym** | `ffb0a1d` | `SOURCE REVIEW COMPLETE` | `TEST INVENTORY COMPLETE`: **309** `test_*.py` (366 files in `tests/`) | `EXECUTION BLOCKED` | Requires Python `>=3.12` (`pyproject.toml:3`), Docker, Kind/K8s. |
| **NightWarden** | `ce1b783` | `SOURCE REVIEW COMPLETE` | `TEST INVENTORY COMPLETE`: **89** `*.test.ts` (Vitest) | `EXECUTION BLOCKED` | `node_modules` absent in fresh clone (`Rule 3`). |
| **nightmend** | `8fd51de` | `SOURCE REVIEW COMPLETE` | `TEST INVENTORY COMPLETE`: **61** `test_*.py` (backend + agent) | `EXECUTION BLOCKED` | No Postgres/Redis/venv provisioned. |
| **vigil** | `8899c26` | `SOURCE REVIEW COMPLETE` | `TEST INVENTORY COMPLETE`: **17** `test_*.py` (**49** `.py` in `tests/`) | `EXECUTION BLOCKED` | No Postgres/Redis/venv provisioned. |
| **RunbookHermes** | `7fd2b9a` | `SOURCE REVIEW COMPLETE` | `TEST INVENTORY COMPLETE`: **709** `test_*.py` + **28** `*.test.ts` (upstream); **0** `*runbook*` unit tests in `tests/` | `EXECUTION BLOCKED` | Requires Python `>=3.11` (`pyproject.toml:10`); upstream CI archived. |
| **casa** | `9014b3f` | `SOURCE REVIEW COMPLETE` | `TEST INVENTORY COMPLETE`: **19** `*_test.go` + `evaluation/*.sh` | `EXECUTION BLOCKED` | `go` not installed; Linux kernel eBPF ringbuf required. |
| **GroundMesh** | `0ab2a43` | `SOURCE REVIEW COMPLETE` | `TEST INVENTORY COMPLETE`: **1** `demo.test.ts` (5 tests), **1** `test_scaffold.py`, **1** stale `rendered-html.test.mjs` | `TEST FAILED` (`pytest`) / `EXECUTION BLOCKED` (`vitest`) | `pytest` failed collection (exit 2: `pytest_asyncio 0.23.3` vs `pytest 8.4.2`); `node_modules` absent. |
| **sentry-loop** | `f773be7` | `SOURCE REVIEW COMPLETE` | `TEST INVENTORY COMPLETE`: **0** unit/integration tests (`test_single_case.py` is an eval script) | `NOT VERIFIED` | No automated test suite or CI; `evals/judge_results_v3.json` is author-recorded only. |
