import { createHash } from "node:crypto";
import type {
  AgentPrincipal,
  EvidenceEdge,
  EvidenceNode,
  EvidenceSourceType,
  InvestigationHypothesis,
} from "@/lib/contracts";
import { executeTool, resolveSyntheticDemoPrincipal, type ToolHandler } from "@/lib/security/gateway";
import { redactString } from "@/lib/security/redaction";
import { emitWorkflowEvent } from "@/lib/workflow/events";

export type CatalogEntry = {
  sourceId: string;
  toolName: "read_evidence" | "read_runbook";
  argId: string;
  sourceType: EvidenceSourceType;
  title: string;
  provenance: string;
};

export const APPROVED_EVIDENCE_CATALOG: Record<string, CatalogEntry> = {
  "EVD-CUSTOMER-EVENT": {
    sourceId: "EVD-CUSTOMER-EVENT",
    toolName: "read_evidence",
    argId: "EVD-CUSTOMER-EVENT",
    sourceType: "customer_event",
    title: "Customer Checkout Failure Telemetry",
    provenance: "gateway:read_evidence(EVD-CUSTOMER-EVENT)",
  },
  "EVD-PREFAULT": {
    sourceId: "EVD-PREFAULT",
    toolName: "read_evidence",
    argId: "EVD-PREFAULT",
    sourceType: "pre_fault",
    title: "Pre-Fault Normal Checkout Observation",
    provenance: "gateway:read_evidence(EVD-PREFAULT)",
  },
  "EVD-CONFIG-STATE": {
    sourceId: "EVD-CONFIG-STATE",
    toolName: "read_evidence",
    argId: "EVD-CONFIG-STATE",
    sourceType: "config",
    title: "Active Synthetic Store Configuration Keys",
    provenance: "gateway:read_evidence(EVD-CONFIG-STATE)",
  },
  "EVD-CHECKOUT-CODE": {
    sourceId: "EVD-CHECKOUT-CODE",
    toolName: "read_evidence",
    argId: "EVD-CHECKOUT-CODE",
    sourceType: "code",
    title: "Checkout Handler Source (demo/checkout.ts)",
    provenance: "gateway:read_evidence(EVD-CHECKOUT-CODE)",
  },
  "EVD-RUNBOOK-CHECKOUT": {
    sourceId: "EVD-RUNBOOK-CHECKOUT",
    toolName: "read_runbook",
    argId: "checkout",
    sourceType: "runbook",
    title: "Checkout Recovery Runbook (runbooks/checkout.md)",
    provenance: "gateway:read_runbook(checkout)",
  },
};

export function sha256Fingerprint(content: string): string {
  return createHash("sha256").update(content).digest("hex").slice(0, 16);
}

export async function fetchEvidenceViaGateway(input: {
  incidentId: string;
  catalogId: string;
  principal?: AgentPrincipal;
  handlersOverride?: Partial<Record<string, ToolHandler>>;
}): Promise<{ ok: true; node: EvidenceNode } | { ok: false; node: EvidenceNode; error: string }> {
  const entry = APPROVED_EVIDENCE_CATALOG[input.catalogId];
  if (!entry) {
    throw new Error(`Evidence source '${input.catalogId}' is not in the approved catalog.`);
  }

  const principal = input.principal ?? resolveSyntheticDemoPrincipal("Investigator");
  const result = await executeTool({
    principal,
    incidentId: input.incidentId,
    toolName: entry.toolName,
    args: { id: entry.argId },
    handlersOverride: input.handlersOverride,
  });

  if (result.decision === "DENIED") {
    const unavailableExcerpt = redactString(result.error);
    return {
      ok: false,
      error: result.error,
      node: {
        sourceId: entry.sourceId,
        incidentId: input.incidentId,
        sourceType: entry.sourceType,
        title: entry.title,
        observedAt: result.auditEvent.timestamp,
        fingerprint: sha256Fingerprint(unavailableExcerpt),
        excerpt: `Unavailable: ${unavailableExcerpt}`,
        provenance: entry.provenance,
        available: false,
      },
    };
  }

  const payload = result.data as { content?: unknown; observedAt?: unknown; error?: unknown };
  if (result.auditEvent.executionOutcome === "FAILED" || typeof payload?.error === "string") {
    const errText = redactString(String(payload?.error || "Source unavailable."));
    return {
      ok: false,
      error: errText,
      node: {
        sourceId: entry.sourceId,
        incidentId: input.incidentId,
        sourceType: entry.sourceType,
        title: entry.title,
        observedAt: result.auditEvent.timestamp,
        fingerprint: sha256Fingerprint(errText),
        excerpt: `Unavailable: ${errText}`,
        provenance: entry.provenance,
        available: false,
      },
    };
  }

  const content = redactString(String(payload?.content ?? "")).slice(0, 1200);
  const observedAt =
    typeof payload?.observedAt === "string" && payload.observedAt.length > 0
      ? payload.observedAt
      : result.auditEvent.timestamp;

  return {
    ok: true,
    node: {
      sourceId: entry.sourceId,
      incidentId: input.incidentId,
      sourceType: entry.sourceType,
      title: entry.title,
      observedAt,
      fingerprint: sha256Fingerprint(content),
      excerpt: content,
      provenance: entry.provenance,
      available: true,
    },
  };
}

