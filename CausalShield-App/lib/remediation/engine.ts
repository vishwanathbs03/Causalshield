import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type {
  AgentPrincipal,
  CandidateMetadata,
  InvestigationResult,
  PolicyDecision,
  RemediationProposal,
} from "@/lib/contracts";
import { paths } from "@/lib/demo";
import { evaluateRemediationPolicy } from "@/lib/policy";
import {
  buildTypedRemediationProposal,
  captureProtectedBaseline,
  sha256Hex,
} from "@/lib/remediation/proposal";
import { resolveSyntheticDemoPrincipal } from "@/lib/security/gateway";
import { emitWorkflowEvent } from "@/lib/workflow/events";

const CANDIDATES_DIR = path.join(process.cwd(), "incident-data", "remediation-candidates");

export function applyTypedKeyRename(
  baselineConfig: Record<string, unknown>,
  beforeKey: string,
  afterKey: string,
): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(baselineConfig)) {
    if (key === beforeKey) {
      next[afterKey] = value;
    } else {
      next[key] = value;
    }
  }
  return next;
}

export function readCandidateContent(candidatePath: string): string {
  return readFileSync(candidatePath, "utf8");
}

export type RemediationRunResult =
  | {
      ok: true;
      reused: boolean;
      proposal: RemediationProposal;
      candidate: CandidateMetadata;
      policyDecision: PolicyDecision;
      baselineConfig: Record<string, unknown>;
    }
  | {
      ok: false;
      error: string;
      policyDecision?: PolicyDecision;
    };

