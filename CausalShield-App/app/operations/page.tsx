"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import {
  deriveNodeStates,
  mergeUniqueWorkflowEvents,
  WORKFLOW_NODES,
  type WorkflowEvent,
  type WorkflowNodeId,
} from "@/lib/workflow/contracts";
import { LiveExecutionLog } from "@/components/workflow/LiveExecutionLog";
import { NodeDetailsPanel } from "@/components/workflow/NodeDetailsPanel";
import { SystemDiagnosticsPanel } from "@/components/workflow/SystemDiagnosticsPanel";
import { WorkflowCanvas } from "@/components/workflow/WorkflowCanvas";
import { WorkflowStatusBar } from "@/components/workflow/WorkflowStatusBar";
import { WorkflowToolbar } from "@/components/workflow/WorkflowToolbar";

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

type IncidentResponse = {
  id: string;
  status: "idle" | "detected" | "running" | "ready" | "blocked" | "failed";
  startedAt?: string;
  customerFailure?: CustomerFailure;
  investigation?: InvestigationResult;
  proposal?: RemediationProposal;
  candidate?: CandidateMetadata;
  policyDecision?: PolicyDecision;
  verification?: VerificationResult;
  remediationError?: string;
  approval?: ApprovalRecord;
  report?: IncidentReport;
  audit?: SecurityAuditEvent[];
  retryEligibility?: RetryEligibility;
};

type HermesHealthResponse = {
  available: boolean;
  mode?: string;
  reason?: string;
  aiProvider?: {
    available: boolean;
    mode?: string;
    model?: string;
    reason?: string;
    diagnostics?: {
      provider: string;
      model: string;
      configured: boolean;
      lastStatusCode?: number;
      lastErrorCategory?: string;
      lastMessage?: string;
      authMethod?: string;
      endpoint?: string;
      googleErrorStatus?: string;
      errorReason?: string;
      errorService?: string;
      errorMethod?: string;
      quotaMetric?: string;
      quotaId?: string;
      retryDelayText?: string;
      lastSuccessAt?: string;
      lastFailureAt?: string;
      retryAfter?: string;
      retryAttemptsUsed: number;
      manualRetryAvailable: boolean;
      stubMode?: string;
      modelDiscoveryStatus?: "PASS" | "FAIL" | "NOT_RUN";
      generateContentPermission?: "PASS" | "FAIL" | "NOT_RUN";
      diagnosticSummary?: string;
      environment?: {
        apiKeyStatus: "Configured" | "Missing";
        runtimeKeyMatchesEnvFile: "Yes" | "No" | "Unknown";
        envStatusCode: string;
        multipleKeySourcesFound: boolean;
        googleApiKeyUsedInstead: boolean;
        projectIdentity: "Unavailable";
        projectIdentityNote: string;
      };
    };
  };
};

