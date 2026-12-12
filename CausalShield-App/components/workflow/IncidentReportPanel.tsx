"use client";

import type { ApprovalRecord, IncidentReport } from "@/lib/contracts";

type IncidentReportPanelProps = {
  incidentId: string;
  approval?: ApprovalRecord;
  report?: IncidentReport;
  generating: boolean;
  reportError?: string;
  onGenerateReport: () => void;
};

export function IncidentReportPanel({
  incidentId,
  approval,
  report,
  generating,
  reportError,
  onGenerateReport,
}: IncidentReportPanelProps) {
  function handleDownloadJson() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${report.incidentId}-${report.reportId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="ops-detail-block" data-testid="incident-report-panel">
      <h3>INCIDENT REPORT — NODE 10</h3>

      <button
        type="button"
        className="ops-btn primary"
        disabled={!approval || generating || incidentId === "—"}
        onClick={onGenerateReport}
      >
        {generating ? "Generating Report…" : report ? "Regenerate Report" : "Generate Report"}
      </button>

      {!approval && (
        <p className="ops-muted">
          A human approval or rejection decision on Node 09 is required before generating the final incident report.
        </p>
      )}

      {reportError && (
        <div className="ops-audit-row denied">
          <strong>Report Error</strong>
          <small>{reportError}</small>
        </div>
      )}

      {report && (
        <>
          <div className="ops-audit-row allowed">
            <strong>{report.deploymentStatus}</strong>
            <small>Report ID: {report.reportId} · Generated: {new Date(report.createdAt).toLocaleTimeString()}</small>
          </div>

          <dl className="ops-kv">
            <div><dt>Incident</dt><dd>{report.incidentId}</dd></div>
            <div><dt>Service</dt><dd>{report.overview.service} (HTTP {report.overview.initialHttpStatus})</dd></div>
            <div><dt>AI Model</dt><dd>{report.aiInvestigation.model} ({report.aiInvestigation.status})</dd></div>
            <div><dt>Evidence Nodes</dt><dd>{report.evidenceSummary.nodes.length}</dd></div>
            <div><dt>Audit Events</dt><dd>{report.securityAndAudit.allowedCount} allowed / {report.securityAndAudit.deniedCount} denied</dd></div>
            <div><dt>Proposal</dt><dd>{report.remediationSummary.proposalId}</dd></div>
            <div><dt>Verification</dt><dd>{report.verificationResults.verificationId} ({report.verificationResults.verdict})</dd></div>
            <div><dt>Human Decision</dt><dd>{report.humanReview.decision} ({report.humanReview.reviewerId})</dd></div>
          </dl>

          <div className="ops-inline-actions">
            <button type="button" className="ops-btn secondary" onClick={handleDownloadJson}>
              Download JSON
            </button>
            <a
              className="ops-btn secondary"
              href={`/api/incidents/${encodeURIComponent(report.incidentId)}/report?format=html`}
              target="_blank"
              rel="noreferrer"
            >
              Print / View HTML Report
            </a>
          </div>

          <div className="ops-detail-block">
            <h3>Limitations</h3>
            <ul className="ops-mini-list">
              {report.limitations.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
