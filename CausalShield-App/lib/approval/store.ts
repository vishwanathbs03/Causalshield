import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  ReviewRequestSchema,
  ReviewerIdentitySchema,
  type ApprovalRecord,
  type ReviewerIdentity,
} from "@/lib/contracts";
import type { Incident } from "@/lib/incidents";
import { sha256Hex } from "@/lib/remediation/proposal";
import { recordAuditEvent } from "@/lib/security/audit";
import { redactString } from "@/lib/security/redaction";
import { checkCandidateStaleness } from "@/lib/verification/verdict";
import { emitWorkflowEvent } from "@/lib/workflow/events";

const APPROVALS_KEY = Symbol.for("causalshield.approval.store.v1");
const LOCKS_KEY = Symbol.for("causalshield.approval.locks.v1");
const APPROVALS_DIR = path.join(process.cwd(), "incident-data");
const APPROVALS_FILE = path.join(APPROVALS_DIR, "approvals.json");

const TRUSTED_REVIEWER_ACTORS = new Set(["agent-reviewer-demo", "operator-reviewer-local"]);

type ApprovalStoreData = {
  records: ApprovalRecord[];
};

const globalStore = globalThis as typeof globalThis & {
  [APPROVALS_KEY]?: ApprovalStoreData;
  [LOCKS_KEY]?: Set<string>;
};

