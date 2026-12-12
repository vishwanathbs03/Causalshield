# 10 — Dependency & Licence Compatibility Report (V2 — Revalidated)

> **Disclaimer:** This technical licence audit is for engineering planning only and does **not** constitute definitive legal advice.

## 1. Licence Verification & Code Reuse Classification

| Repository | Licence & Notice Verification | Submodules / Headers / Notable Deps | Legal Reuse Classification | Practical Guidance for CausalShield AI |
|---|---|---|---|---|
| **oktsec** (`50e2666`) | **Apache-2.0** (`LICENSE:1-190`, `Copyright 2026 Gustavo Aragon`) | Clean Go module (`go.mod`); `garagon/aguara v0.14.5` (Apache-2.0) | **Potentially reusable with compliance** (Apache-2.0 attribution + `LICENSE` preservation) | Safe to study, independently reimplement, or adapt with attribution. |
| **vigil** (`8899c26`) | **Apache-2.0** (`LICENSE`) | Python + TS (`services/agent`); `bullmq` (MIT), `liteparse` (Apache-2.0), `webauthn` (BSD-3-Clause) | **Potentially reusable with compliance** (Apache-2.0) | Safe to study & reimplement `step_confidence` / `INTENT.md` patterns. |
| **nightmend** (`8fd51de`) | **Apache-2.0** (`LICENSE`) | Python + React (`antd` MIT, `fastmcp` Apache-2.0) | **Potentially reusable with compliance** (Apache-2.0) | Safe to study & reimplement `RedactionFilter` / `CircuitBreaker`. |
| **GroundMesh** (`0ab2a43`) | **Apache-2.0** (`LICENSE`, unedited appendix; `README.md:226` Copyright 2026 Shivansh Gupta) | Unused Cloudflare/Python starter remnants | **Potentially reusable with compliance** (Apache-2.0) | Safe to study `verifyOverHttp` pattern. |
| **RunbookHermes** (`7fd2b9a`) | **MIT** (`LICENSE`, Copyright 2025 Nous Research) | Fork of `hermes-agent`; `runbook_hermes/` overlay | **Potentially reusable with compliance** (MIT copyright + permission notice) | Safe to study & reimplement `rca_guard` / `execution` gates. |
| **SREGym** (`ffb0a1d`) | **MIT** (`LICENSE.txt`) | `SREGym-applications` submodule uninitialized (`-647cd55`); heavy K8s/Azure/Ansible deps | **Potentially reusable with compliance** (MIT) | Safe to study oracle & proxy patterns. |
| **NightWarden** (`ce1b783`) | **AGPL-3.0** (`LICENSE`, `NOTICE:1-19` Copyright 2026 Prabhat Mattoo) | Third-party Apache-2.0/MIT bundled via `pnpm` | **Safe to study & independently reimplement; Requires legal review** for any code reuse | **Do NOT copy code** into a non-AGPL project (triggers network-use copyleft). |
| **casa** (`9014b3f`) | **NO LICENSE** (`ebpf/probes/main.c:5` `GPL` is solely for Linux kernel eBPF verifier) | `cilium/ebpf` (MIT), `cel-go` (Apache-2.0) | **Safe to study; Requires permission** to copy/adapt | All rights reserved by default; do not copy code. |
| **sentry-loop** (`f773be7`) | **NO LICENSE** | Missing `requests` in `pyproject.toml` (`checks_service_status.py:1`) | **Safe to study; Requires permission** to copy/adapt | All rights reserved by default; do not copy code. |