export default function LiveOperationsPage() {
  const [activeSection, setActiveSection] = useState<"operations" | "incidents" | "reports">("operations");
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sec = params.get("section");
    const openDiag = params.get("diagnostics") === "1";
    queueMicrotask(() => {
      if (sec === "operations" || sec === "incidents" || sec === "reports") {
        setActiveSection(sec);
      }
      if (openDiag) {
        setDiagnosticsOpen(true);
      }
    });
  }, []);
  const [checkingProvider, setCheckingProvider] = useState(false);
  const [incident, setIncident] = useState<IncidentResponse>({ id: "—", status: "idle" });
  const [auditEvents, setAuditEvents] = useState<SecurityAuditEvent[]>([]);
  const [hermes, setHermes] = useState<HermesHealthResponse>({ available: false });
  const [workflowEvents, setWorkflowEvents] = useState<WorkflowEvent[]>([]);
  const [backendConnected, setBackendConnected] = useState(true);
  const [sseConnected, setSseConnected] = useState(false);

  const [selectedNodeId, setSelectedNodeId] = useState<WorkflowNodeId>("incident_detection");
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 24, y: 20 });

  const [investigating, setInvestigating] = useState(false);
  const [remediating, setRemediating] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [approving, setApproving] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [approvalError, setApprovalError] = useState("");
  const [reportError, setReportError] = useState("");
  const [resetting, setResetting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [securityBusy, setSecurityBusy] = useState(false);
  const [bannerError, setBannerError] = useState("");

  const cursorRef = useRef(-1);

  const refreshState = useCallback(async () => {
    try {
      const [incRes, secRes, hermesRes, pollRes] = await Promise.all([
        fetch("/api/incidents/current", { cache: "no-store" }),
        fetch("/api/security/events", { cache: "no-store" }),
        fetch("/api/hermes/health", { cache: "no-store" }),
        fetch(`/api/workflow/stream?mode=poll&cursor=${cursorRef.current}`, { cache: "no-store" }),
      ]);

      if (incRes.ok) {
        setIncident((await incRes.json()) as IncidentResponse);
      }
      if (secRes.ok) {
        const secData = (await secRes.json()) as { events: SecurityAuditEvent[] };
        setAuditEvents(secData.events ?? []);
      }
      if (hermesRes.ok) {
        setHermes((await hermesRes.json()) as HermesHealthResponse);
      }
      if (pollRes.ok) {
        const pollData = (await pollRes.json()) as { events: WorkflowEvent[]; latestSeq: number };
        if (pollData.events.length > 0) {
          cursorRef.current = Math.max(cursorRef.current, pollData.latestSeq);
          setWorkflowEvents((prev) => mergeUniqueWorkflowEvents(prev, pollData.events));
        }
      }
      setBackendConnected(true);
    } catch {
      setBackendConnected(false);
    }
  }, []);

  useEffect(() => {
    void refreshState();
    const timer = window.setInterval(() => void refreshState(), 2500);
    return () => window.clearInterval(timer);
  }, [refreshState]);

  useEffect(() => {
    let source: EventSource | null = null;
    let reconnectTimer: number | undefined;
    let closed = false;

    const connect = () => {
      if (closed) return;
      source = new EventSource(`/api/workflow/stream?cursor=${cursorRef.current}`);
      source.onopen = () => {
        setSseConnected(true);
        setBackendConnected(true);
      };
      source.onmessage = (msg) => {
        try {
          const event = JSON.parse(msg.data) as WorkflowEvent;
          cursorRef.current = Math.max(cursorRef.current, event.seq);
          setWorkflowEvents((prev) => mergeUniqueWorkflowEvents(prev, [event]));
        } catch {
          // Ignore malformed keepalive/frame
        }
      };
      source.onerror = () => {
        setSseConnected(false);
        source?.close();
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      source?.close();
    };
  }, []);

  const activeCooldownIso =
    hermes.aiProvider?.diagnostics?.retryAfter ?? incident.investigation?.retryAfter;

  useEffect(() => {
    if (!activeCooldownIso) return;
    const expiry = Date.parse(activeCooldownIso);
    if (!Number.isFinite(expiry) || expiry <= Date.now()) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= expiry) {
        window.clearInterval(timer);
        void refreshState();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCooldownIso, refreshState]);

  async function handleTriggerCheckout() {
    setCheckoutBusy(true);
    setBannerError("");
    try {
      await fetch("/api/demo/customer/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: "wireless-headphones", quantity: 1 }),
      });
      await refreshState();
    } catch {
      setBannerError("Unable to reach customer checkout endpoint.");
    } finally {
      setCheckoutBusy(false);
    }
  }

  async function handleStartInvestigation() {
    if (incident.id === "—" || investigateDisabled) return;
    setInvestigating(true);
    setBannerError("");
    setSelectedNodeId("ai_investigation");
    try {
      const isRetry = Boolean(
        incident.investigation && incident.investigation.status !== "SUPPORTED",
      );
      const response = await fetch(`/api/incidents/${encodeURIComponent(incident.id)}/investigate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(isRetry ? { retry: true } : {}),
      });
      if (!response.ok) {
        const err = (await response.json()) as { error?: string };
        setBannerError(err.error || "Investigation request failed.");
      }
      await refreshState();
    } catch {
      setBannerError("Investigation endpoint is unreachable.");
    } finally {
      setInvestigating(false);
    }
  }

  async function handleGenerateProposal() {
    if (incident.id === "—") return;
    setRemediating(true);
    setBannerError("");
    setSelectedNodeId("remediation");
    try {
      const response = await fetch(`/api/incidents/${encodeURIComponent(incident.id)}/remediate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        const err = (await response.json()) as { error?: string };
        setBannerError(err.error || "Remediation proposal failed.");
      }
      await refreshState();
    } catch {
      setBannerError("Remediation endpoint is unreachable.");
    } finally {
      setRemediating(false);
    }
  }

  async function handleRunVerification() {
    if (incident.id === "—") return;
    setVerifying(true);
    setBannerError("");
    setSelectedNodeId("independent_verification");
    try {
      const response = await fetch(`/api/incidents/${encodeURIComponent(incident.id)}/verify`, {
        method: "POST",
      });
      if (!response.ok) {
        const err = (await response.json()) as { error?: string };
        setBannerError(err.error || "Verification failed.");
      }
      await refreshState();
    } catch {
      setBannerError("Verification endpoint is unreachable.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleReviewDecision(kind: "approve" | "reject", comment: string) {
    if (incident.id === "—" || !incident.proposal || !incident.candidate) return;
    setApproving(true);
    setApprovalError("");
    setSelectedNodeId("human_approval");
    try {
      const response = await fetch(`/api/incidents/${encodeURIComponent(incident.id)}/${kind}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          proposalId: incident.proposal.proposalId,
          candidateId: incident.candidate.candidateId,
          verificationId: incident.verification?.verificationId ?? "NOT_RUN",
          candidateDigest: incident.verification?.candidateDigest ?? incident.candidate.candidateDigest,
          confirmed: true,
          ...(comment.trim() ? { comment: comment.trim() } : {}),
        }),
      });
      if (!response.ok) {
        const err = (await response.json()) as { error?: string };
        setApprovalError(err.error || `Unable to ${kind} proposal.`);
      }
      await refreshState();
    } catch {
      setApprovalError("Review endpoint is unreachable.");
    } finally {
      setApproving(false);
    }
  }

  async function handleGenerateReport() {
    if (incident.id === "—") return;
    setGeneratingReport(true);
    setReportError("");
    setSelectedNodeId("incident_report");
    try {
      const response = await fetch(`/api/incidents/${encodeURIComponent(incident.id)}/report`, {
        method: "POST",
      });
      if (!response.ok) {
        const err = (await response.json()) as { error?: string };
        setReportError(err.error || "Unable to generate report.");
      }
      await refreshState();
    } catch {
      setReportError("Report endpoint is unreachable.");
    } finally {
      setGeneratingReport(false);
    }
  }

  async function handleReset() {
    setResetting(true);
    setBannerError("");
    try {
      const response = await fetch("/api/incidents/reset", { method: "POST" });
      if (!response.ok) {
        setBannerError("Reset is blocked while an incident is running.");
      } else {
        cursorRef.current = -1;
        setWorkflowEvents([]);
        setSelectedNodeId("incident_detection");
        await refreshState();
      }
    } catch {
      setBannerError("Reset endpoint is unreachable.");
    } finally {
      setResetting(false);
    }
  }

  async function handleCheckProvider() {
    setCheckingProvider(true);
    try {
      await fetch("/api/hermes/health", { method: "POST" });
      await refreshState();
    } finally {
      setCheckingProvider(false);
    }
  }

  async function handleRunSecurityDemo(scenario: "allowed_evidence_read" | "blocked_shell_action") {
    setSecurityBusy(true);
    setBannerError("");
    try {
      await fetch("/api/security/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scenario }),
      });
      await refreshState();
    } catch {
      setBannerError("Security gateway endpoint is unreachable.");
    } finally {
      setSecurityBusy(false);
    }
  }

  const nodeStates = useMemo(
    () =>
      deriveNodeStates(workflowEvents, {
        hasActiveIncident: incident.id !== "—",
        investigationStatus: incident.investigation?.status,
        hasEvidence: Boolean(incident.investigation && incident.investigation.evidenceNodes.length > 0),
        hasValidatedHypotheses: Boolean(
          incident.investigation &&
            incident.investigation.status === "SUPPORTED" &&
            incident.investigation.hypotheses.length > 0 &&
            incident.investigation.evidenceEdges.length > 0,
        ),
      }),
    [workflowEvents, incident.id, incident.investigation],
  );

  const aiAvailable = Boolean(hermes.aiProvider?.available || hermes.available);
  const aiModelLabel = hermes.aiProvider?.model || hermes.mode || "Not Configured";

  const nodeMetrics = useMemo<Record<WorkflowNodeId, string[]>>(() => {
    const allowed = auditEvents.filter((e) => e.decision === "ALLOWED").length;
    const denied = auditEvents.filter((e) => e.decision === "DENIED").length;
    const redacted = workflowEvents.filter((e) => e.eventType === "SECRET_REDACTED").length;
    const inv = incident.investigation;
    return {
      incident_detection: [
        `ID: ${incident.id}`,
        incident.customerFailure ? `HTTP ${incident.customerFailure.status} · ${incident.customerFailure.occurrences}x` : "No active failure",
      ],
      evidence_collection: [
        `Sources: ${inv ? inv.evidenceNodes.filter((n) => n.available).length : 0} available`,
        `Missing: ${inv ? inv.unavailableSourceIds.length : 0}`,
      ],
      security_gateway: [
        `Allowed: ${allowed} · Denied: ${denied}`,
        `Redacted: ${redacted} · Audit: ${auditEvents.length}`,
      ],
      ai_investigation: [
        `Model: ${inv?.modelMetadata?.model ?? (aiAvailable ? aiModelLabel : "Unconfigured")}`,
        `Steps: ${inv?.modelMetadata?.stepsUsed ?? 0} · ${inv?.modelMetadata ? `${inv.modelMetadata.elapsedMs}ms` : "Idle"}`,
      ],
      hypothesis_validation: [
        `Hypotheses: ${inv?.hypotheses.length ?? 0}`,
        `Result: ${inv?.status ?? "Pending"}`,
      ],
      evidence_graph: [
        `Nodes: ${inv?.evidenceNodes.length ?? 0}`,
        `Edges: ${inv?.evidenceEdges.length ?? 0}`,
      ],
      remediation: [
        incident.proposal ? `Proposal: ${incident.proposal.proposalId}` : "Awaiting supported diagnosis",
        incident.candidate ? `Candidate: ${incident.candidate.candidateId}` : "No candidate yet",
      ],
      independent_verification: [
        incident.verification ? `Verdict: ${incident.verification.verdict}` : "Awaiting candidate",
        incident.verification
          ? `${incident.verification.checks.filter((c) => c.passed).length}/${incident.verification.checks.length} checks`
          : "0 checks run",
      ],
      human_approval: [
        incident.approval ? `Decision: ${incident.approval.decision}` : "Pending human review",
        incident.approval ? `Reviewer: ${incident.approval.reviewerId}` : "Verification required",
      ],
      incident_report: [
        incident.report ? `Report: ${incident.report.reportId}` : "Not generated",
        incident.report ? "JSON & HTML ready" : "Awaiting human decision",
      ],
    };
  }, [incident, auditEvents, workflowEvents, aiAvailable, aiModelLabel]);

  const selectedNodeDef = WORKFLOW_NODES.find((n) => n.id === selectedNodeId) ?? WORKFLOW_NODES[0]!;
  const cooldownSecondsRemaining = activeCooldownIso
    ? Math.max(0, Math.ceil((Date.parse(activeCooldownIso) - nowMs) / 1000))
    : 0;
  const inCooldown = cooldownSecondsRemaining > 0;
  const retryEligibility = incident.retryEligibility;
  const backendBlocked = Boolean(
    retryEligibility && !retryEligibility.allowed && retryEligibility.code !== "RATE_LIMITED_COOLDOWN",
  );
  const investigateDisabled =
    investigating ||
    incident.id === "—" ||
    inCooldown ||
    backendBlocked ||
    nodeStates.ai_investigation.status === "RUNNING";

  const investigateLabel = investigating || nodeStates.ai_investigation.status === "RUNNING"
    ? "Investigating…"
    : inCooldown
      ? `Cooldown (${cooldownSecondsRemaining}s)…`
      : retryEligibility && !retryEligibility.allowed
        ? retryEligibility.buttonLabel
        : incident.investigation
          ? "Retry Investigation"
          : "Start Investigation";

  const workflowStateLabel =
    investigating || nodeStates.ai_investigation.status === "RUNNING"
      ? "RUNNING"
      : incident.investigation?.status ?? (incident.id !== "—" ? "INCIDENT_DETECTED" : "IDLE");

  const allowedCount = auditEvents.filter((e) => e.decision === "ALLOWED").length;
  const deniedCount = auditEvents.filter((e) => e.decision === "DENIED").length;
  const runningNode = WORKFLOW_NODES.find((n) => nodeStates[n.id]?.status === "RUNNING");
  const activeNodeLabel = runningNode
    ? `${runningNode.number} — ${runningNode.title}`
    : `${selectedNodeDef.number} — ${selectedNodeDef.title}`;
  const lastUpdatedAt =
    workflowEvents.length > 0 ? workflowEvents[workflowEvents.length - 1]?.timestamp : undefined;

  return (
    <div className="ops-shell">
      <WorkflowStatusBar
        incidentId={incident.id}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        diagnosticsOpen={diagnosticsOpen}
        onToggleDiagnostics={() => setDiagnosticsOpen((prev) => !prev)}
      />

      <SystemDiagnosticsPanel
        open={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
        backendConnected={backendConnected}
        sseConnected={sseConnected}
        aiAvailable={aiAvailable}
        aiProvider={hermes.aiProvider?.mode ?? hermes.mode ?? "none"}
        aiModelLabel={aiModelLabel}
        aiError={incident.investigation?.error ?? hermes.aiProvider?.diagnostics?.lastMessage ?? hermes.aiProvider?.reason ?? hermes.reason}
        providerDiagnostics={hermes.aiProvider?.diagnostics}
        checkingProvider={checkingProvider}
        onCheckProvider={() => void handleCheckProvider()}
        allowedCount={allowedCount}
        deniedCount={deniedCount}
        auditCount={auditEvents.length}
        incidentId={incident.id}
        workflowState={workflowStateLabel}
        activeNodeLabel={activeNodeLabel}
        lastUpdatedAt={lastUpdatedAt}
      />

      <WorkflowToolbar
        incidentId={incident.id}
        investigating={investigating}
        investigateDisabled={investigateDisabled}
        investigateLabel={investigateLabel}
        resetting={resetting}
        checkoutBusy={checkoutBusy}
        zoom={zoom}
        onInvestigate={() => void handleStartInvestigation()}
        onTriggerCheckout={() => void handleTriggerCheckout()}
        onReset={() => void handleReset()}
        onZoomIn={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
        onZoomOut={() => setZoom((z) => Math.max(0.55, Number((z - 0.1).toFixed(2))))}
        onFitView={() => {
          setZoom(0.84);
          setPan({ x: 16, y: 12 });
        }}
        onResetView={() => {
          setZoom(0.92);
          setPan({ x: 24, y: 20 });
        }}
      />

      {bannerError && (
        <div className="ops-banner-error" role="status">
          {bannerError}
        </div>
      )}

      {activeSection === "operations" && (
        <div className="ops-workspace">
          <WorkflowCanvas
            nodeStates={nodeStates}
            selectedNodeId={selectedNodeId}
            nodeMetrics={nodeMetrics}
            zoom={zoom}
            pan={pan}
            onZoomChange={setZoom}
            onPanChange={setPan}
            onSelectNode={setSelectedNodeId}
          />
          <NodeDetailsPanel
            node={selectedNodeDef}
            state={nodeStates[selectedNodeDef.id]}
            incidentId={incident.id}
            customerFailure={incident.customerFailure}
            investigation={incident.investigation}
            auditEvents={auditEvents}
            workflowEvents={workflowEvents}
            aiAvailable={aiAvailable}
            aiModelLabel={aiModelLabel}
            securityBusy={securityBusy}
            onRunSecurityDemo={(s) => void handleRunSecurityDemo(s)}
            onStartInvestigation={() => void handleStartInvestigation()}
            investigating={investigating}
            investigateDisabled={investigateDisabled}
            investigateLabel={investigateLabel}
            retryEligibility={retryEligibility}
            cooldownSecondsRemaining={cooldownSecondsRemaining}
            proposal={incident.proposal}
            candidate={incident.candidate}
            policyDecision={incident.policyDecision}
            verification={incident.verification}
            remediationError={incident.remediationError}
            remediating={remediating}
            verifying={verifying}
            onGenerateProposal={() => void handleGenerateProposal()}
            onRunVerification={() => void handleRunVerification()}
            approval={incident.approval}
            report={incident.report}
            approving={approving}
            generatingReport={generatingReport}
            approvalError={approvalError}
            reportError={reportError}
            onApprove={(comment) => void handleReviewDecision("approve", comment)}
            onReject={(comment) => void handleReviewDecision("reject", comment)}
            onGenerateReport={() => void handleGenerateReport()}
          />
        </div>
      )}

      {activeSection === "incidents" && (
        <section className="ops-subview" aria-label="Incidents view">
          <h2>CausalShield AI — Active Incident Telemetry</h2>
          {incident.id === "—" ? (
            <p className="ops-muted">No active incident. Use DemoStore or Test Customer Checkout to trigger a synthetic failure.</p>
          ) : (
            <div className="ops-detail-block">
              <dl className="ops-kv">
                <div><dt>Incident ID</dt><dd>{incident.id}</dd></div>
                <div><dt>Status</dt><dd>{incident.status}</dd></div>
                <div><dt>Service</dt><dd>{incident.customerFailure?.service ?? "—"}</dd></div>
                <div><dt>HTTP Status</dt><dd>{incident.customerFailure?.status ?? "—"}</dd></div>
                <div><dt>Occurrences</dt><dd>{incident.customerFailure?.occurrences ?? 0}</dd></div>
                <div><dt>Error</dt><dd>{incident.customerFailure?.error ?? "—"}</dd></div>
              </dl>
            </div>
          )}
        </section>
      )}

      {activeSection === "reports" && (
        <section className="ops-subview" aria-label="Reports view">
          <h2>CausalShield AI — Investigation &amp; Security Audit Summary</h2>
          <p className="ops-muted">
            Current investigation status: <strong>{incident.investigation?.status ?? "NOT_STARTED"}</strong> · Audit records: <strong>{auditEvents.length}</strong> · Workflow events: <strong>{workflowEvents.length}</strong>
          </p>
          {incident.investigation && (
            <div className="ops-detail-block">
              <p>{incident.investigation.summary}</p>
            </div>
          )}
          <div className="ops-detail-block" style={{ marginTop: 16 }}>
            <h3>SECURITY DECISION TIMELINE</h3>
            {auditEvents.length === 0 ? (
              <p className="ops-muted">No security gateway decisions recorded yet.</p>
            ) : (
              auditEvents.slice(0, 10).map((ev) => (
                <div key={ev.auditId} className={`ops-audit-row ${ev.decision.toLowerCase()}`}>
                  <div className="ops-audit-top">
                    <strong>{ev.action}</strong>
                    <span>{ev.decision} · {ev.executionOutcome}</span>
                  </div>
                  <small>{ev.reason}</small>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      <LiveExecutionLog events={workflowEvents} />
    </div>
  );
}
