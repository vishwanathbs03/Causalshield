"use client";

import type {
  CandidateMetadata,
  InvestigationResult,
  PolicyDecision,
  RemediationProposal,
} from "@/lib/contracts";

type RemediationPanelProps = {
  incidentId: string;
  investigation?: InvestigationResult;
  proposal?: RemediationProposal;
  candidate?: CandidateMetadata;
  policyDecision?: PolicyDecision;
  remediationError?: string;
  remediating: boolean;
  verifying: boolean;
  onGenerateProposal: () => void;
  onRunVerification: () => void;
};

export function RemediationPanel({
  incidentId,
  investigation,
  proposal,
  candidate,
  policyDecision,
  remediationError,
  remediating,
  verifying,
  onGenerateProposal,
  onRunVerification,
}: RemediationPanelProps) {
  const canGenerate = incidentId !== "—" && investigation?.status === "SUPPORTED";
  const canVerify = Boolean(proposal && candidate && !candidate.stale);

  return (
    <div className="ops-detail-block" data-testid="remediation-panel">
      <h3>Typed Remediation Proposal</h3>

      <div className="ops-inline-actions">
        <button
          type="button"
          className="ops-btn primary"
          disabled={!canGenerate || remediating || verifying}
          onClick={onGenerateProposal}
        >
          {remediating ? "Generating Proposal…" : "Generate Remediation Proposal"}
        </button>
        <button
          type="button"
          className="ops-btn secondary"
          disabled={!canVerify || verifying || remediating}
          onClick={onRunVerification}
        >
          {verifying ? "Verifying…" : "Run Independent Verification"}
        </button>
      </div>

      {!canGenerate && (
        <p className="ops-muted">
          Requires a <strong>SUPPORTED</strong> AI investigation before a typed remediation proposal can be generated.
        </p>
      )}

      {remediationError && (
        <div className="ops-audit-row denied">
          <strong>Remediation Blocked</strong>
          <small>{remediationError}</small>
        </div>
      )}

      {proposal && candidate && (
        <>
          <dl className="ops-kv">
            <div><dt>Proposal ID</dt><dd>{proposal.proposalId}</dd></div>
            <div><dt>Candidate ID</dt><dd>{candidate.candidateId}</dd></div>
            <div><dt>Target</dt><dd>{proposal.targetId}</dd></div>
            <div><dt>Operation</dt><dd>{proposal.operation}</dd></div>
            <div><dt>Incorrect Key</dt><dd>{proposal.expectedBefore}</dd></div>
            <div><dt>Expected Key</dt><dd>{proposal.expectedAfter}</dd></div>
            <div><dt>Policy Status</dt><dd>{policyDecision?.allowed ? "ALLOWED" : policyDecision ? "DENIED" : "VALIDATED"}</dd></div>
            <div><dt>Baseline Hash</dt><dd>{candidate.baselineDigest.slice(0, 16)}…</dd></div>
            <div><dt>Candidate Hash</dt><dd>{candidate.candidateDigest.slice(0, 16)}…</dd></div>
          </dl>

          <p className="ops-summary-box">{proposal.reason}</p>

          <div className="ops-diff-box">
            <div className="ops-diff-head">
              <strong>One-File Diff (Disposable Preview Candidate Only)</strong>
              <span>{candidate.stale ? "STALE" : "ISOLATED"}</span>
            </div>
            <div className="ops-diff-grid">
              <div>
                <small>Before (Protected Baseline)</small>
                <pre>{JSON.stringify(candidate.beforeConfig, null, 2)}</pre>
              </div>
              <div>
                <small>After (Disposable Candidate)</small>
                <pre>{JSON.stringify(candidate.afterConfig, null, 2)}</pre>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
