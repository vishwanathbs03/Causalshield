import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { checkout, type CheckoutResult } from "@/demo/checkout";
import type {
  CandidateMetadata,
  RemediationProposal,
  VerificationCheck,
  VerificationResult,
} from "@/lib/contracts";
import { sha256Hex } from "@/lib/remediation/proposal";
import { recordAuditEvent } from "@/lib/security/audit";
import { resolveSyntheticDemoPrincipal } from "@/lib/security/gateway";
import {
  checkCandidateStaleness,
  computeVerificationVerdict,
} from "@/lib/verification/verdict";
import { emitWorkflowEvent } from "@/lib/workflow/events";

export type CheckoutOracleFn = (config: Record<string, unknown>) => CheckoutResult;

function runTimedCheck(
  id: string,
  name: string,
  fn: () => { originalResult: string; candidateResult: string; passed: boolean; detail: string },
): VerificationCheck {
  const started = Date.now();
  const res = fn();
  return {
    id,
    name,
    originalResult: res.originalResult,
    candidateResult: res.candidateResult,
    passed: res.passed,
    detail: res.detail,
    elapsedMs: Date.now() - started,
  };
}

export function runIndependentVerification(input: {
  incidentId: string;
  proposal: RemediationProposal | undefined;
  candidate: CandidateMetadata | undefined;
  checkoutFn?: CheckoutOracleFn;
}): VerificationResult {
  const { incidentId, proposal, candidate } = input;
  const runCheckout = input.checkoutFn ?? checkout;
  const verificationId = `VER-${randomUUID().slice(0, 8).toUpperCase()}`;
  const verifiedAt = new Date().toISOString();
  const principal = resolveSyntheticDemoPrincipal("Verifier");

  emitWorkflowEvent({
    incidentId,
    nodeId: "independent_verification",
    eventType: "VERIFICATION_STARTED",
    status: "RUNNING",
    severity: "info",
    message: `Independent verification ${verificationId} started.`,
    metadata: { verificationId },
  });

  if (!proposal || !candidate) {
    const emptyRes: VerificationResult = {
      verificationId,
      incidentId,
      proposalId: proposal?.proposalId ?? "MISSING",
      proposalDigest: proposal?.proposalDigest ?? "0".repeat(64),
      candidateId: candidate?.candidateId ?? "MISSING",
      candidateDigest: candidate?.candidateDigest ?? "0".repeat(64),
      baselineDigest: proposal?.baselineDigest ?? "0".repeat(64),
      verdict: "INCONCLUSIVE",
      checks: [],
      stale: false,
      verifiedAt,
      failureExplanation: "Proposal or isolated candidate is missing.",
    };
    emitWorkflowEvent({
      incidentId,
      nodeId: "independent_verification",
      eventType: "VERIFICATION_INCONCLUSIVE",
      status: "INCONCLUSIVE",
      severity: "warning",
      message: emptyRes.failureExplanation ?? "Verification inconclusive.",
    });
    return emptyRes;
  }

  let candidateConfigOnDisk: Record<string, unknown>;
  let actualCandidateDigest: string;
  try {
    const rawCandidate = readFileSync(candidate.candidatePath, "utf8");
    const staleness = checkCandidateStaleness(candidate.candidatePath, candidate.candidateDigest);
    actualCandidateDigest = staleness.actualDigest ?? sha256Hex(rawCandidate);
    candidateConfigOnDisk = JSON.parse(rawCandidate) as Record<string, unknown>;
  } catch (error) {
    const envError = `Environment error reading candidate: ${error instanceof Error ? error.message : "unknown"}`;
    recordAuditEvent({
      incidentId,
      actorId: principal.actorId,
      role: principal.role,
      action: "run_named_checks",
      decision: "ALLOWED",
      reason: envError,
      executionOutcome: "FAILED",
      requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
    });
    emitWorkflowEvent({
      incidentId,
      nodeId: "independent_verification",
      eventType: "VERIFICATION_FAILED",
      status: "FAILED",
      severity: "error",
      message: envError,
    });
    return {
      verificationId,
      incidentId,
      proposalId: proposal.proposalId,
      proposalDigest: proposal.proposalDigest,
      candidateId: candidate.candidateId,
      candidateDigest: candidate.candidateDigest,
      baselineDigest: proposal.baselineDigest,
      verdict: "ENVIRONMENT_ERROR",
      checks: [],
      stale: true,
      staleReason: envError,
      verifiedAt,
      failureExplanation: envError,
    };
  }

  const checks: VerificationCheck[] = [];

  try {
    // V01 — Original baseline failure
    checks.push(
      runTimedCheck("V01", "Checkout baseline", () => {
        const res = runCheckout(candidate.beforeConfig);
        return {
          originalResult: `HTTP ${res.status}`,
          candidateResult: "—",
          passed: !res.ok && res.status === 500,
          detail: !res.ok && res.status === 500
            ? "Original baseline reproduced HTTP 500 failure."
            : `Expected HTTP 500 on baseline, got HTTP ${res.status}.`,
        };
      }),
    );

    // V02 — Corrected candidate success
    checks.push(
      runTimedCheck("V02", "Corrected checkout", () => {
        const res = runCheckout(candidateConfigOnDisk);
        return {
          originalResult: "—",
          candidateResult: `HTTP ${res.status}`,
          passed: res.ok && res.status === 200,
          detail: res.ok && res.status === 200
            ? "Corrected candidate returned HTTP 200."
            : `Expected HTTP 200 on candidate, got HTTP ${res.status}.`,
        };
      }),
    );

    // V03 — Missing configuration rejection
    checks.push(
      runTimedCheck("V03", "Missing key", () => {
        const res = runCheckout({ release: "verification-missing-key" });
        return {
          originalResult: "—",
          candidateResult: `HTTP ${res.status}`,
          passed: !res.ok && res.status === 500,
          detail: !res.ok && res.status === 500
            ? "Missing required key rejected with HTTP 500."
            : `Expected HTTP 500 for missing key, got HTTP ${res.status}.`,
        };
      }),
    );

    // V04 — Incorrect configuration rejection
    checks.push(
      runTimedCheck("V04", "Incorrect key", () => {
        const res = runCheckout({
          PAYMENT_API_URL: "https://payments.demostore.internal/v1",
          release: "verification-wrong-key",
        });
        return {
          originalResult: "—",
          candidateResult: `HTTP ${res.status}`,
          passed: !res.ok && res.status === 500,
          detail: !res.ok && res.status === 500
            ? "Incorrect PAYMENT_API_URL key rejected with HTTP 500."
            : `Expected HTTP 500 for incorrect key, got HTTP ${res.status}.`,
        };
      }),
    );

    // V05 — Normal behaviour receipt check
    checks.push(
      runTimedCheck("V05", "Normal receipt", () => {
        const res = runCheckout(candidateConfigOnDisk);
        const receiptOk = res.ok && res.receipt === "chk_preview_verified";
        return {
          originalResult: "—",
          candidateResult: res.ok ? res.receipt : `HTTP ${res.status}`,
          passed: receiptOk,
          detail: receiptOk
            ? "Candidate produced expected receipt chk_preview_verified."
            : "Candidate did not return expected receipt chk_preview_verified.",
        };
      }),
    );

    // V06 — Baseline integrity
    checks.push(
      runTimedCheck("V06", "Baseline integrity", () => {
        const recalculated = sha256Hex(JSON.stringify(candidate.beforeConfig, null, 2));
        const match = recalculated === proposal.baselineDigest && recalculated === candidate.baselineDigest;
        return {
          originalResult: match ? "Hash match" : "Hash mismatch",
          candidateResult: "—",
          passed: match,
          detail: match
            ? `Baseline SHA-256 confirmed (${recalculated.slice(0, 12)}…).`
            : "Original baseline SHA-256 digest mismatch.",
        };
      }),
    );

    // V07 — Scope validation (only PAYMENT_API_URL -> PAYMENTS_API_URL changed)
    checks.push(
      runTimedCheck("V07", "Allowed field changes", () => {
        const beforeKeys = Object.keys(candidate.beforeConfig).sort();
        const afterKeys = Object.keys(candidateConfigOnDisk).sort();
        const sameLength = beforeKeys.length === afterKeys.length;
        const onlyExpectedDiff =
          sameLength &&
          !("PAYMENTS_API_URL" in candidate.beforeConfig) &&
          "PAYMENTS_API_URL" in candidateConfigOnDisk &&
          !("PAYMENT_API_URL" in candidateConfigOnDisk) &&
          candidateConfigOnDisk.PAYMENTS_API_URL === candidate.beforeConfig.PAYMENT_API_URL &&
          Object.entries(candidate.beforeConfig)
            .filter(([k]) => k !== "PAYMENT_API_URL")
            .every(([k, v]) => candidateConfigOnDisk[k] === v);

        return {
          originalResult: "—",
          candidateResult: onlyExpectedDiff ? "Exact key only" : "Out-of-scope change",
          passed: onlyExpectedDiff,
          detail: onlyExpectedDiff
            ? "Only PAYMENT_API_URL -> PAYMENTS_API_URL changed; all other keys preserved."
            : "Candidate contains unexpected or out-of-scope key/value modifications.",
        };
      }),
    );

    // V08 & V10 — Candidate identity & stale candidate protection
    const digestMatches = actualCandidateDigest === candidate.candidateDigest;
    checks.push(
      runTimedCheck("V08", "Candidate digest & freshness", () => ({
        originalResult: "—",
        candidateResult: digestMatches ? "Digest match" : "Stale / Tampered",
        passed: digestMatches,
        detail: digestMatches
          ? `Candidate SHA-256 verified (${actualCandidateDigest.slice(0, 12)}…).`
          : `Candidate was modified after creation (${actualCandidateDigest.slice(0, 12)} != ${candidate.candidateDigest.slice(0, 12)}).`,
      })),
    );

    // V09 — Incident binding
    checks.push(
      runTimedCheck("V09", "Incident binding", () => {
        const bound =
          proposal.incidentId === incidentId &&
          candidate.incidentId === incidentId &&
          candidate.proposalId === proposal.proposalId;
        return {
          originalResult: bound ? incidentId : "Mismatch",
          candidateResult: bound ? proposal.proposalId : "Mismatch",
          passed: bound,
          detail: bound
            ? `Proposal ${proposal.proposalId} and candidate ${candidate.candidateId} bound to ${incidentId}.`
            : "Incident/proposal/candidate binding mismatch.",
        };
      }),
    );
  } catch (error) {
    const envMsg = `Verification environment error: ${error instanceof Error ? error.message : "unknown"}`;
    const computed = computeVerificationVerdict({ checks, environmentError: envMsg });
    recordAuditEvent({
      incidentId,
      actorId: principal.actorId,
      role: principal.role,
      action: "run_named_checks",
      decision: "ALLOWED",
      reason: envMsg,
      executionOutcome: "FAILED",
      requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
    });
    emitWorkflowEvent({
      incidentId,
      nodeId: "independent_verification",
      eventType: "VERIFICATION_FAILED",
      status: "FAILED",
      severity: "error",
      message: envMsg,
    });
    return {
      verificationId,
      incidentId,
      proposalId: proposal.proposalId,
      proposalDigest: proposal.proposalDigest,
      candidateId: candidate.candidateId,
      candidateDigest: actualCandidateDigest,
      baselineDigest: proposal.baselineDigest,
      verdict: computed.verdict,
      checks,
      stale: !checks.every((c) => c.id !== "V08" || c.passed),
      verifiedAt,
      failureExplanation: computed.failureExplanation,
    };
  }

  const staleDetected = actualCandidateDigest !== candidate.candidateDigest;
  const computed = computeVerificationVerdict({ checks });

  recordAuditEvent({
    incidentId,
    actorId: principal.actorId,
    role: principal.role,
    action: "run_named_checks",
    decision: "ALLOWED",
    reason:
      computed.verdict === "PASS"
        ? `Independent verification ${verificationId} passed (${checks.length}/${checks.length} checks).`
        : `Independent verification ${verificationId} verdict=${computed.verdict}: ${computed.failureExplanation ?? ""}`,
    executionOutcome: computed.verdict === "PASS" ? "SUCCESS" : "FAILED",
    requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
  });

  emitWorkflowEvent({
    incidentId,
    nodeId: "independent_verification",
    eventType: "VERIFICATION_CHECK_COMPLETED",
    status: "RUNNING",
    severity: "info",
    message: `Executed ${checks.length} independent verification checks.`,
  });

  if (checks.find((c) => c.id === "V06")?.passed) {
    emitWorkflowEvent({
      incidentId,
      nodeId: "independent_verification",
      eventType: "BASELINE_INTEGRITY_CONFIRMED",
      status: "RUNNING",
      severity: "success",
      message: `Original baseline SHA-256 integrity confirmed (${proposal.baselineDigest.slice(0, 12)}…).`,
    });
  }

  if (staleDetected) {
    emitWorkflowEvent({
      incidentId,
      nodeId: "independent_verification",
      eventType: "CANDIDATE_STALE",
      status: "FAILED",
      severity: "error",
      message: "Candidate content was modified after creation; verification failed.",
    });
  }

  emitWorkflowEvent({
    incidentId,
    nodeId: "independent_verification",
    eventType: computed.verdict === "PASS" ? "VERIFICATION_PASSED" : "VERIFICATION_FAILED",
    status: computed.verdict === "PASS" ? "COMPLETED" : "FAILED",
    severity: computed.verdict === "PASS" ? "success" : "error",
    message:
      computed.verdict === "PASS"
        ? `Verification ${verificationId} PASSED (${checks.length}/${checks.length} checks).`
        : `Verification ${verificationId} ${computed.verdict}: ${computed.failureExplanation ?? ""}`,
    metadata: {
      verificationId,
      verdict: computed.verdict,
      candidateDigest: actualCandidateDigest,
      baselineDigest: proposal.baselineDigest,
    },
  });

  return {
    verificationId,
    incidentId,
    proposalId: proposal.proposalId,
    proposalDigest: proposal.proposalDigest,
    candidateId: candidate.candidateId,
    candidateDigest: actualCandidateDigest,
    baselineDigest: proposal.baselineDigest,
    verdict: computed.verdict,
    checks,
    stale: staleDetected,
    ...(staleDetected ? { staleReason: "Candidate digest mismatch detected during verification." } : {}),
    verifiedAt,
    ...(computed.failureExplanation ? { failureExplanation: computed.failureExplanation } : {}),
  };
}
