# 02 — Repository Inventory & Health Analysis (V2 — Verified)

All 9 repositories were verified present on disk in `c:\Projects\CausalShield Ai\CausalShield_Research\`. No extra repositories were found. `SREGym/SREGym-applications` is an uninitialized submodule (`-647cd5584632460c260019f85ab008b64a799ad3`, 0 files).

> **Exclusions:** `.git`, `node_modules`, `__pycache__`, `.venv`, `venv`, `dist`, and `build` excluded from source counts.

## 1. Verified Repository Inventory

| # | Repository | Full Commit SHA | Branch | Last Commit Date | Commits | Licence | Source Files | Size (MB) | Exact Test File Counts (`test_*.py` / `*.test.ts` / `*_test.go`) | Test Execution Status |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **NightWarden** | `ce1b78384f94bb44f07852d5cbaf2caa7a41896d` | `main` | 2026-11-23 | 665 | **AGPL-3.0** (`LICENSE`, `NOTICE`) | 600 | 3.44 | `0` / **`89`** / `0` | **EXECUTION BLOCKED** (no `node_modules`) |
| 2 | **RunbookHermes** | `7fd2b9a75cf4930491e9af46a93bf4e5b3f3871e` | `main` | 2026-05-18 | 5 | **MIT** (`LICENSE`) | 2,507 | 52.29 | **`709`** / **`28`** / `0` (0 `*runbook*` in `tests/`) | **EXECUTION BLOCKED** (not run; Python >=3.11 req) |
| 3 | **nightmend** | `8fd51de4650e98685f74596c5672de30025601d4` | `main` | 2026-06-30 | 444 | **Apache-2.0** (`LICENSE`) | 603 | 5.54 | **`61`** / `0` / `0` | **EXECUTION BLOCKED** (no Docker/PG/Redis/venv) |
| 4 | **oktsec** | `50e2666a60e49cfad3239333b1a5c97f88a02afa` | `main` | 2026-06-12 | 264 | **Apache-2.0** (`LICENSE`) | 538 | 7.69 | **`3`** / `0` / **`186`** | **EXECUTION BLOCKED** (`go` not installed) |
| 5 | **vigil** | `8899c26b22078fdd4f019b72bf50ac63a3b3517b` | `main` | 2026-12-10 | 2,950 | **Apache-2.0** (`LICENSE`) | 2,867 | 27.70 | **`17`** (`49` `.py` in `tests/`) / `0` / `0` | **EXECUTION BLOCKED** (no Docker/PG/Redis/venv) |
| 6 | **SREGym** | `ffb0a1dcf2f0f8b57a3172d70c2cb0e730fd2159` | `main` | 2026-12-09 | 2,581 | **MIT** (`LICENSE.txt`) | 1,702 | 13.70 | **`309`** / `0` / `0` | **EXECUTION BLOCKED** (Python >=3.12 + K8s/Docker req) |
| 7 | **casa** | `9014b3fd6487d54d67286926d5c8de1bd2524371` | `main` | 2026-06-29 | 115 | **NO LICENSE** (`ebpf/probes/main.c:5` GPL for kernel verifier only) | 92 | 2.41 | `0` / `0` / **`19`** | **EXECUTION BLOCKED** (`go` not installed + Linux eBPF req) |
| 8 | **sentry-loop** | `f773be7663cc5f16ea06fb8f29052d35ca46a1f2` | `main` | 2026-09-23 | 139 | **NO LICENSE** | 151 | 3.32 | **`1`** eval script (`test_single_case.py`); `0` unit tests | **NOT VERIFIED** (0 unit tests; manual evals only) |
| 9 | **GroundMesh-On-Call** | `0ab2a43758ba2e86407f358f9d8a7ec7017c2cc7` | `main` | 2026-08-18 | 28 | **Apache-2.0** (`LICENSE`) | 79 | 19.58 | **`1`** (`test_scaffold.py`) / **`1`** (`demo.test.ts`) / `0` | **TEST FAILED** (`pytest` exit 2) / **BLOCKED** (`vitest` no `node_modules`) |
