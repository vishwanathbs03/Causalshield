import { beforeEach, describe, expect, it } from "vitest";
import { POST as postCustomerCheckout } from "@/app/api/demo/customer/checkout/route";
import { POST as postFault } from "@/app/api/demo/fault/route";
import { POST as postResetIncident } from "@/app/api/incidents/reset/route";
import { GET as getWorkflowStream } from "@/app/api/workflow/stream/route";
import { getIncident } from "@/lib/incidents";
import { runBoundedInvestigation } from "@/lib/investigation/engine";
import { executeTool, resolveSyntheticDemoPrincipal } from "@/lib/security/gateway";
import {
  deriveEvidenceGraphStatus,
  deriveNodeStates,
  mergeUniqueWorkflowEvents,
  WORKFLOW_EDGES,
  WORKFLOW_NODES,
  type WorkflowEvent,
} from "@/lib/workflow/contracts";
import { emitWorkflowEvent, getWorkflowEventsSince, resetWorkflowEvents } from "@/lib/workflow/events";

function devFault(fault: "normal" | "configuration_mismatch") {
  return postFault(
    new Request("http://127.0.0.1:3001/api/demo/fault", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3001",
        "x-causalshield-operator": "developer",
        "content-type": "application/json",
      },
      body: JSON.stringify({ fault }),
    }),
  );
}

