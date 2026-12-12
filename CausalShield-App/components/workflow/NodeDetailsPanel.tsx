"use client";

import type {
  ApprovalRecord,
  CandidateMetadata,
  IncidentReport,
  InvestigationResult,
  PolicyDecision,
  RemediationProposal,
  RetryEligibility,
  SecurityAuditEvent,
  VerificationResult,
} from "@/lib/contracts";
import type {
  WorkflowEvent,
  WorkflowNodeDefinition,
  WorkflowNodeRuntimeState,
} from "@/lib/workflow/contracts";
import { ApprovalPanel } from "@/components/workflow/ApprovalPanel";
import { EvidenceGraph } from "@/components/workflow/EvidenceGraph";
import { IncidentReportPanel } from "@/components/workflow/IncidentReportPanel";
import { RemediationPanel } from "@/components/workflow/RemediationPanel";
import { VerificationPanel } from "@/components/workflow/VerificationPanel";

type CustomerFailure = {
  service: string;
  status: number;
  observedAt: string;
  lastObservedAt: string;
  eventId: string;
  requestId: string;
  scenarioVersion: number;
  occurrences: number;
  error: string;
};

type NodeDetailsPanelProps = {
  node: WorkflowNodeDefinition;
  state: WorkflowNodeRuntimeState;
  incidentId: string;
  customerFailure?: CustomerFailure;
  investigation?: InvestigationResult;
  auditEvents: SecurityAuditEvent[];
  workflowEvents: WorkflowEvent[];
  aiAvailable: boolean;
  aiModelLabel: string;
  securityBusy: boolean;
  onRunSecurityDemo: (scenario: "allowed_evidence_read" | "blocked_shell_action") => void;
  onStartInvestigation: () => void;
  investigating: boolean;
  investigateDisabled: boolean;
  investigateLabel: string;
  retryEligibility?: RetryEligibility;
  cooldownSecondsRemaining: number;
  proposal?: RemediationProposal;
  candidate?: CandidateMetadata;
  policyDecision?: PolicyDecision;
  verification?: VerificationResult;
  remediationError?: string;
  remediating: boolean;
  verifying: boolean;
  onGenerateProposal: () => void;
  onRunVerification: () => void;
  approval?: ApprovalRecord;
  report?: IncidentReport;
  approving: boolean;
  generatingReport: boolean;
  approvalError?: string;
  reportError?: string;
  onApprove: (comment: string) => void;
  onReject: (comment: string) => void;
  onGenerateReport: () => void;
};

