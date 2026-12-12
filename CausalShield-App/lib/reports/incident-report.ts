import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { IncidentReport, SecurityAuditEvent } from "@/lib/contracts";
import type { Incident } from "@/lib/incidents";
import { redactValue } from "@/lib/security/redaction";
import { emitWorkflowEvent } from "@/lib/workflow/events";

const REPORTS_KEY = Symbol.for("causalshield.reports.store.v1");
const REPORTS_DIR = path.join(process.cwd(), "incident-data");
const REPORTS_FILE = path.join(REPORTS_DIR, "reports.json");

type ReportStoreData = {
  reports: Record<string, IncidentReport>;
};

const globalStore = globalThis as typeof globalThis & {
  [REPORTS_KEY]?: ReportStoreData;
};

function loadReports(): ReportStoreData {
  try {
    const raw = readFileSync(REPORTS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<ReportStoreData>;
    if (parsed.reports && typeof parsed.reports === "object") {
      return { reports: parsed.reports };
    }
  } catch {
    // No persisted reports yet
  }
  return { reports: {} };
}

function persistReports(data: ReportStoreData) {
  try {
    mkdirSync(REPORTS_DIR, { recursive: true });
    writeFileSync(REPORTS_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only sandboxes
  }
}

function getReportStore(): ReportStoreData {
  if (!globalStore[REPORTS_KEY]) {
    globalStore[REPORTS_KEY] = loadReports();
  }
  return globalStore[REPORTS_KEY];
}

export function getSavedIncidentReport(incidentId: string): IncidentReport | undefined {
  return getReportStore().reports[incidentId];
}

export function resetReportStoreForTests() {
  const fresh: ReportStoreData = { reports: {} };
  globalStore[REPORTS_KEY] = fresh;
  persistReports(fresh);
}

export function generateIncidentReport(input: {
  incident: Incident;
  auditEvents: SecurityAuditEvent[];
  redactionCount?: number;
}): { ok: true; report: IncidentReport } | { ok: false; error: string } {
  const { incident } = input;
  if (!incident || incident.id === "—") {
    return { ok: false, error: "No active incident found." };
  }

  if (!incident.approval) {
    emitWorkflowEvent({
      incidentId: incident.id,
      nodeId: "incident_report",
      eventType: "REPORT_GENERATION_FAILED",
      status: "FAILED",
      severity: "error",
      message: "Cannot generate final report before a human approval or rejection decision is recorded.",
    });
    return {
      ok: false,
      error: "A human approval or rejection decision must be recorded before generating the final incident report.",
    };
  }

  emitWorkflowEvent({
    incidentId: incident.id,
    nodeId: "incident_report",
    eventType: "REPORT_GENERATION_STARTED",
    status: "RUNNING",
    severity: "info",
    message: `Generating sanitized final incident report for ${incident.id}.`,
  });

  // Strict incident isolation: include only audit events belonging to this incident.
  const incidentAudit = input.auditEvents.filter((ev) => ev.incidentId === incident.id);
  const allowedCount = incidentAudit.filter((ev) => ev.decision === "ALLOWED").length;
  const deniedCount = incidentAudit.filter((ev) => ev.decision === "DENIED").length;

  const isApprovedAndVerified =
    incident.approval.decision === "APPROVED" &&
    incident.verification?.verdict === "PASS" &&
    !incident.verification.stale;

  const deploymentStatus = isApprovedAndVerified
    ? ("VERIFIED AND HUMAN-APPROVED — NOT DEPLOYED" as const)
    : ("NOT DEPLOYED — MANUAL RELEASE REQUIRED" as const);

  const rawReport: IncidentReport = {
    reportId: `RPT-${randomUUID().slice(0, 8).toUpperCase()}`,
    incidentId: incident.id,
    reportStatus: "GENERATED",
    createdAt: new Date().toISOString(),
    deploymentStatus,
    overview: {
      service: incident.customerFailure?.service ?? "NOT_AVAILABLE",
      initialHttpStatus: incident.customerFailure?.status ?? 0,
      createdAt: incident.startedAt ?? "NOT_AVAILABLE",
      workflowStatus: incident.approval.decision,
    },
    originalFailure: {
      eventId: incident.customerFailure?.eventId ?? "NOT_AVAILABLE",
      requestId: incident.customerFailure?.requestId ?? "NOT_AVAILABLE",
      error: incident.customerFailure?.error ?? "NOT_AVAILABLE",
      observedAt: incident.customerFailure?.observedAt ?? "NOT_AVAILABLE",
    },
    aiInvestigation: {
      provider: incident.investigation?.modelMetadata?.provider ?? "NOT_AVAILABLE",
      model: incident.investigation?.modelMetadata?.model ?? "NOT_AVAILABLE",
      status: incident.investigation?.status ?? "NOT_RUN",
      summary: incident.investigation?.summary ?? "NOT_AVAILABLE",
      elapsedMs: incident.investigation?.modelMetadata?.elapsedMs ?? 0,
      hypotheses: incident.investigation?.hypotheses ?? [],
    },
    evidenceSummary: {
      nodes: incident.investigation?.evidenceNodes ?? [],
      edges: incident.investigation?.evidenceEdges ?? [],
    },
    securityAndAudit: {
      allowedCount,
      deniedCount,
      redactionCount: input.redactionCount ?? 0,
      policyDecision: incident.policyDecision,
      auditEvents: incidentAudit,
    },
    remediationSummary: {
      proposalId: incident.proposal?.proposalId ?? "NOT_AVAILABLE",
      candidateId: incident.candidate?.candidateId ?? "NOT_AVAILABLE",
      targetId: incident.proposal?.targetId ?? "NOT_AVAILABLE",
      operation: incident.proposal?.operation ?? "NOT_AVAILABLE",
      expectedBefore: incident.proposal?.expectedBefore ?? "NOT_AVAILABLE",
      expectedAfter: incident.proposal?.expectedAfter ?? "NOT_AVAILABLE",
      baselineDigest: incident.proposal?.baselineDigest ?? "NOT_AVAILABLE",
      candidateDigest: incident.candidate?.candidateDigest ?? "NOT_AVAILABLE",
    },
    verificationResults: {
      verificationId: incident.verification?.verificationId ?? "NOT_RUN",
      verdict: incident.verification?.verdict ?? "NOT_RUN",
      stale: incident.verification?.stale ?? false,
      verifiedAt: incident.verification?.verifiedAt ?? "NOT_RUN",
      checks: incident.verification?.checks ?? [],
    },
    humanReview: {
      approvalId: incident.approval.approvalId,
      reviewerId: incident.approval.reviewerId,
      reviewerRole: incident.approval.reviewerRole,
      decision: incident.approval.decision,
      reason: incident.approval.reason,
      decidedAt: incident.approval.createdAt,
      candidateDigest: incident.approval.candidateDigest,
    },
    limitations: [
      "Synthetic local DemoStore environment only; no real payment gateway connected.",
      "Local loopback synthetic Reviewer principal used; production deployment requires authenticated SSO/mTLS identity.",
      "Single-process local JSON persistence under incident-data/.",
      "Automatic production deployment, Git commits, and GitHub PRs remain disabled.",
    ],
  };

  const sanitizedReport = redactValue(rawReport);
  const store = getReportStore();
  store.reports[incident.id] = sanitizedReport;
  persistReports(store);

  emitWorkflowEvent({
    incidentId: incident.id,
    nodeId: "incident_report",
    eventType: "REPORT_GENERATED",
    status: "COMPLETED",
    severity: "success",
    message: `Final incident report ${sanitizedReport.reportId} generated (${sanitizedReport.deploymentStatus}).`,
    metadata: { reportId: sanitizedReport.reportId, deploymentStatus: sanitizedReport.deploymentStatus },
  });

  return { ok: true, report: sanitizedReport };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderIncidentReportHtml(report: IncidentReport): string {
  const checksRows = report.verificationResults.checks
    .map(
      (c) =>
        `<tr><td>${escapeHtml(c.id)} ${escapeHtml(c.name)}</td><td>${escapeHtml(c.originalResult)}</td><td>${escapeHtml(c.candidateResult)}</td><td>${c.passed ? "PASS" : "FAIL"}</td></tr>`,
    )
    .join("");

  const evidenceRows = report.evidenceSummary.nodes
    .map(
      (n) =>
        `<li><strong>${escapeHtml(n.sourceId)}</strong> (${escapeHtml(n.sourceType)}) #${escapeHtml(n.fingerprint)}: ${escapeHtml(n.excerpt.slice(0, 180))}</li>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>CausalShield AI Report ${escapeHtml(report.reportId)} (${escapeHtml(report.incidentId)})</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 32px auto; max-width: 900px; line-height: 1.5; }
    h1, h2 { margin-bottom: 6px; }
    .banner { padding: 12px 16px; border: 2px solid #1d4ed8; background: #eff6ff; font-weight: 700; margin: 16px 0; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 20px; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
    th { background: #f1f5f9; }
    code { font-family: monospace; background: #f1f5f9; padding: 2px 5px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <button class="no-print" onclick="window.print()">Print Report</button>
  <h1>CausalShield AI — Final Incident Report</h1>
  <p>Report ID: <code>${escapeHtml(report.reportId)}</code> · Incident ID: <code>${escapeHtml(report.incidentId)}</code> · Generated: ${escapeHtml(report.createdAt)}</p>
  <div class="banner">${escapeHtml(report.deploymentStatus)}</div>

  <h2>1. Original Failure</h2>
  <p>Service: <code>${escapeHtml(report.overview.service)}</code> · HTTP ${report.overview.initialHttpStatus} · Request: <code>${escapeHtml(report.originalFailure.requestId)}</code> · Event: <code>${escapeHtml(report.originalFailure.eventId)}</code></p>
  <p>Error: ${escapeHtml(report.originalFailure.error)}</p>

  <h2>2. AI Investigation</h2>
  <p>Provider: ${escapeHtml(report.aiInvestigation.provider)} · Model: <code>${escapeHtml(report.aiInvestigation.model)}</code> · Status: <strong>${escapeHtml(report.aiInvestigation.status)}</strong> · Elapsed: ${report.aiInvestigation.elapsedMs}ms</p>
  <p>${escapeHtml(report.aiInvestigation.summary)}</p>

  <h2>3. Evidence Summary</h2>
  <ul>${evidenceRows || "<li>No evidence recorded.</li>"}</ul>

  <h2>4. Remediation &amp; Verification</h2>
  <p>Proposal: <code>${escapeHtml(report.remediationSummary.proposalId)}</code> · Candidate: <code>${escapeHtml(report.remediationSummary.candidateId)}</code> · Operation: <code>${escapeHtml(report.remediationSummary.operation)}</code> (${escapeHtml(report.remediationSummary.expectedBefore)} &rarr; ${escapeHtml(report.remediationSummary.expectedAfter)})</p>
  <p>Baseline Digest: <code>${escapeHtml(report.remediationSummary.baselineDigest)}</code><br/>Candidate Digest: <code>${escapeHtml(report.remediationSummary.candidateDigest)}</code></p>
  <p>Verification: <code>${escapeHtml(report.verificationResults.verificationId)}</code> · Verdict: <strong>${escapeHtml(report.verificationResults.verdict)}</strong></p>
  <table><thead><tr><th>Check</th><th>Original</th><th>Candidate</th><th>Result</th></tr></thead><tbody>${checksRows}</tbody></table>

  <h2>5. Human Review Decision</h2>
  <p>Decision: <strong>${escapeHtml(report.humanReview.decision)}</strong> · Approval ID: <code>${escapeHtml(report.humanReview.approvalId)}</code> · Reviewer: <code>${escapeHtml(report.humanReview.reviewerId)}</code> (${escapeHtml(report.humanReview.reviewerRole)}) · At: ${escapeHtml(report.humanReview.decidedAt)}</p>
  <p>Comment: ${escapeHtml(report.humanReview.reason)}</p>

  <h2>6. Security &amp; Audit</h2>
  <p>Allowed tool operations: ${report.securityAndAudit.allowedCount} · Denied tool operations: ${report.securityAndAudit.deniedCount} · Total incident audit events: ${report.securityAndAudit.auditEvents.length}</p>

  <h2>7. Limitations</h2>
  <ul>${report.limitations.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>
</body>
</html>`;
}
