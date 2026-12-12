"use client";

import { useState } from "react";
import type {
  ApprovalRecord,
  CandidateMetadata,
  InvestigationResult,
  PolicyDecision,
  RemediationProposal,
  VerificationResult,
} from "@/lib/contracts";

type ApprovalPanelProps = {
  incidentId: string;
  investigation?: InvestigationResult;
  proposal?: RemediationProposal;
  candidate?: CandidateMetadata;
  policyDecision?: PolicyDecision;
  verification?: VerificationResult;
  approval?: ApprovalRecord;
  approving: boolean;
  approvalError?: string;
  onApprove: (comment: string) => void;
  onReject: (comment: string) => void;
};

export function ApprovalPanel({
  incidentId,
  investigation,
  proposal,
  candidate,
  policyDecision,
  verification,
  approval,
  approving,
  approvalError,
  onApprove,
  onReject,
}: ApprovalPanelProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [comment, setComment] = useState("");

  const canApprove =
    Boolean(
      incidentId !== "—" &&
        investigation?.status === "SUPPORTED" &&
        proposal &&
        policyDecision?.allowed &&
        candidate &&
        !candidate.stale &&
        verification?.verdict === "PASS" &&
        !verification.stale &&
        !approval &&
        confirmed,
    );

  const canReject = Boolean(
    incidentId !== "—" && proposal && candidate && !approval && confirmed,
  );

  return (
    <div className="ops-detail-block" data-testid="approval-panel">
      <h3>HUMAN REVIEW — NODE 09</h3>

      {!proposal || !candidate ? (
        <p className="ops-muted">
          Pending remediation proposal and independent verification on Nodes 07–08 before human review.
        </p>
      ) : (
        <>
          <dl className="ops-kv">
            <div><dt>Incident ID</dt><dd>{incidentId}</dd></div>
            <div><dt>Proposal ID</dt><dd>{proposal.proposalId}</dd></div>
            <div><dt>Candidate ID</dt><dd>{candidate.candidateId}</dd></div>
            <div><dt>Proposed Fix</dt><dd>{proposal.expectedBefore} → {proposal.expectedAfter}</dd></div>
            <div><dt>Policy Decision</dt><dd>{policyDecision?.allowed ? "ALLOWED" : "DENIED"}</dd></div>
            <div><dt>Verification ID</dt><dd>{verification?.verificationId ?? "NOT_RUN"}</dd></div>
            <div>
              <dt>Verification Verdict</dt>
              <dd className={verification ? `verdict-${verification.verdict.toLowerCase()}` : ""}>
                {verification ? `${verification.verdict} (${verification.checks.filter((c) => c.passed).length}/${verification.checks.length})` : "NOT_RUN"}
              </dd>
            </div>
            <div><dt>Baseline Digest</dt><dd>{candidate.baselineDigest.slice(0, 16)}…</dd></div>
            <div><dt>Candidate Digest</dt><dd>{candidate.candidateDigest.slice(0, 16)}…</dd></div>
          </dl>

          {investigation?.summary && (
            <p className="ops-summary-box">{investigation.summary}</p>
          )}

          {approvalError && (
            <div className="ops-audit-row denied">
              <strong>Review Action Blocked</strong>
              <small>{approvalError}</small>
            </div>
          )}

          {approval ? (
            <div className={`ops-audit-row ${approval.decision === "APPROVED" ? "allowed" : "denied"}`}>
              <div className="ops-audit-top">
                <strong>{approval.decision}</strong>
                <span>{approval.approvalId}</span>
              </div>
              <small>Reviewer: {approval.reviewerId} ({approval.reviewerRole})</small>
              <small>Candidate Digest: {approval.candidateDigest.slice(0, 16)}…</small>
              <small>Decided At: {new Date(approval.createdAt).toLocaleTimeString()}</small>
              <small>Reason: {approval.reason}</small>
              <small>Status: {approval.decision === "APPROVED" ? "VERIFIED AND HUMAN-APPROVED — NOT DEPLOYED" : "REJECTED — NO RELEASE"}</small>
            </div>
          ) : (
            <div className="ops-review-form">
              <label className="ops-review-check">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  disabled={approving}
                />
                <span>
                  I confirm I am reviewing exact candidate digest <code>{candidate.candidateDigest.slice(0, 12)}…</code> (verification: <strong>{verification?.verdict ?? "NOT_RUN"}</strong>). No automatic deployment will occur.
                </span>
              </label>

              <textarea
                className="ops-review-textarea"
                rows={2}
                placeholder="Optional review comment or rejection reason…"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                disabled={approving}
              />

              <div className="ops-inline-actions">
                <button
                  type="button"
                  className="ops-btn primary"
                  disabled={!canApprove || approving}
                  onClick={() => onApprove(comment)}
                >
                  {approving ? "Recording…" : "APPROVE VERIFIED PROPOSAL"}
                </button>
                <button
                  type="button"
                  className="ops-btn danger"
                  disabled={!canReject || approving}
                  onClick={() => onReject(comment)}
                >
                  REJECT PROPOSAL
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