export function NodeDetailsPanel({
  node,
  state,
  incidentId,
  customerFailure,
  investigation,
  auditEvents,
  workflowEvents,
  aiAvailable,
  aiModelLabel,
  securityBusy,
  onRunSecurityDemo,
  onStartInvestigation,
  investigating,
  investigateDisabled,
  investigateLabel,
  retryEligibility,
  cooldownSecondsRemaining,
  proposal,
  candidate,
  policyDecision,
  verification,
  remediationError,
  remediating,
  verifying,
  onGenerateProposal,
  onRunVerification,
  approval,
  report,
  approving,
  generatingReport,
  approvalError,
  reportError,
  onApprove,
  onReject,
  onGenerateReport,
}: NodeDetailsPanelProps) {
  const nodeEvents = workflowEvents.filter((ev) => ev.nodeId === node.id).slice(-20).reverse();
  const allowedCount = auditEvents.filter((ev) => ev.decision === "ALLOWED").length;
  const deniedCount = auditEvents.filter((ev) => ev.decision === "DENIED").length;
  const redactionCount = workflowEvents.filter((ev) => ev.eventType === "SECRET_REDACTED").length;

  return (
    <aside className="ops-details" aria-label="Selected node details">
      <div className="ops-details-head">
        <div>
          <span className="ops-details-kicker">NODE {node.number} DETAILS</span>
          <h2>{node.title}</h2>
        </div>
        <span className={`wf-status-chip status-${state.status.toLowerCase().replaceAll("_", "-")}`}>
          {state.status}
        </span>
      </div>

      {!node.implemented ? (
        <div className="ops-not-impl">
          <strong>NOT IMPLEMENTED IN CURRENT PHASE</strong>
          <p>
            {node.subtitle}. This stage is reserved for Phases 5–6 and intentionally remains inactive until backend policy, proposal verification, and human approval are implemented.
          </p>
        </div>
      ) : null}

      {node.id === "incident_detection" && (
        <div className="ops-detail-block">
          <h3>Detection Summary</h3>
          <dl className="ops-kv">
            <div><dt>Incident ID</dt><dd>{incidentId}</dd></div>
            <div><dt>Service</dt><dd>{customerFailure?.service ?? "demostore-checkout"}</dd></div>
            <div><dt>HTTP Status</dt><dd>{customerFailure ? customerFailure.status : "—"}</dd></div>
            <div><dt>Request ID</dt><dd>{customerFailure?.requestId ?? "—"}</dd></div>
            <div><dt>Occurrences</dt><dd>{customerFailure?.occurrences ?? 0}</dd></div>
            <div><dt>Timestamp</dt><dd>{customerFailure ? new Date(customerFailure.observedAt).toLocaleTimeString() : "—"}</dd></div>
          </dl>
        </div>
      )}

      {node.id === "evidence_collection" && (
        <div className="ops-detail-block">
          <h3>Collected Evidence</h3>
          <dl className="ops-kv">
            <div><dt>Available Sources</dt><dd>{investigation ? investigation.evidenceNodes.filter((n) => n.available).length : 0}</dd></div>
            <div><dt>Unavailable Sources</dt><dd>{investigation ? investigation.unavailableSourceIds.length : 0}</dd></div>
          </dl>
          {investigation && investigation.evidenceNodes.length > 0 && (
            <ul className="ops-mini-list">
              {investigation.evidenceNodes.map((n) => (
                <li key={n.sourceId}>
                  <strong>{n.sourceId}</strong> — {n.title} ({n.available ? `#${n.fingerprint}` : "UNAVAILABLE"})
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {node.id === "security_gateway" && (
        <div className="ops-detail-block">
          <h3>Security Gateway &amp; Audit</h3>
          <dl className="ops-kv">
            <div><dt>Allowed Operations</dt><dd>{allowedCount}</dd></div>
            <div><dt>Denied Operations</dt><dd>{deniedCount}</dd></div>
            <div><dt>Redactions</dt><dd>{redactionCount}</dd></div>
            <div><dt>Audit Records</dt><dd>{auditEvents.length}</dd></div>
          </dl>
          <div className="ops-inline-actions">
            <button
              type="button"
              className="ops-btn secondary"
              disabled={securityBusy}
              onClick={() => onRunSecurityDemo("allowed_evidence_read")}
            >
              Test Allowed Evidence Read
            </button>
            <button
              type="button"
              className="ops-btn danger"
              disabled={securityBusy}
              onClick={() => onRunSecurityDemo("blocked_shell_action")}
            >
              Test Blocked Action
            </button>
          </div>
          {auditEvents.slice(0, 6).map((ev) => (
            <div key={ev.auditId} className={`ops-audit-row ${ev.decision.toLowerCase()}`}>
              <div className="ops-audit-top">
                <strong>{ev.action}</strong>
                <span>{ev.decision} · {ev.executionOutcome}</span>
              </div>
              <small>{ev.reason}</small>
            </div>
          ))}
        </div>
      )}

      {node.id === "ai_investigation" && (
        <div className="ops-detail-block">
          <h3>AI Investigation Details</h3>
          <dl className="ops-kv">
            <div><dt>Incident ID</dt><dd>{incidentId}</dd></div>
            <div><dt>Execution Status</dt><dd>{state.status}</dd></div>
            <div><dt>AI Provider</dt><dd>{investigation?.modelMetadata?.provider ?? (aiAvailable ? "gemini-api" : "none")}</dd></div>
            <div><dt>AI Model</dt><dd>{investigation?.modelMetadata?.model ?? (aiAvailable ? aiModelLabel : "Not configured")}</dd></div>
            {investigation?.errorCategory && <div><dt>Error Category</dt><dd>{investigation.errorCategory}</dd></div>}
            {cooldownSecondsRemaining > 0 && <div><dt>Cooldown</dt><dd>{cooldownSecondsRemaining}s remaining</dd></div>}
            <div><dt>Elapsed Time</dt><dd>{investigation?.modelMetadata ? `${investigation.modelMetadata.elapsedMs}ms` : "—"}</dd></div>
            <div><dt>Steps Used</dt><dd>{investigation?.modelMetadata?.stepsUsed ?? 0}</dd></div>
            <div><dt>Sources Examined</dt><dd>{investigation?.evidenceNodes.filter((n) => n.available).length ?? 0}</dd></div>
            <div><dt>Hypotheses</dt><dd>{investigation?.hypotheses.length ?? 0}</dd></div>
          </dl>
          {investigation?.summary && (
            <p className="ops-summary-box">{investigation.summary}</p>
          )}
          {retryEligibility && !retryEligibility.allowed && retryEligibility.code !== "ALREADY_SUPPORTED" && (
            <p className="ops-muted" style={{ color: "#fdba74", marginBottom: 8 }}>
              {retryEligibility.reason}
            </p>
          )}
          <button
            type="button"
            className="ops-btn primary"
            disabled={investigateDisabled}
            onClick={onStartInvestigation}
          >
            {investigateLabel}
          </button>
        </div>
      )}

      {node.id === "hypothesis_validation" && (
        <div className="ops-detail-block">
          <h3>Hypothesis Validation</h3>
          {!investigation || investigation.hypotheses.length === 0 ? (
            <p className="ops-muted">
              {investigation?.error || "No validated hypotheses recorded yet."}
            </p>
          ) : (
            investigation.hypotheses.map((hyp) => (
              <div key={hyp.hypothesisId} className="ops-hyp-card">
                <div className="ops-audit-top">
                  <strong>{hyp.hypothesisId}: {hyp.title}</strong>
                  <span>{hyp.uncertainty}</span>
                </div>
                <p>{hyp.explanation}</p>
                <small>Supporting: {hyp.supportingSourceIds.join(", ") || "none"}</small>
                <small>Contradicting: {hyp.contradictingSourceIds.join(", ") || "none"}</small>
                <small>Next step: {hyp.suggestedNextStep}</small>
              </div>
            ))
          )}
        </div>
      )}

      {node.id === "evidence_graph" && (
        <div className="ops-detail-block">
          <h3>Interactive Evidence Graph</h3>
          <EvidenceGraph
            incidentId={incidentId}
            nodes={investigation?.evidenceNodes ?? []}
            edges={investigation?.evidenceEdges ?? []}
            hypotheses={investigation?.hypotheses ?? []}
            investigationStatus={investigation?.status}
            investigationError={investigation?.error}
          />
        </div>
      )}

      {node.id === "remediation" && (
        <RemediationPanel
          incidentId={incidentId}
          investigation={investigation}
          proposal={proposal}
          candidate={candidate}
          policyDecision={policyDecision}
          remediationError={remediationError}
          remediating={remediating}
          verifying={verifying}
          onGenerateProposal={onGenerateProposal}
          onRunVerification={onRunVerification}
        />
      )}

      {node.id === "independent_verification" && (
        <VerificationPanel
          verification={verification}
          verifying={verifying}
          canVerify={Boolean(proposal && candidate && !candidate.stale)}
          onRunVerification={onRunVerification}
        />
      )}

      {node.id === "human_approval" && (
        <ApprovalPanel
          incidentId={incidentId}
          investigation={investigation}
          proposal={proposal}
          candidate={candidate}
          policyDecision={policyDecision}
          verification={verification}
          approval={approval}
          approving={approving}
          approvalError={approvalError}
          onApprove={onApprove}
          onReject={onReject}
        />
      )}

      {node.id === "incident_report" && (
        <IncidentReportPanel
          incidentId={incidentId}
          approval={approval}
          report={report}
          generating={generatingReport}
          reportError={reportError}
          onGenerateReport={onGenerateReport}
        />
      )}

      <div className="ops-detail-block">
        <h3>Node Activity Log ({nodeEvents.length})</h3>
        {nodeEvents.length === 0 ? (
          <p className="ops-muted">No backend events emitted for this node yet.</p>
        ) : (
          <div className="ops-node-log">
            {nodeEvents.map((ev) => (
              <div key={ev.eventId} className="ops-node-log-row">
                <time>
                  {new Date(ev.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </time>
                <span>{ev.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