export async function collectInitialEvidence(input: {
  incidentId: string;
  principal?: AgentPrincipal;
  handlersOverride?: Partial<Record<string, ToolHandler>>;
}) {
  emitWorkflowEvent({
    incidentId: input.incidentId,
    nodeId: "evidence_collection",
    eventType: "EVIDENCE_COLLECTION_STARTED",
    status: "RUNNING",
    severity: "info",
    message: "Collecting approved initial evidence through Security Gateway.",
  });

  const initialIds = ["EVD-CUSTOMER-EVENT", "EVD-PREFAULT", "EVD-CONFIG-STATE"];
  const results = await Promise.all(
    initialIds.map((catalogId) =>
      fetchEvidenceViaGateway({
        incidentId: input.incidentId,
        catalogId,
        principal: input.principal,
        handlersOverride: input.handlersOverride,
      }),
    ),
  );

  const nodes: EvidenceNode[] = [];
  const unavailableSourceIds: string[] = [];

  for (const res of results) {
    nodes.push(res.node);
    if (!res.ok) {
      unavailableSourceIds.push(res.node.sourceId);
    }
  }

  const availableIds = nodes.filter((n) => n.available).map((n) => n.sourceId);
  emitWorkflowEvent({
    incidentId: input.incidentId,
    nodeId: "evidence_collection",
    eventType: "EVIDENCE_COLLECTED",
    status: "COMPLETED",
    severity: "success",
    message: `Collected ${availableIds.length} evidence source(s); ${unavailableSourceIds.length} unavailable.`,
    metadata: { availableIds, unavailableSourceIds },
  });

  return { nodes, unavailableSourceIds };
}

export function buildEvidenceGraph(
  nodes: EvidenceNode[],
  hypotheses: InvestigationHypothesis[],
): EvidenceEdge[] {
  const validNodeIds = new Set(nodes.filter((n) => n.available).map((n) => n.sourceId));
  const edges: EvidenceEdge[] = [];

  if (validNodeIds.has("EVD-CUSTOMER-EVENT") && validNodeIds.has("EVD-CONFIG-STATE")) {
    edges.push({
      id: "EDGE-EVENT-CONFIG",
      fromId: "EVD-CUSTOMER-EVENT",
      toId: "EVD-CONFIG-STATE",
      relation: "RELATED_TO",
      label: "observed during active config state",
    });
  }

  if (validNodeIds.has("EVD-PREFAULT") && validNodeIds.has("EVD-CONFIG-STATE")) {
    edges.push({
      id: "EDGE-PREFAULT-CONFIG",
      fromId: "EVD-PREFAULT",
      toId: "EVD-CONFIG-STATE",
      relation: "RELATED_TO",
      label: "prior normal baseline",
    });
  }

  for (const hyp of hypotheses) {
    for (const srcId of hyp.supportingSourceIds) {
      if (validNodeIds.has(srcId)) {
        edges.push({
          id: `EDGE-SUP-${srcId}-${hyp.hypothesisId}`,
          fromId: srcId,
          toId: hyp.hypothesisId,
          relation: "SUPPORTS",
          label: "supports hypothesis",
        });
      }
    }
    for (const srcId of hyp.contradictingSourceIds) {
      if (validNodeIds.has(srcId)) {
        edges.push({
          id: `EDGE-CON-${srcId}-${hyp.hypothesisId}`,
          fromId: srcId,
          toId: hyp.hypothesisId,
          relation: "CONTRADICTS",
          label: "contradicts hypothesis",
        });
      }
    }
  }

  return edges;
}
