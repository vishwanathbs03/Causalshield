import { randomUUID } from "node:crypto";
import type {
  AgentResult,
  ApprovalRecord,
  CandidateMetadata,
  EvidenceNode,
  FinalResult,
  IncidentContextPack,
  IncidentEvent,
  IncidentReport,
  InvestigationResult,
  PolicyDecision,
  RemediationProposal,
  RetryEligibility,
  VerificationResult,
} from "@/lib/contracts";
import { canRetryInvestigation, clearProviderDiagnostics } from "@/lib/hermes";
import { runBoundedInvestigation } from "@/lib/investigation/engine";
import { type PolicyResult } from "@/lib/policy";
import { getDemoStoreSnapshot, resetDemoStoreState, type IncidentRegistrationInput } from "@/lib/telemetry";
import { applyStalenessToVerification } from "@/lib/verification/verdict";
import { emitWorkflowEvent, resetWorkflowEvents } from "@/lib/workflow/events";

export type CustomerFailureSummary = {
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

export type Incident = {
  id: string;
  status: "idle" | "detected" | "running" | "ready" | "blocked" | "failed";
  startedAt?: string;
  context?: IncidentContextPack;
  events: IncidentEvent[];
  agents: AgentResult[];
  policy?: PolicyResult;
  final?: FinalResult;
  diff?: string;
  customerFailure?: CustomerFailureSummary;
  investigation?: InvestigationResult;
  proposal?: RemediationProposal;
  candidate?: CandidateMetadata;
  policyDecision?: PolicyDecision;
  verification?: VerificationResult;
  verificationHistory?: VerificationResult[];
  remediationError?: string;
  approval?: ApprovalRecord;
  report?: IncidentReport;
  cachedEvidence?: { nodes: EvidenceNode[]; unavailableSourceIds: string[] };
};

type IncidentStore = { current: Incident; running: boolean };
const INCIDENT_STORE_KEY = Symbol.for("groundmesh.oncall.incident-store.v1");
const INFLIGHT_KEY = Symbol.for("causalshield.investigation.inflight.v1");
const globalStore = globalThis as typeof globalThis & {
  [INCIDENT_STORE_KEY]?: IncidentStore;
  [INFLIGHT_KEY]?: Map<string, Promise<InvestigationResult>>;
};
// Symbol.for survives Next development module reloads and keeps every route in
// this Node process pointed at the same in-memory incident store.
const store: IncidentStore = globalStore[INCIDENT_STORE_KEY] ?? { current: { id: "—", status: "idle", events: [], agents: [] }, running: false };
globalStore[INCIDENT_STORE_KEY] = store;

export function isAutonomousIncidentEnabled(): boolean {
  return process.env.CAUSALSHIELD_ENABLE_AUTONOMOUS_INCIDENT === "true";
}

export function getIncident() {
  if (store.current.status === "idle") {
    const snapshot = getDemoStoreSnapshot();
    const failedEvents = snapshot.events.filter((event) => event.status >= 500 && event.incidentId);
    const latestFailure = failedEvents[0];
    if (latestFailure && latestFailure.incidentId) {
      const sameIncidentEvents = failedEvents.filter((event) => event.incidentId === latestFailure.incidentId);
      const firstFailure = sameIncidentEvents[sameIncidentEvents.length - 1] ?? latestFailure;
      store.current = {
        id: latestFailure.incidentId,
        status: "detected",
        startedAt: firstFailure.observedAt,
        events: [
          {
            id: firstFailure.eventId,
            at: firstFailure.observedAt,
            kind: "alert",
            label: `Customer checkout failed (HTTP ${firstFailure.status})`,
            detail: `${firstFailure.service} returned HTTP ${firstFailure.status} (${firstFailure.error ?? "Configuration error"}) · Event ${firstFailure.eventId} · Scenario v${firstFailure.scenarioVersion}`,
          },
        ],
        agents: [],
        customerFailure: {
          service: firstFailure.service,
          status: firstFailure.status,
          observedAt: firstFailure.observedAt,
          lastObservedAt: latestFailure.observedAt,
          eventId: firstFailure.eventId,
          requestId: firstFailure.requestId,
          scenarioVersion: firstFailure.scenarioVersion,
          occurrences: sameIncidentEvents.length,
          error: firstFailure.error ?? "Checkout unavailable: PAYMENTS_API_URL is not configured.",
        },
      };
    }
  }
  if (store.current.verification && store.current.candidate) {
    store.current.verification = applyStalenessToVerification(
      store.current.verification,
      store.current.candidate.candidatePath,
    );
    if (store.current.verification?.stale) {
      store.current.candidate.stale = true;
    }
  }
  return store.current;
}

export function startIncident(_origin: string) {
  if (!isAutonomousIncidentEnabled()) {
    throw new Error("Automated incident execution and GitHub PR workflows are disabled in local demo mode.");
  }
  if (store.current.verification && store.current.candidate) {
    store.current.verification = applyStalenessToVerification(
      store.current.verification,
      store.current.candidate.candidatePath,
    );
    if (store.current.verification?.stale) {
      store.current.candidate.stale = true;
    }
  }
  return store.current;
}

export function registerCustomerIncident(input: IncidentRegistrationInput): string {
  const incidentId = `INC-${randomUUID().slice(0, 6).toUpperCase()}`;
  store.current = {
    id: incidentId,
    status: "detected",
    startedAt: input.observedAt,
    events: [
      {
        id: input.eventId,
        at: input.observedAt,
        kind: "alert",
        label: `Customer checkout failed (HTTP ${input.status})`,
        detail: `${input.service} returned HTTP ${input.status} (${input.error}) · Event ${input.eventId} · Scenario v${input.scenarioVersion}`,
      },
    ],
    agents: [],
    customerFailure: {
      service: input.service,
      status: input.status,
      observedAt: input.observedAt,
      lastObservedAt: input.observedAt,
      eventId: input.eventId,
      requestId: input.requestId,
      scenarioVersion: input.scenarioVersion,
      occurrences: 1,
      error: input.error,
    },
  };
  emitWorkflowEvent({
    incidentId,
    nodeId: "incident_detection",
    eventType: "INCIDENT_CREATED",
    status: "COMPLETED",
    severity: "success",
    message: `INCIDENT DETECTED: ${input.service} returned HTTP ${input.status}`,
    metadata: {
      requestId: input.requestId,
      eventId: input.eventId,
      service: input.service,
      httpStatus: input.status,
    },
  });
  return incidentId;
}

export function recordDuplicateCustomerIncident(incidentId: string, observedAt: string) {
  if (store.current.id === incidentId && store.current.customerFailure) {
    store.current.customerFailure.occurrences += 1;
    store.current.customerFailure.lastObservedAt = observedAt;
  }
}

export function saveInvestigationResult(incidentId: string, result: InvestigationResult) {
  if (store.current.id !== incidentId) return;
  store.current.investigation = result;
  if (result.evidenceNodes.length > 0) {
    store.current.cachedEvidence = {
      nodes: result.evidenceNodes,
      unavailableSourceIds: result.unavailableSourceIds,
    };
  }
  store.current.events.push({
    id: `inv-${Date.now()}`,
    at: result.completedAt,
    kind: result.status === "SUPPORTED" ? "context" : result.status === "INCONCLUSIVE" ? "agent" : "error",
    label: `AI Investigation ${result.status}`,
    detail: `${result.summary} (${result.modelMetadata?.model ?? "unconfigured"}, ${result.modelMetadata?.elapsedMs ?? 0}ms)`,
    role: "investigator",
  });
}

export function getIncidentRetryEligibility(incidentId: string): RetryEligibility {
  const inFlightMap = globalStore[INFLIGHT_KEY];
  const inFlight = Boolean(inFlightMap?.has(incidentId));
  const investigation = store.current.id === incidentId ? store.current.investigation : undefined;
  return canRetryInvestigation({ investigation, inFlight });
}

export async function executeOrDeduplicateInvestigation(
  incidentId: string,
  _options?: { retry?: boolean },
): Promise<
  | { status: "completed" | "in_flight" | "deduplicated"; investigation: InvestigationResult }
  | {
      status: "cooldown_blocked" | "restricted_blocked";
      errorCategory: string;
      retryAfter?: string;
      retryPermitted: false;
      error: string;
      investigation?: InvestigationResult;
      retryEligibility: RetryEligibility;
    }
> {
  if (!globalStore[INFLIGHT_KEY]) {
    globalStore[INFLIGHT_KEY] = new Map();
  }
  const inFlightMap = globalStore[INFLIGHT_KEY];

  const existingPromise = inFlightMap.get(incidentId);
  if (existingPromise) {
    const investigation = await existingPromise;
    return { status: "in_flight", investigation };
  }

  const eligibility = canRetryInvestigation({
    investigation: store.current.investigation,
    inFlight: false,
  });

  if (eligibility.code === "ALREADY_SUPPORTED" && store.current.investigation) {
    return { status: "deduplicated", investigation: store.current.investigation };
  }

  if (!eligibility.allowed) {
    if (eligibility.code === "RATE_LIMITED_COOLDOWN") {
      return {
        status: "cooldown_blocked",
        errorCategory: "RATE_LIMITED",
        retryAfter: eligibility.retryAfter,
        retryPermitted: false,
        error: eligibility.reason,
        investigation: store.current.investigation,
        retryEligibility: eligibility,
      };
    }

    return {
      status: "restricted_blocked",
      errorCategory: eligibility.code,
      retryPermitted: false,
      error: eligibility.reason,
      investigation: store.current.investigation,
      retryEligibility: eligibility,
    };
  }

  const promise = runBoundedInvestigation({
    incident: store.current,
    cachedEvidence: store.current.cachedEvidence,
  }).finally(() => {
    inFlightMap.delete(incidentId);
  });

  inFlightMap.set(incidentId, promise);
  const investigation = await promise;
  saveInvestigationResult(incidentId, investigation);
  return { status: "completed", investigation };
}

export function saveRemediationResult(
  incidentId: string,
  input:
    | { ok: true; proposal: RemediationProposal; candidate: CandidateMetadata; policyDecision: PolicyDecision }
    | { ok: false; error: string; policyDecision?: PolicyDecision },
) {
  if (store.current.id !== incidentId) return;
  if (input.ok) {
    store.current.proposal = input.proposal;
    store.current.candidate = input.candidate;
    store.current.policyDecision = input.policyDecision;
    store.current.remediationError = undefined;
    store.current.verification = undefined;
    store.current.events.push({
      id: `rem-${Date.now()}`,
      at: input.candidate.createdAt,
      kind: "policy",
      label: `Remediation Candidate ${input.candidate.candidateId} Created`,
      detail: `${input.proposal.operation} on ${input.proposal.targetId} (${input.candidate.candidateDigest.slice(0, 12)}…)`,
      role: "remediator",
    });
  } else {
    store.current.remediationError = input.error;
    if (input.policyDecision) {
      store.current.policyDecision = input.policyDecision;
    }
    store.current.events.push({
      id: `rem-err-${Date.now()}`,
      at: new Date().toISOString(),
      kind: "error",
      label: "Remediation Blocked",
      detail: input.error,
      role: "remediator",
    });
  }
}

export function saveVerificationResult(incidentId: string, verification: VerificationResult) {
  if (store.current.id !== incidentId) return;
  store.current.verification = verification;
  store.current.verificationHistory = [
    verification,
    ...(store.current.verificationHistory ?? []),
  ].slice(0, 20);
  store.current.events.push({
    id: `ver-${Date.now()}`,
    at: verification.verifiedAt,
    kind: verification.verdict === "PASS" ? "verification" : "error",
    label: `Independent Verification ${verification.verdict}`,
    detail: `${verification.verificationId}: ${verification.checks.filter((c) => c.passed).length}/${verification.checks.length} checks passed`,
    role: "verifier",
  });
}

export function saveApprovalResult(incidentId: string, approval: ApprovalRecord) {
  if (store.current.id !== incidentId) return;
  store.current.approval = approval;
  store.current.status = approval.decision === "APPROVED" ? "ready" : "blocked";
  store.current.events.push({
    id: `apr-${Date.now()}`,
    at: approval.createdAt,
    kind: approval.decision === "APPROVED" ? "release" : "error",
    label: `Human Review: ${approval.decision}`,
    detail: `${approval.approvalId} by ${approval.reviewerId} — ${approval.reason}`,
  });
}

export function saveIncidentReport(incidentId: string, report: IncidentReport) {
  if (store.current.id !== incidentId) return;
  store.current.report = report;
  store.current.events.push({
    id: `rpt-${Date.now()}`,
    at: report.createdAt,
    kind: "release",
    label: `Incident Report ${report.reportId} Generated`,
    detail: report.deploymentStatus,
  });
}

export function resetIncident() {
  if (store.running) throw new Error("An incident is currently running.");
  store.current = { id: "—", status: "idle", events: [], agents: [] };
  globalStore[INFLIGHT_KEY]?.clear();
  clearProviderDiagnostics();
  resetDemoStoreState();
  resetWorkflowEvents();
  return store.current;
}

export async function resetDemo() {
  // Safe scoped reset: only resets in-memory incident state.
  // Never runs git checkout, git restore, or modifies tracked/untracked files.
  return resetIncident();
}