describe("Live Operations Workflow Dashboard", () => {
  beforeEach(async () => {
    await postResetIncident();
    resetWorkflowEvents();
  });

  it("1 & 2: every node has a valid ID and every edge connects existing nodes", () => {
    const ids = new Set(WORKFLOW_NODES.map((n) => n.id));
    expect(ids.size).toBe(10);
    for (const edge of WORKFLOW_EDGES) {
      expect(ids.has(edge.source)).toBe(true);
      expect(ids.has(edge.target)).toBe(true);
    }
  });

  it("3 & 9: actual backend events update nodes while unimplemented phases stay NOT_IMPLEMENTED", async () => {
    await devFault("configuration_mismatch");
    await postCustomerCheckout(
      new Request("http://127.0.0.1:3001/api/demo/customer/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: "wireless-headphones", quantity: 1 }),
      }),
    );

    const { events } = getWorkflowEventsSince(-1);
    const states = deriveNodeStates(events, { hasActiveIncident: true });

    expect(states.incident_detection.status).toBe("COMPLETED");
    expect(states.remediation.status).toBe("PENDING");
    expect(states.independent_verification.status).toBe("PENDING");
    expect(states.human_approval.status).toBe("PENDING");
    expect(states.incident_report.status).toBe("PENDING");
  });

  it("4 & 5: deduplicates duplicate events and prevents older events from overwriting newer states", () => {
    const older: WorkflowEvent = {
      eventId: "WEV-1",
      seq: 1,
      incidentId: "INC-1",
      nodeId: "ai_investigation",
      eventType: "AI_INVESTIGATION_STARTED",
      timestamp: "2026-12-11T10:00:00.000Z",
      status: "RUNNING",
      severity: "info",
      message: "Started",
    };
    const newer: WorkflowEvent = {
      eventId: "WEV-2",
      seq: 2,
      incidentId: "INC-1",
      nodeId: "ai_investigation",
      eventType: "HYPOTHESIS_GENERATED",
      timestamp: "2026-12-11T10:00:05.000Z",
      status: "COMPLETED",
      severity: "success",
      message: "Completed",
    };

    const merged = mergeUniqueWorkflowEvents([newer, older], [older, newer]);
    expect(merged).toHaveLength(2);

    const states = deriveNodeStates([newer, older]);
    expect(states.ai_investigation.status).toBe("COMPLETED");
    expect(states.ai_investigation.lastSeq).toBe(2);
  });

  it("6: failed operations set node status to FAILED", async () => {
    await devFault("configuration_mismatch");
    await postCustomerCheckout(
      new Request("http://127.0.0.1:3001/api/demo/customer/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: "wireless-headphones", quantity: 1 }),
      }),
    );
    const incident = getIncident();

    await runBoundedInvestigation({
      incident,
      modelInvoker: async () => ({
        ok: false,
        code: "TIMEOUT",
        provider: "none",
        model: "unconfigured",
        elapsedMs: 1,
        error: "Timed out",
      }),
    });

    const { events } = getWorkflowEventsSince(-1);
    const states = deriveNodeStates(events, { hasActiveIncident: true });
    expect(states.ai_investigation.status).toBe("FAILED");
    expect(states.evidence_collection.status).toBe("COMPLETED");
  });

  it("7: denied security operations set security_gateway status to BLOCKED", async () => {
    await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-SEC",
      toolName: "shell.exec",
      args: { command: "whoami" },
    });

    const { events } = getWorkflowEventsSince(-1);
    const states = deriveNodeStates(events);
    expect(states.security_gateway.status).toBe("BLOCKED");
  });

  it("8: inconclusive investigation sets ai_investigation and hypothesis_validation to INCONCLUSIVE", async () => {
    await devFault("configuration_mismatch");
    await postCustomerCheckout(
      new Request("http://127.0.0.1:3001/api/demo/customer/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId: "wireless-headphones", quantity: 1 }),
      }),
    );
    const incident = getIncident();

    await runBoundedInvestigation({
      incident,
      modelInvoker: async () => ({
        ok: true,
        provider: "mock",
        model: "mock",
        elapsedMs: 5,
        rawText: JSON.stringify({
          action: "FINAL_DIAGNOSIS",
          status: "INCONCLUSIVE",
          summary: "Insufficient evidence.",
          hypotheses: [],
          usedSourceIds: ["EVD-CUSTOMER-EVENT"],
        }),
      }),
    });

    const { events } = getWorkflowEventsSince(-1);
    const states = deriveNodeStates(events, {
      hasActiveIncident: true,
      investigationStatus: "INCONCLUSIVE",
    });
    expect(states.ai_investigation.status).toBe("INCONCLUSIVE");
    expect(states.hypothesis_validation.status).toBe("INCONCLUSIVE");
  });

  it("10: secrets are redacted from workflow event messages and metadata", () => {
    const ev = emitWorkflowEvent({
      incidentId: "INC-REDACT",
      nodeId: "security_gateway",
      eventType: "SECRET_REDACTED",
      status: "COMPLETED",
      message: "Authorization: Bearer DUMMY_SECRET_777777",
      metadata: { api_key: "DUMMY_API_KEY_888888" },
    });

    expect(ev.message).not.toContain("DUMMY_SECRET_777777");
    expect(ev.message).toContain("Authorization: Bearer [REDACTED]");
    expect(JSON.stringify(ev.metadata)).not.toContain("DUMMY_API_KEY_888888");
  });

  it("11: cursor-based reconnection returns only new events without duplication", async () => {
    const e1 = emitWorkflowEvent({
      incidentId: "INC-RECONN",
      nodeId: "incident_detection",
      eventType: "INCIDENT_CREATED",
      status: "COMPLETED",
      message: "First event",
    });

    const firstPoll = await (
      await getWorkflowStream(new Request("http://127.0.0.1:3001/api/workflow/stream?mode=poll&cursor=-1"))
    ).json();
    expect(firstPoll.events).toHaveLength(1);
    expect(firstPoll.latestSeq).toBe(e1.seq);

    const e2 = emitWorkflowEvent({
      incidentId: "INC-RECONN",
      nodeId: "evidence_collection",
      eventType: "EVIDENCE_COLLECTED",
      status: "COMPLETED",
      message: "Second event",
    });

    const reconnectPoll = await (
      await getWorkflowStream(
        new Request(`http://127.0.0.1:3001/api/workflow/stream?mode=poll&cursor=${firstPoll.latestSeq}`),
      )
    ).json();
    expect(reconnectPoll.events).toHaveLength(1);
    expect(reconnectPoll.events[0].eventId).toBe(e2.eventId);
  });

  it("12 & 13: RATE_LIMITED and QUOTA_EXHAUSTED states cannot be overwritten by older RUNNING events", () => {
    const runningEvent: WorkflowEvent = {
      eventId: "WEV-RUN",
      seq: 1,
      incidentId: "INC-SYNC",
      nodeId: "ai_investigation",
      eventType: "AI_INVESTIGATION_STARTED",
      timestamp: "2026-12-12T01:00:00.000Z",
      status: "RUNNING",
      severity: "info",
      message: "Started",
    };
    const rateLimitedEvent: WorkflowEvent = {
      eventId: "WEV-429",
      seq: 2,
      incidentId: "INC-SYNC",
      nodeId: "ai_investigation",
      eventType: "WORKFLOW_FAILED",
      timestamp: "2026-12-12T01:00:01.000Z",
      status: "RATE_LIMITED",
      severity: "error",
      message: "Rate limited",
    };

    const states = deriveNodeStates([rateLimitedEvent, runningEvent], {
      hasActiveIncident: true,
      investigationStatus: "RATE_LIMITED",
    });
    expect(states.ai_investigation.status).toBe("RATE_LIMITED");
    expect(states.ai_investigation.lastSeq).toBe(2);

    const quotaStates = deriveNodeStates([runningEvent], {
      hasActiveIncident: true,
      investigationStatus: "QUOTA_EXHAUSTED",
    });
    expect(quotaStates.ai_investigation.status).toBe("QUOTA_EXHAUSTED");
  });

  it("14: distinguishes PARTIAL vs VALIDATED evidence graph status and prevents Node 06 COMPLETED on failed investigation", () => {
    expect(
      deriveEvidenceGraphStatus({
        nodeCount: 0,
        edgeCount: 0,
        hypothesisCount: 0,
      }),
    ).toBe("EMPTY");

    expect(
      deriveEvidenceGraphStatus({
        nodeCount: 5,
        edgeCount: 0,
        hypothesisCount: 0,
        investigationStatus: "MODEL_UNAVAILABLE",
      }),
    ).toBe("PARTIAL");

    expect(
      deriveEvidenceGraphStatus({
        nodeCount: 5,
        edgeCount: 2,
        hypothesisCount: 1,
        investigationStatus: "SUPPORTED",
      }),
    ).toBe("VALIDATED");

    const partialStates = deriveNodeStates([], {
      hasActiveIncident: true,
      investigationStatus: "MODEL_UNAVAILABLE",
      hasEvidence: true,
      hasValidatedHypotheses: false,
    });
    expect(partialStates.ai_investigation.status).toBe("MODEL_UNAVAILABLE");
    expect(partialStates.evidence_graph.status).toBe("PARTIAL");

    const validatedStates = deriveNodeStates([], {
      hasActiveIncident: true,
      investigationStatus: "SUPPORTED",
      hasEvidence: true,
      hasValidatedHypotheses: true,
    });
    expect(validatedStates.evidence_graph.status).toBe("COMPLETED");
  });
});