export function runRemediation(input: {
  incidentId: string;
  investigation: InvestigationResult | undefined;
  existingProposal?: RemediationProposal;
  existingCandidate?: CandidateMetadata;
  principal?: AgentPrincipal;
  forceRetry?: boolean;
}): RemediationRunResult {
  const { incidentId, investigation } = input;
  const principal = input.principal ?? resolveSyntheticDemoPrincipal("Remediator");

  // Idempotency: return existing valid non-stale candidate unless forceRetry is requested.
  if (
    !input.forceRetry &&
    input.existingProposal &&
    input.existingCandidate &&
    !input.existingCandidate.stale &&
    input.existingCandidate.incidentId === incidentId
  ) {
    return {
      ok: true,
      reused: true,
      proposal: input.existingProposal,
      candidate: input.existingCandidate,
      policyDecision: {
        allowed: true,
        reasons: ["Reusing existing valid remediation candidate for this incident."],
        checkedAt: new Date().toISOString(),
      },
      baselineConfig: input.existingCandidate.beforeConfig,
    };
  }

  emitWorkflowEvent({
    incidentId,
    nodeId: "remediation",
    eventType: "REMEDIATION_STARTED",
    status: "RUNNING",
    severity: "info",
    message: "Generating typed remediation proposal from supported diagnosis.",
  });

  // 1. Capture original protected baseline + original fixture digests
  const baseline = captureProtectedBaseline(incidentId);
  const prodFixtureBefore = readFileSync(paths.production, "utf8");
  const previewFixtureBefore = readFileSync(paths.preview, "utf8");

  // 2. Build typed proposal
  let proposal: RemediationProposal;
  try {
    proposal = buildTypedRemediationProposal({
      incidentId,
      investigation,
      baseline,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to build remediation proposal.";
    emitWorkflowEvent({
      incidentId,
      nodeId: "remediation",
      eventType: "POLICY_DENIED",
      status: "BLOCKED",
      severity: "error",
      message,
    });
    return { ok: false, error: message };
  }

  emitWorkflowEvent({
    incidentId,
    nodeId: "remediation",
    eventType: "PROPOSAL_GENERATED",
    status: "RUNNING",
    severity: "info",
    message: `Typed proposal ${proposal.proposalId} generated (${proposal.operation}).`,
    metadata: { proposalId: proposal.proposalId, targetId: proposal.targetId },
  });

  // 3. Enforce strict policy before creating any candidate
  const policyDecision = evaluateRemediationPolicy({
    proposal,
    incidentId,
    investigation,
    expectedBaselineDigest: baseline.baselineDigest,
    principal,
  });

  if (!policyDecision.allowed) {
    emitWorkflowEvent({
      incidentId,
      nodeId: "remediation",
      eventType: "POLICY_DENIED",
      status: "BLOCKED",
      severity: "error",
      message: `Remediation policy denied ${proposal.proposalId}: ${policyDecision.reasons.join(" ")}`,
      metadata: { auditId: policyDecision.auditId },
    });
    return {
      ok: false,
      error: policyDecision.reasons.join(" "),
      policyDecision,
    };
  }

  emitWorkflowEvent({
    incidentId,
    nodeId: "remediation",
    eventType: "POLICY_ALLOWED",
    status: "RUNNING",
    severity: "success",
    message: `Policy allowed ${proposal.proposalId} (Audit ${policyDecision.auditId}).`,
    metadata: { proposalId: proposal.proposalId, auditId: policyDecision.auditId },
  });

  emitWorkflowEvent({
    incidentId,
    nodeId: "remediation",
    eventType: "PROPOSAL_VALIDATED",
    status: "RUNNING",
    severity: "info",
    message: `Proposal ${proposal.proposalId} validated against baseline ${baseline.baselineDigest.slice(0, 12)}.`,
  });

  // 4. Create isolated disposable preview candidate using trusted TypeScript code
  const candidateId = `CAND-${randomUUID().slice(0, 8).toUpperCase()}`;
  const afterConfig = applyTypedKeyRename(
    baseline.baselineConfig,
    proposal.expectedBefore,
    proposal.expectedAfter,
  );
  const candidateJson = JSON.stringify(afterConfig, null, 2);
  const candidateDigest = sha256Hex(candidateJson);

  mkdirSync(CANDIDATES_DIR, { recursive: true });
  const candidatePath = path.join(CANDIDATES_DIR, `${candidateId}.json`);
  writeFileSync(candidatePath, candidateJson, "utf8");

  // 5. Verify original tracked fixtures remained byte-for-byte unchanged
  const prodFixtureAfter = readFileSync(paths.production, "utf8");
  const previewFixtureAfter = readFileSync(paths.preview, "utf8");
  if (prodFixtureBefore !== prodFixtureAfter || previewFixtureBefore !== previewFixtureAfter) {
    throw new Error("Baseline integrity violation: original fixture files were unexpectedly modified.");
  }

  const candidate: CandidateMetadata = {
    candidateId,
    incidentId,
    proposalId: proposal.proposalId,
    baselineId: baseline.baselineId,
    baselineDigest: baseline.baselineDigest,
    candidateDigest,
    candidatePath,
    beforeConfig: baseline.baselineConfig,
    afterConfig,
    changedKeys: [proposal.expectedBefore, proposal.expectedAfter],
    createdAt: new Date().toISOString(),
    stale: false,
  };

  const appliedProposal: RemediationProposal = {
    ...proposal,
    status: "APPLIED_TO_CANDIDATE",
  };

  emitWorkflowEvent({
    incidentId,
    nodeId: "remediation",
    eventType: "CANDIDATE_CREATED",
    status: "RUNNING",
    severity: "info",
    message: `Isolated preview candidate ${candidateId} created.`,
    metadata: { candidateId, targetId: proposal.targetId },
  });

  emitWorkflowEvent({
    incidentId,
    nodeId: "remediation",
    eventType: "CANDIDATE_HASHED",
    status: "COMPLETED",
    severity: "success",
    message: `Candidate ${candidateId} hashed (${candidateDigest.slice(0, 12)}…) and ready for verification.`,
    metadata: { candidateId, candidateDigest, baselineDigest: baseline.baselineDigest },
  });

  return {
    ok: true,
    reused: false,
    proposal: appliedProposal,
    candidate,
    policyDecision,
    baselineConfig: baseline.baselineConfig,
  };
}
