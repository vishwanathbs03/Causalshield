"use client";

import type { VerificationResult } from "@/lib/contracts";

type VerificationPanelProps = {
  verification?: VerificationResult;
  verifying: boolean;
  canVerify: boolean;
  onRunVerification: () => void;
};

export function VerificationPanel({
  verification,
  verifying,
  canVerify,
  onRunVerification,
}: VerificationPanelProps) {
  return (
    <div className="ops-detail-block" data-testid="verification-panel">
      <h3>Independent Verification Oracle</h3>

      <button
        type="button"
        className="ops-btn primary"
        disabled={!canVerify || verifying}
        onClick={onRunVerification}
      >
        {verifying ? "Running Verification…" : "Run Independent Verification"}
      </button>

      {!verification ? (
        <p className="ops-muted">
          {canVerify
            ? "Candidate is ready. Click Run Independent Verification to test baseline and candidate independently."
            : "Generate a remediation proposal and candidate on Node 07 first."}
        </p>
      ) : (
        <>
          <dl className="ops-kv">
            <div><dt>Verification ID</dt><dd>{verification.verificationId}</dd></div>
            <div><dt>Overall Verdict</dt><dd className={`verdict-${verification.verdict.toLowerCase()}`}>{verification.verdict}</dd></div>
            <div><dt>Baseline Digest</dt><dd>{verification.baselineDigest.slice(0, 16)}…</dd></div>
            <div><dt>Candidate Digest</dt><dd>{verification.candidateDigest.slice(0, 16)}…</dd></div>
            <div><dt>Verified At</dt><dd>{new Date(verification.verifiedAt).toLocaleTimeString()}</dd></div>
          </dl>

          {verification.stale && (
            <div className="ops-audit-row denied">
              <strong>Stale Candidate Detected</strong>
              <small>{verification.staleReason ?? "Candidate changed after verification."}</small>
            </div>
          )}

          {verification.failureExplanation && (
            <p className="ops-summary-box">{verification.failureExplanation}</p>
          )}

          <div className="ops-ver-table-wrap">
            <table className="ops-ver-table">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Original</th>
                  <th>Candidate</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {verification.checks.map((check) => (
                  <tr key={check.id}>
                    <td>
                      <strong>{check.id}</strong> {check.name}
                      <small>{check.elapsedMs}ms</small>
                    </td>
                    <td>{check.originalResult}</td>
                    <td>{check.candidateResult}</td>
                    <td>
                      <span className={`sec-badge ${check.passed ? "success" : "denied"}`}>
                        {check.passed ? "PASS" : "FAIL"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
