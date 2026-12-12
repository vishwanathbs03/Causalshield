import { randomUUID } from "node:crypto";
import {
  RemediationProposalSchema,
  type AgentPrincipal,
  type InvestigationResult,
  type PolicyDecision,
} from "@/lib/contracts";
import { recordAuditEvent } from "@/lib/security/audit";

export type PolicyInput = {
  changedFiles: string[];
  productionBefore: string;
  productionAfter: string;
  diff: string;
  investigationConfidence: number;
};

export type PolicyResult = { passed: boolean; reasons: string[] };

const secretPattern = /(?:api[_-]?key|secret|token|password)\s*[:=]\s*["']?(?!\[REDACTED\])[A-Za-z0-9_\-/]{12,}/i;
const destructivePattern = /\b(rm\s+-rf|drop\s+(database|table)|terraform\s+destroy|git\s+push\s+--force)\b/i;

export function evaluatePolicy(input: PolicyInput): PolicyResult {
  const reasons: string[] = [];
  if (input.changedFiles.length !== 1 || input.changedFiles[0] !== "demo/config.preview.json") reasons.push("Only demo/config.preview.json may change.");
  if (input.productionBefore !== input.productionAfter) reasons.push("Production configuration changed.");
  if (secretPattern.test(input.diff)) reasons.push("Secret-like value detected in remediation diff.");
  if (destructivePattern.test(input.diff)) reasons.push("Destructive command or pattern detected.");
  if (input.investigationConfidence < 0.85) reasons.push("Investigation confidence is below 0.85.");
  return { passed: reasons.length === 0, reasons };
}

export function evaluateRemediationPolicy(input: {
  proposal: unknown;
  incidentId: string;
  investigation: InvestigationResult | undefined;
  expectedBaselineDigest: string;
  principal: AgentPrincipal;
}): PolicyDecision {
  const reasons: string[] = [];
  const checkedAt = new Date().toISOString();

  // 1. Role authorization check
  if (!input.principal.trusted || input.principal.role !== "Remediator") {
    reasons.push(
      `Unauthorized role '${input.principal.role}': only trusted Remediator principal may submit remediation proposals.`,
    );
  }

  // 2. Strict typed schema check (rejects unknown fields, wrong target, wrong operation, arbitrary paths)
  const parsed = RemediationProposalSchema.safeParse(input.proposal);
  if (!parsed.success) {
    reasons.push(
      `Proposal failed strict policy schema: ${parsed.error.issues[0]?.message ?? "unsupported proposal fields or operation"}.`,
    );
  } else {
    const prop = parsed.data;

    if (prop.incidentId !== input.incidentId) {
      reasons.push(`Proposal incidentId '${prop.incidentId}' does not match '${input.incidentId}'.`);
    }

    if (prop.baselineDigest !== input.expectedBaselineDigest) {
      reasons.push("Stale or mismatched baselineDigest; baseline has changed.");
    }

    if (!input.investigation || input.investigation.status !== "SUPPORTED") {
      reasons.push(
        `Investigation status '${input.investigation?.status ?? "MISSING"}' is not SUPPORTED.`,
      );
    } else {
      const availableIds = new Set(
        input.investigation.evidenceNodes.filter((n) => n.available).map((n) => n.sourceId),
      );
      const missingOrInvented = prop.supportingSourceIds.filter((id) => !availableIds.has(id));
      if (missingOrInvented.length > 0) {
        reasons.push(
          `Proposal cites unavailable or invented evidence IDs: ${missingOrInvented.join(", ")}.`,
        );
      }
    }
  }

  const allowed = reasons.length === 0;
  const audit = recordAuditEvent({
    incidentId: input.incidentId || "INC-NONE",
    actorId: input.principal.actorId,
    role: input.principal.role,
    action: "submit_proposal",
    decision: allowed ? "ALLOWED" : "DENIED",
    reason: allowed
      ? "Typed remediation proposal passed strict policy, scope, and baseline digest checks."
      : reasons.join(" "),
    executionOutcome: allowed ? "SUCCESS" : "NOT_EXECUTED",
    requestId: `REQ-${randomUUID().slice(0, 8).toUpperCase()}`,
  });

  return {
    allowed,
    reasons: allowed ? ["All typed remediation policy checks passed."] : reasons,
    checkedAt,
    auditId: audit.auditId,
  };
}
