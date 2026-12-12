# CausalShield AI — Research Summary

This directory summarizes the comparative research conducted across 9 open-source incident-response, AI-agent security, and reliability repositories prior to building **CausalShield AI**.

Full, line-referenced V2 research reports are available in [Reports/Research_Reports/](../../Reports/Research_Reports/01_MASTER_RESEARCH_SUMMARY_V2.md).

## Research Scope & Key Findings

Across the 9 evaluated repositories (`NightWarden`, `RunbookHermes`, `nightmend`, `oktsec`, `vigil`, `SREGym`, `casa`, `sentry-loop`, and `GroundMesh-On-Call`), no single system combined:
1. Application reliability root-cause analysis (RCA)
2. Inline deterministic AI-agent security & default-deny tool gating
3. Cross-layer causal evidence graphs
4. Isolated candidate remediation with independent deterministic verification and hash-bound human approval

## Patterns Adopted & Reimplemented

- **Before/After HTTP Verification & Typed Remediation Foundation:** Built on **GroundMesh-On-Call** (`0ab2a43`, Apache-2.0).
- **Tamper-Evident SHA-256 Audit Chaining & Tool Gateway:** Informed by **oktsec** (`50e2666`, Apache-2.0) and **vigil** (`8899c26b`, Apache-2.0).
- **Evidence-Citation Guardrails & Sandboxed Verification:** Informed by **NightWarden** (`ce1b7838`, AGPL-3.0 — studied and independently reimplemented; no AGPL code copied), **RunbookHermes** (`7fd2b9a`, MIT), and **SREGym** (`ffb0a1dc`, MIT).
- **Log & Secret Redaction:** Informed by **nightmend** (`8fd51de`, Apache-2.0).
- **Restricted / Non-Reusable Repositories:** `casa` (`9014b3f`, no license) and `sentry-loop` (`f773be7`, no license) were excluded from code reuse.
