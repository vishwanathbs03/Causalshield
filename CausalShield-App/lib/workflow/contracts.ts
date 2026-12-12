import { z } from "zod";

export const WorkflowNodeIdSchema = z.enum([
  "incident_detection",
  "evidence_collection",
  "security_gateway",
  "ai_investigation",
  "hypothesis_validation",
  "evidence_graph",
  "remediation",
  "independent_verification",
  "human_approval",
  "incident_report",
]);
export type WorkflowNodeId = z.infer<typeof WorkflowNodeIdSchema>;

export const WorkflowNodeStatusSchema = z.enum([
  "PENDING",
  "RUNNING",
  "COMPLETED",
  "PARTIAL",
  "FAILED",
  "BLOCKED",
  "INCONCLUSIVE",
  "MODEL_UNAVAILABLE",
  "RATE_LIMITED",
  "QUOTA_EXHAUSTED",
  "NOT_IMPLEMENTED",
]);
export type WorkflowNodeStatus = z.infer<typeof WorkflowNodeStatusSchema>;

export const WorkflowEventTypeSchema = z.enum([
  "INCIDENT_CREATED",
  "EVIDENCE_COLLECTION_STARTED",
  "EVIDENCE_COLLECTED",
  "SECURITY_CHECK_STARTED",
  "SECURITY_ALLOWED",
  "SECURITY_DENIED",
  "SECRET_REDACTED",
  "AI_INVESTIGATION_STARTED",
  "AI_INVESTIGATION_STEP",
  "HYPOTHESIS_GENERATED",
  "HYPOTHESIS_VALIDATED",
  "EVIDENCE_GRAPH_CREATED",
  "REMEDIATION_STARTED",
  "PROPOSAL_GENERATED",
  "PROPOSAL_VALIDATED",
  "POLICY_ALLOWED",
  "POLICY_DENIED",
  "CANDIDATE_CREATED",
  "CANDIDATE_HASHED",
  "REMEDIATION_COMPLETED",
  "VERIFICATION_STARTED",
  "VERIFICATION_CHECK_COMPLETED",
  "VERIFICATION_PASSED",
  "VERIFICATION_FAILED",
  "VERIFICATION_INCONCLUSIVE",
  "BASELINE_INTEGRITY_CONFIRMED",
  "CANDIDATE_STALE",
  "VERIFICATION_COMPLETED",
  "APPROVAL_REQUESTED",
  "APPROVAL_VALIDATED",
  "APPROVAL_BLOCKED",
  "PROPOSAL_APPROVED",
  "PROPOSAL_REJECTED",
  "APPROVAL_STALE",
  "APPROVAL_COMPLETED",
  "REPORT_GENERATION_STARTED",
  "REPORT_GENERATED",
  "REPORT_EXPORT_REQUESTED",
  "REPORT_GENERATION_FAILED",
  "WORKFLOW_FAILED",
]);
export type WorkflowEventType = z.infer<typeof WorkflowEventTypeSchema>;

