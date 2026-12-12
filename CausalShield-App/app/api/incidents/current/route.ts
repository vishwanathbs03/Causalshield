import { getApprovalHistory, resolveTrustedReviewer } from "@/lib/approval/store";
import { getIncident, getIncidentRetryEligibility } from "@/lib/incidents";
import { getAuditEvents } from "@/lib/security/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request?: Request) {
  const incident = getIncident();
  const audit = getAuditEvents().events.filter(
    (ev) => incident.id === "—" || ev.incidentId === incident.id || ev.incidentId === "INC-SECURITY-DEMO",
  );
  const reviewerAuth = resolveTrustedReviewer(request ? { request } : undefined);
  const reviewHistory = getApprovalHistory();

  const releaseStatus =
    incident.approval?.decision === "APPROVED" &&
    incident.verification?.verdict === "PASS" &&
    !incident.verification.stale
      ? "VERIFIED AND HUMAN-APPROVED — NOT DEPLOYED"
      : "NOT DEPLOYED — MANUAL RELEASE REQUIRED";

  return Response.json({
    ...incident,
    incidentId: incident.id,
    state: incident.status,
    evidence: incident.investigation?.evidenceNodes ?? [],
    hypotheses: incident.investigation?.hypotheses ?? [],
    audit,
    proposal: incident.proposal,
    candidate: incident.candidate,
    policyDecision: incident.policyDecision,
    verification: incident.verification,
    verificationHistory: incident.verificationHistory ?? [],
    remediationError: incident.remediationError,
    approval: incident.approval,
    reviewHistory,
    report: incident.report,
    reportStatus: incident.report ? "GENERATED" : "NOT_GENERATED",
    reviewer: reviewerAuth.ok ? reviewerAuth.reviewer : null,
    releaseStatus,
    retryEligibility: getIncidentRetryEligibility(incident.id),
    error: incident.investigation?.error,
  });
}
