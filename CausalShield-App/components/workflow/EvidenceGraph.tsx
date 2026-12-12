"use client";

import { useState } from "react";
import type {
  EvidenceEdge,
  EvidenceNode,
  InvestigationHypothesis,
} from "@/lib/contracts";
import { deriveEvidenceGraphStatus } from "@/lib/workflow/contracts";

type EvidenceGraphProps = {
  incidentId: string;
  nodes: EvidenceNode[];
  edges: EvidenceEdge[];
  hypotheses: InvestigationHypothesis[];
  investigationStatus?: string;
  investigationError?: string;
};

export function EvidenceGraph({
  incidentId,
  nodes,
  edges,
  hypotheses,
  investigationStatus,
  investigationError,
}: EvidenceGraphProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const graphStatus = deriveEvidenceGraphStatus({
    nodeCount: nodes.length,
    edgeCount: edges.length,
    hypothesisCount: hypotheses.length,
    investigationStatus,
  });

  if (graphStatus === "EMPTY") {
    return (
      <div className="ops-empty">
        No evidence graph nodes collected yet. Start an investigation on an active incident to populate collected source nodes and relationships.
      </div>
    );
  }

  const selectedNode = nodes.find((n) => n.sourceId === selectedId);
  const selectedHypothesis =
    graphStatus === "VALIDATED" ? hypotheses.find((h) => h.hypothesisId === selectedId) : undefined;

  return (
    <div className="evg-container" data-graph-status={graphStatus}>
      <div
        className={`evg-status-banner ${graphStatus === "VALIDATED" ? "validated" : "partial"}`}
        role="status"
      >
        <strong>
          {graphStatus === "VALIDATED"
            ? "VALIDATED EVIDENCE GRAPH"
            : "PARTIAL EVIDENCE — INVESTIGATION NOT COMPLETED"}
        </strong>
        {graphStatus === "PARTIAL" && (
          <span>
            {investigationError ||
              "Evidence sources were collected, but AI investigation and hypothesis validation did not complete."}
          </span>
        )}
      </div>

      <div className="evg-group-label">INCIDENT ROOT</div>
      <div className="evg-pill-row">
        <span className="evg-root-pill">{incidentId}</span>
      </div>

      <div className="evg-group-label">EVIDENCE SOURCES ({nodes.length})</div>
      <div className="evg-node-list">
        {nodes.map((node) => (
          <button
            key={node.sourceId}
            type="button"
            className={`evg-node-card ${selectedId === node.sourceId ? "selected" : ""} ${node.available ? "" : "unavailable"}`}
            onClick={() => setSelectedId(selectedId === node.sourceId ? null : node.sourceId)}
          >
            <div className="evg-node-top">
              <span>{node.sourceId}</span>
              <span>{node.available ? `#${node.fingerprint}` : "UNAVAILABLE"}</span>
            </div>
            <strong>{node.title}</strong>
            <small>{node.sourceType}</small>
          </button>
        ))}
      </div>

      {graphStatus === "VALIDATED" && hypotheses.length > 0 && (
        <>
          <div className="evg-group-label">HYPOTHESES ({hypotheses.length})</div>
          <div className="evg-node-list">
            {hypotheses.map((hyp) => (
              <button
                key={hyp.hypothesisId}
                type="button"
                className={`evg-node-card hypothesis ${selectedId === hyp.hypothesisId ? "selected" : ""}`}
                onClick={() => setSelectedId(selectedId === hyp.hypothesisId ? null : hyp.hypothesisId)}
              >
                <div className="evg-node-top">
                  <span>{hyp.hypothesisId}</span>
                  <span>Uncertainty: {hyp.uncertainty}</span>
                </div>
                <strong>{hyp.title}</strong>
              </button>
            ))}
          </div>
        </>
      )}

      {edges.length > 0 && (
        <>
          <div className="evg-group-label">
            {graphStatus === "VALIDATED" ? "VALIDATED RELATIONSHIPS" : "COLLECTED SOURCE RELATIONSHIPS"} ({edges.length})
          </div>
          <div className="evg-edge-list">
            {edges.map((edge) => (
              <div key={edge.id} className="evg-edge-row">
                <span>{edge.fromId}</span>
                <strong className={`rel-${edge.relation.toLowerCase()}`}>{edge.relation}</strong>
                <span>{edge.toId}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {selectedNode && (
        <div className="evg-inspector">
          <div className="evg-inspector-head">
            <strong>{selectedNode.sourceId}</strong>
            <span>{selectedNode.provenance}</span>
          </div>
          <div className="evg-inspector-meta">
            <span>Type: {selectedNode.sourceType}</span>
            <span>Fingerprint: #{selectedNode.fingerprint}</span>
            <span>
              Observed:{" "}
              {new Date(selectedNode.observedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </span>
          </div>
          <pre>{selectedNode.excerpt}</pre>
        </div>
      )}

      {selectedHypothesis && (
        <div className="evg-inspector">
          <div className="evg-inspector-head">
            <strong>{selectedHypothesis.hypothesisId}: {selectedHypothesis.title}</strong>
            <span>{selectedHypothesis.uncertainty}</span>
          </div>
          <p style={{ margin: "6px 0", fontSize: 12, lineHeight: 1.45 }}>
            {selectedHypothesis.explanation}
          </p>
          <div className="evg-inspector-meta">
            <span>Supporting: {selectedHypothesis.supportingSourceIds.join(", ") || "none"}</span>
            <span>Contradicting: {selectedHypothesis.contradictingSourceIds.join(", ") || "none"}</span>
            <span>Next: {selectedHypothesis.suggestedNextStep}</span>
          </div>
        </div>
      )}
    </div>
  );
}