export const WorkflowEventSchema = z.object({
  eventId: z.string().min(1),
  seq: z.number().int().nonnegative(),
  incidentId: z.string().min(1),
  nodeId: WorkflowNodeIdSchema,
  eventType: WorkflowEventTypeSchema,
  timestamp: z.string().min(1),
  status: WorkflowNodeStatusSchema,
  severity: z.enum(["info", "success", "warning", "error"]),
  message: z.string().min(1),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type WorkflowEvent = z.infer<typeof WorkflowEventSchema>;

export type WorkflowNodeDefinition = {
  id: WorkflowNodeId;
  number: string;
  title: string;
  subtitle: string;
  icon:
    | "alert-triangle"
    | "database"
    | "shield"
    | "brain-circuit"
    | "git-branch"
    | "network"
    | "wrench"
    | "shield-check"
    | "user-check"
    | "file-text";
  x: number;
  y: number;
  implemented: boolean;
};

export type WorkflowEdgeDefinition = {
  id: string;
  source: WorkflowNodeId;
  target: WorkflowNodeId;
};

export const WORKFLOW_NODES: readonly WorkflowNodeDefinition[] = [
  {
    id: "incident_detection",
    number: "01",
    title: "INCIDENT DETECTION",
    subtitle: "Customer checkout 5xx & dedup",
    icon: "alert-triangle",
    x: 40,
    y: 70,
    implemented: true,
  },
  {
    id: "evidence_collection",
    number: "02",
    title: "EVIDENCE COLLECTION",
    subtitle: "Event, pre-fault, config, code",
    icon: "database",
    x: 330,
    y: 70,
    implemented: true,
  },
  {
    id: "security_gateway",
    number: "03",
    title: "SECURITY GATEWAY",
    subtitle: "Role matrix, redaction & audit",
    icon: "shield",
    x: 620,
    y: 70,
    implemented: true,
  },
  {
    id: "ai_investigation",
    number: "04",
    title: "AI INVESTIGATION",
    subtitle: "Bounded model reasoning",
    icon: "brain-circuit",
    x: 910,
    y: 70,
    implemented: true,
  },
  {
    id: "hypothesis_validation",
    number: "05",
    title: "HYPOTHESIS VALIDATION",
    subtitle: "Source & schema verification",
    icon: "git-branch",
    x: 910,
    y: 280,
    implemented: true,
  },
  {
    id: "evidence_graph",
    number: "06",
    title: "EVIDENCE GRAPH",
    subtitle: "Validated source relationships",
    icon: "network",
    x: 620,
    y: 280,
    implemented: true,
  },
  {
    id: "remediation",
    number: "07",
    title: "REMEDIATION",
    subtitle: "Typed proposal & preview candidate",
    icon: "wrench",
    x: 330,
    y: 280,
    implemented: true,
  },
  {
    id: "independent_verification",
    number: "08",
    title: "INDEPENDENT VERIFICATION",
    subtitle: "Hash-bound oracle checks",
    icon: "shield-check",
    x: 40,
    y: 280,
    implemented: true,
  },
  {
    id: "human_approval",
    number: "09",
    title: "HUMAN APPROVAL",
    subtitle: "Hash-bound reviewer sign-off",
    icon: "user-check",
    x: 40,
    y: 480,
    implemented: true,
  },
  {
    id: "incident_report",
    number: "10",
    title: "INCIDENT REPORT",
    subtitle: "Sanitized audit & JSON/HTML",
    icon: "file-text",
    x: 330,
    y: 480,
    implemented: true,
  },
];

export const WORKFLOW_EDGES: readonly WorkflowEdgeDefinition[] = [
  { id: "e-01-02", source: "incident_detection", target: "evidence_collection" },
  { id: "e-02-03", source: "evidence_collection", target: "security_gateway" },
  { id: "e-03-04", source: "security_gateway", target: "ai_investigation" },
  { id: "e-04-05", source: "ai_investigation", target: "hypothesis_validation" },
  { id: "e-05-06", source: "hypothesis_validation", target: "evidence_graph" },
  { id: "e-06-07", source: "evidence_graph", target: "remediation" },
  { id: "e-07-08", source: "remediation", target: "independent_verification" },
  { id: "e-08-09", source: "independent_verification", target: "human_approval" },
  { id: "e-09-10", source: "human_approval", target: "incident_report" },
];

export type WorkflowNodeRuntimeState = {
  id: WorkflowNodeId;
  status: WorkflowNodeStatus;
  lastUpdatedAt?: string;
  lastSeq: number;
  summary?: string;
};

export function mergeUniqueWorkflowEvents(
  existing: WorkflowEvent[],
  incoming: WorkflowEvent[],
): WorkflowEvent[] {
  const map = new Map<string, WorkflowEvent>();
  for (const ev of existing) {
    map.set(ev.eventId, ev);
  }
  for (const ev of incoming) {
    map.set(ev.eventId, ev);
  }
  return [...map.values()].sort((a, b) => a.seq - b.seq);
}

export type EvidenceGraphStatus = "EMPTY" | "PARTIAL" | "VALIDATED";

export function deriveEvidenceGraphStatus(input: {
  nodeCount: number;
  edgeCount: number;
  hypothesisCount: number;
  investigationStatus?: string;
}): EvidenceGraphStatus {
  if (input.nodeCount === 0) {
    return "EMPTY";
  }
  if (
    input.investigationStatus === "SUPPORTED" &&
    input.hypothesisCount > 0 &&
    input.edgeCount > 0
  ) {
    return "VALIDATED";
  }
  return "PARTIAL";
}

export function deriveNodeStates(
  events: WorkflowEvent[],
  options?: {
    hasActiveIncident?: boolean;
    investigationStatus?: string;
    hasEvidence?: boolean;
    hasValidatedHypotheses?: boolean;
  },
): Record<WorkflowNodeId, WorkflowNodeRuntimeState> {
  const states = {} as Record<WorkflowNodeId, WorkflowNodeRuntimeState>;

  for (const def of WORKFLOW_NODES) {
    states[def.id] = {
      id: def.id,
      status: def.implemented ? "PENDING" : "NOT_IMPLEMENTED",
      lastSeq: -1,
    };
  }

  // Sort chronologically by seq so older events never overwrite newer states.
  const ordered = [...events].sort((a, b) => a.seq - b.seq);

  for (const ev of ordered) {
    const def = WORKFLOW_NODES.find((n) => n.id === ev.nodeId);
    if (!def || !def.implemented) continue;

    const current = states[ev.nodeId];
    if (ev.seq < current.lastSeq) {
      continue;
    }

    current.status = ev.status;
    current.lastUpdatedAt = ev.timestamp;
    current.lastSeq = ev.seq;
    current.summary = ev.message;
  }

  if (options?.hasActiveIncident && states.incident_detection.status === "PENDING") {
    states.incident_detection.status = "COMPLETED";
    states.incident_detection.summary = "INCIDENT DETECTED";
  }

  if (options?.investigationStatus === "SUPPORTED") {
    states.ai_investigation.status = "COMPLETED";
    if (states.hypothesis_validation.status === "PENDING") {
      states.hypothesis_validation.status = "COMPLETED";
    }
    if (options.hasEvidence) {
      states.evidence_graph.status =
        options.hasValidatedHypotheses === false ? "PARTIAL" : "COMPLETED";
    }
  } else if (options?.investigationStatus === "INCONCLUSIVE") {
    states.ai_investigation.status = "INCONCLUSIVE";
    states.hypothesis_validation.status = "INCONCLUSIVE";
    if (options.hasEvidence) {
      states.evidence_graph.status = "PARTIAL";
    }
  } else if (options?.investigationStatus === "RATE_LIMITED") {
    states.ai_investigation.status = "RATE_LIMITED";
    if (options.hasEvidence) {
      states.evidence_graph.status = "PARTIAL";
    }
  } else if (options?.investigationStatus === "QUOTA_EXHAUSTED") {
    states.ai_investigation.status = "QUOTA_EXHAUSTED";
    if (options.hasEvidence) {
      states.evidence_graph.status = "PARTIAL";
    }
  } else if (options?.investigationStatus === "MODEL_UNAVAILABLE") {
    states.ai_investigation.status = "MODEL_UNAVAILABLE";
    if (options.hasEvidence) {
      states.evidence_graph.status = "PARTIAL";
    }
  } else if (
    options?.investigationStatus &&
    ["FAILED", "TIMEOUT", "INVALID_MODEL_RESPONSE"].includes(options.investigationStatus)
  ) {
    states.ai_investigation.status = "FAILED";
    if (options.hasEvidence) {
      states.evidence_graph.status = "PARTIAL";
    }
  } else if (options?.hasEvidence && states.evidence_graph.status === "PENDING") {
    states.evidence_graph.status = "PARTIAL";
  }

  return states;
}