function loadApprovals(): ApprovalStoreData {
  try {
    const raw = readFileSync(APPROVALS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<ApprovalStoreData>;
    if (Array.isArray(parsed.records)) {
      return { records: parsed.records.slice(0, 200) };
    }
  } catch {
    // No persisted approvals yet
  }
  return { records: [] };
}

function persistApprovals(data: ApprovalStoreData) {
  try {
    mkdirSync(APPROVALS_DIR, { recursive: true });
    writeFileSync(APPROVALS_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only sandboxes
  }
}

function getApprovalStore(): ApprovalStoreData {
  if (!globalStore[APPROVALS_KEY]) {
    globalStore[APPROVALS_KEY] = loadApprovals();
  }
  return globalStore[APPROVALS_KEY];
}

function getLocks(): Set<string> {
  if (!globalStore[LOCKS_KEY]) {
    globalStore[LOCKS_KEY] = new Set();
  }
  return globalStore[LOCKS_KEY];
}

function isLoopbackHost(hostHeader: string | null): boolean {
  if (!hostHeader) return true;
  const hostname = hostHeader.split(":")[0]?.toLowerCase() ?? "";
  return hostname === "127.0.0.1" || hostname === "localhost" || hostname === "::1" || hostname === "[::1]";
}

export function resolveTrustedReviewer(input?: {
  request?: Request;
  explicitPrincipal?: unknown;
}): { ok: true; reviewer: ReviewerIdentity } | { ok: false; error: string; code: string } {
  if (input?.explicitPrincipal !== undefined) {
    const parsed = ReviewerIdentitySchema.safeParse(input.explicitPrincipal);
    if (!parsed.success || !parsed.data.trusted || !TRUSTED_REVIEWER_ACTORS.has(parsed.data.actorId)) {
      return {
        ok: false,
        code: "UNAUTHORIZED_REVIEWER",
        error: "Reviewer identity is unknown, untrusted, or lacks the Reviewer role.",
      };
    }
    return { ok: true, reviewer: parsed.data };
  }

  const isLocalEnv = process.env.NODE_ENV !== "production" || process.env.APP_ENV === "local";
  if (!isLocalEnv) {
    return {
      ok: false,
      code: "AUTHENTICATION_REQUIRED",
      error: "Production deployments require authenticated reviewer identity.",
    };
  }

  if (input?.request && !isLoopbackHost(input.request.headers.get("host"))) {
    return {
      ok: false,
      code: "LOOPBACK_REQUIRED",
      error: "Synthetic local reviewer identity is restricted to loopback requests.",
    };
  }

  return {
    ok: true,
    reviewer: {
      actorId: "agent-reviewer-demo",
      role: "Reviewer",
      trusted: true,
      source: "server-synthetic-principal",
    },
  };
}

export function getApprovalHistory(): ApprovalRecord[] {
  return [...getApprovalStore().records];
}

export function getApprovalForIncident(incidentId: string): ApprovalRecord | undefined {
  return getApprovalStore().records.find((r) => r.incidentId === incidentId);
}

export function resetApprovalStoreForTests() {
  const fresh: ApprovalStoreData = { records: [] };
  globalStore[APPROVALS_KEY] = fresh;
  persistApprovals(fresh);
}

export type ReviewActionResult =
  | { ok: true; approval: ApprovalRecord }
  | { ok: false; status: number; code: string; error: string };

export function submitApprovalDecision(input: {
  incident: Incident;
  requestBody: unknown;
  request?: Request;
  explicitPrincipal?: unknown;
}): ReviewActionResult {
  const { incident, requestBody } = input;
  const incidentId = incident.id || "INC-NONE";

  const auth = resolveTrustedReviewer({
    request: input.request,
    explicitPrincipal: input.explicitPrincipal,
  });
  if (!auth.ok) {
    recordAuditEvent({
      incidentId,
      actorId: "unknown",
      role: "unknown",
      action: "approve_proposal",
      decision: "DENIED",
      reason: auth.error,
      executionOutcome: "NOT_EXECUTED",
      requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
    });
    emitWorkflowEvent({
      incidentId,
      nodeId: "human_approval",
      eventType: "APPROVAL_BLOCKED",
      status: "BLOCKED",
      severity: "error",
      message: auth.error,
    });
    return { ok: false, status: 403, code: auth.code, error: auth.error };
  }

  const reviewer = auth.reviewer;
  const deny = (status: number, code: string, reason: string, isStale = false): ReviewActionResult => {
    recordAuditEvent({
      incidentId,
      actorId: reviewer.actorId,
      role: reviewer.role,
      action: "approve_proposal",
      decision: "DENIED",
      reason,
      executionOutcome: "NOT_EXECUTED",
      requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
    });
    emitWorkflowEvent({
      incidentId,
      nodeId: "human_approval",
      eventType: isStale ? "APPROVAL_STALE" : "APPROVAL_BLOCKED",
      status: isStale ? "STALE" in {} ? "BLOCKED" : "BLOCKED" : "BLOCKED",
      severity: "error",
      message: reason,
    });
    return { ok: false, status, code, error: reason };
  };

  // Validate strict request body (rejects browser-spoofed role/isAdmin/reviewerId/approved)
  const parsedBody = ReviewRequestSchema.safeParse(requestBody);
  if (!parsedBody.success) {
    return deny(
      400,
      "INVALID_REVIEW_REQUEST",
      `Approval request rejected: ${parsedBody.error.issues[0]?.message ?? "invalid fields or unconfirmed review"}.`,
    );
  }
  const req = parsedBody.data;

  if (incident.id === "—") {
    return deny(404, "INCIDENT_NOT_FOUND", "No active incident found.");
  }

  if (!incident.investigation || incident.investigation.status !== "SUPPORTED") {
    return deny(
      400,
      "DIAGNOSIS_NOT_SUPPORTED",
      `Approval blocked: investigation status is '${incident.investigation?.status ?? "MISSING"}', not SUPPORTED.`,
    );
  }

  if (!incident.proposal || !incident.policyDecision?.allowed || !incident.candidate) {
    return deny(
      400,
      "MISSING_REMEDIATION",
      "Approval blocked: validated proposal, policy approval, or candidate is missing.",
    );
  }

  if (
    incident.proposal.incidentId !== incident.id ||
    incident.proposal.proposalId !== req.proposalId ||
    incident.candidate.candidateId !== req.candidateId
  ) {
    return deny(
      400,
      "PROPOSAL_MISMATCH",
      "Approval blocked: proposalId, candidateId, or incidentId does not match the active incident.",
    );
  }

  if (!incident.verification) {
    return deny(400, "MISSING_VERIFICATION", "Approval blocked: independent verification has not been run.");
  }

  if (
    incident.verification.verificationId !== req.verificationId ||
    incident.verification.proposalId !== incident.proposal.proposalId ||
    incident.verification.candidateId !== incident.candidate.candidateId
  ) {
    return deny(
      400,
      "VERIFICATION_MISMATCH",
      "Approval blocked: verification record does not match this proposal and candidate.",
    );
  }

  if (incident.verification.verdict !== "PASS") {
    return deny(
      400,
      "VERIFICATION_NOT_PASSED",
      `Approval blocked: verification verdict is '${incident.verification.verdict}', not PASS.`,
    );
  }

  if (req.candidateDigest !== incident.verification.candidateDigest) {
    return deny(
      409,
      "DIGEST_MISMATCH",
      "Approval blocked: submitted candidateDigest does not match verified candidate digest.",
      true,
    );
  }

  // Recalculate candidate SHA-256 on disk
  const staleness = checkCandidateStaleness(
    incident.candidate.candidatePath,
    incident.verification.candidateDigest,
  );
  if (staleness.stale) {
    return deny(
      409,
      "CANDIDATE_STALE",
      staleness.reason ?? "Candidate changed after verification; re-run Phase 5 verification.",
      true,
    );
  }

  // Recalculate baseline integrity
  const baselineRecalc = sha256Hex(JSON.stringify(incident.candidate.beforeConfig, null, 2));
  if (baselineRecalc !== incident.proposal.baselineDigest) {
    return deny(
      409,
      "BASELINE_MISMATCH",
      "Approval blocked: original baseline digest no longer matches.",
    );
  }

  // Atomic lock & replay protection
  const locks = getLocks();
  const lockKey = `${incident.id}:${incident.candidate.candidateId}`;
  if (locks.has(lockKey)) {
    return deny(409, "CONCURRENT_REVIEW", "Another review decision is currently in progress for this candidate.");
  }

  locks.add(lockKey);
  try {
    const store = getApprovalStore();
    const existing = store.records.find(
      (r) =>
        r.incidentId === incident.id &&
        r.candidateId === incident.candidate!.candidateId &&
        (r.decision === "APPROVED" || r.decision === "REJECTED"),
    );
    if (existing) {
      return deny(
        409,
        "REPLAY_REJECTED",
        `Replay blocked: candidate ${incident.candidate.candidateId} already received decision '${existing.decision}' (${existing.approvalId}).`,
      );
    }

    const now = new Date().toISOString();
    const approval: ApprovalRecord = {
      approvalId: `APR-${randomUUID().slice(0, 8).toUpperCase()}`,
      incidentId: incident.id,
      proposalId: incident.proposal.proposalId,
      candidateId: incident.candidate.candidateId,
      candidateDigest: incident.verification.candidateDigest,
      baselineDigest: incident.proposal.baselineDigest,
      verificationId: incident.verification.verificationId,
      verificationVerdict: incident.verification.verdict,
      reviewerId: reviewer.actorId,
      reviewerRole: reviewer.role,
      decision: "APPROVED",
      reason: redactString(req.comment?.trim() || "Verified candidate approved by human reviewer."),
      createdAt: now,
      updatedAt: now,
      status: "APPROVED",
    };

    store.records.unshift(approval);
    persistApprovals(store);

    recordAuditEvent({
      incidentId: incident.id,
      actorId: reviewer.actorId,
      role: reviewer.role,
      action: "approve_proposal",
      decision: "ALLOWED",
      reason: `Human reviewer approved candidate ${approval.candidateId} (${approval.candidateDigest.slice(0, 12)}…).`,
      executionOutcome: "SUCCESS",
      requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
    });

    emitWorkflowEvent({
      incidentId: incident.id,
      nodeId: "human_approval",
      eventType: "APPROVAL_VALIDATED",
      status: "RUNNING",
      severity: "info",
      message: `Reviewer ${reviewer.actorId} validated digest ${approval.candidateDigest.slice(0, 12)}….`,
    });

    emitWorkflowEvent({
      incidentId: incident.id,
      nodeId: "human_approval",
      eventType: "PROPOSAL_APPROVED",
      status: "COMPLETED",
      severity: "success",
      message: `APPROVED (${approval.approvalId}) by ${reviewer.actorId} — not deployed.`,
      metadata: {
        approvalId: approval.approvalId,
        candidateDigest: approval.candidateDigest,
        reviewerId: reviewer.actorId,
      },
    });

    return { ok: true, approval };
  } finally {
    locks.delete(lockKey);
  }
}

export function submitRejectionDecision(input: {
  incident: Incident;
  requestBody: unknown;
  request?: Request;
  explicitPrincipal?: unknown;
}): ReviewActionResult {
  const { incident, requestBody } = input;
  const incidentId = incident.id || "INC-NONE";

  const auth = resolveTrustedReviewer({
    request: input.request,
    explicitPrincipal: input.explicitPrincipal,
  });
  if (!auth.ok) {
    recordAuditEvent({
      incidentId,
      actorId: "unknown",
      role: "unknown",
      action: "reject_proposal",
      decision: "DENIED",
      reason: auth.error,
      executionOutcome: "NOT_EXECUTED",
      requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
    });
    return { ok: false, status: 403, code: auth.code, error: auth.error };
  }

  const reviewer = auth.reviewer;
  const parsedBody = ReviewRequestSchema.safeParse(requestBody);
  if (!parsedBody.success) {
    const msg = `Rejection request invalid: ${parsedBody.error.issues[0]?.message ?? "invalid fields"}.`;
    recordAuditEvent({
      incidentId,
      actorId: reviewer.actorId,
      role: reviewer.role,
      action: "reject_proposal",
      decision: "DENIED",
      reason: msg,
      executionOutcome: "NOT_EXECUTED",
      requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
    });
    return { ok: false, status: 400, code: "INVALID_REVIEW_REQUEST", error: msg };
  }
  const req = parsedBody.data;

  if (incident.id === "—" || !incident.proposal || !incident.candidate) {
    return {
      ok: false,
      status: 404,
      code: "MISSING_PROPOSAL",
      error: "Active incident, proposal, or candidate was not found.",
    };
  }

  if (
    incident.proposal.proposalId !== req.proposalId ||
    incident.candidate.candidateId !== req.candidateId
  ) {
    return {
      ok: false,
      status: 400,
      code: "PROPOSAL_MISMATCH",
      error: "Proposal or candidate ID does not match active incident.",
    };
  }

  const locks = getLocks();
  const lockKey = `${incident.id}:${incident.candidate.candidateId}`;
  if (locks.has(lockKey)) {
    return {
      ok: false,
      status: 409,
      code: "CONCURRENT_REVIEW",
      error: "Another review decision is currently in progress.",
    };
  }

  locks.add(lockKey);
  try {
    const store = getApprovalStore();
    const existing = store.records.find(
      (r) =>
        r.incidentId === incident.id &&
        r.candidateId === incident.candidate!.candidateId &&
        (r.decision === "APPROVED" || r.decision === "REJECTED"),
    );
    if (existing) {
      return {
        ok: false,
        status: 409,
        code: "REPLAY_REJECTED",
        error: `Replay blocked: candidate ${incident.candidate.candidateId} already received decision '${existing.decision}'.`,
      };
    }

    const now = new Date().toISOString();
    const reason = redactString(req.comment?.trim() || "Proposal rejected by human reviewer.");
    const approval: ApprovalRecord = {
      approvalId: `APR-${randomUUID().slice(0, 8).toUpperCase()}`,
      incidentId: incident.id,
      proposalId: incident.proposal.proposalId,
      candidateId: incident.candidate.candidateId,
      candidateDigest: incident.candidate.candidateDigest,
      baselineDigest: incident.proposal.baselineDigest,
      verificationId: incident.verification?.verificationId ?? req.verificationId,
      verificationVerdict: incident.verification?.verdict ?? "INCONCLUSIVE",
      reviewerId: reviewer.actorId,
      reviewerRole: reviewer.role,
      decision: "REJECTED",
      reason,
      createdAt: now,
      updatedAt: now,
      status: "REJECTED",
    };

    store.records.unshift(approval);
    persistApprovals(store);

    recordAuditEvent({
      incidentId: incident.id,
      actorId: reviewer.actorId,
      role: reviewer.role,
      action: "reject_proposal",
      decision: "ALLOWED",
      reason: `Human reviewer rejected candidate ${approval.candidateId}: ${reason}`,
      executionOutcome: "SUCCESS",
      requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
    });

    emitWorkflowEvent({
      incidentId: incident.id,
      nodeId: "human_approval",
      eventType: "PROPOSAL_REJECTED",
      status: "BLOCKED",
      severity: "warning",
      message: `REJECTED (${approval.approvalId}) by ${reviewer.actorId}: ${reason}`,
      metadata: {
        approvalId: approval.approvalId,
        candidateDigest: approval.candidateDigest,
        reviewerId: reviewer.actorId,
      },
    });

    return { ok: true, approval };
  } finally {
    locks.delete(lockKey);
  }
}
