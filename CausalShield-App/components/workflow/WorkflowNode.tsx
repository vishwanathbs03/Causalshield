"use client";

import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Database,
  FileText,
  GitBranch,
  HelpCircle,
  Loader2,
  Network,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wrench,
  XCircle,
} from "lucide-react";
import type {
  WorkflowNodeDefinition,
  WorkflowNodeRuntimeState,
  WorkflowNodeStatus,
} from "@/lib/workflow/contracts";

type WorkflowNodeProps = {
  definition: WorkflowNodeDefinition;
  state: WorkflowNodeRuntimeState;
  selected: boolean;
  metrics: string[];
  onSelect: () => void;
};

function NodeIcon({ icon }: { icon: WorkflowNodeDefinition["icon"] }) {
  switch (icon) {
    case "alert-triangle":
      return <AlertTriangle size={16} />;
    case "database":
      return <Database size={16} />;
    case "shield":
      return <Shield size={16} />;
    case "brain-circuit":
      return <BrainCircuit size={16} />;
    case "git-branch":
      return <GitBranch size={16} />;
    case "network":
      return <Network size={16} />;
    case "wrench":
      return <Wrench size={16} />;
    case "shield-check":
      return <ShieldCheck size={16} />;
    case "user-check":
      return <UserCheck size={16} />;
    case "file-text":
      return <FileText size={16} />;
  }
}

function StatusIcon({ status }: { status: WorkflowNodeStatus }) {
  switch (status) {
    case "RUNNING":
      return <Loader2 size={13} className="ops-spin" />;
    case "COMPLETED":
      return <CheckCircle2 size={13} />;
    case "FAILED":
    case "QUOTA_EXHAUSTED":
    case "MODEL_UNAVAILABLE":
      return <XCircle size={13} />;
    case "BLOCKED":
      return <ShieldAlert size={13} />;
    case "RATE_LIMITED":
      return <Clock size={13} />;
    case "PARTIAL":
    case "INCONCLUSIVE":
      return <HelpCircle size={13} />;
    default:
      return null;
  }
}

export function WorkflowNode({
  definition,
  state,
  selected,
  metrics,
  onSelect,
}: WorkflowNodeProps) {
  const statusClass = state.status.toLowerCase().replaceAll("_", "-");

  return (
    <button
      type="button"
      className={`wf-node status-${statusClass} ${selected ? "selected" : ""}`}
      style={{ left: definition.x, top: definition.y }}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      data-testid={`workflow-node-${definition.id}`}
    >
      <div className="wf-node-head">
        <span className="wf-node-num">NODE {definition.number}</span>
        <span className={`wf-status-chip status-${statusClass}`}>
          <StatusIcon status={state.status} />
          {state.status}
        </span>
      </div>

      <div className="wf-node-title-row">
        <span className="wf-node-icon">
          <NodeIcon icon={definition.icon} />
        </span>
        <div>
          <strong>{definition.title}</strong>
          <small>{definition.subtitle}</small>
        </div>
      </div>

      {metrics.length > 0 && (
        <div className="wf-node-metrics">
          {metrics.map((line, index) => (
            <span key={index}>{line}</span>
          ))}
        </div>
      )}

      <div className="wf-node-foot">
        <span>
          {state.lastUpdatedAt
            ? new Date(state.lastUpdatedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })
            : definition.implemented
              ? "Awaiting event"
              : "Future phase"}
        </span>
      </div>
    </button>
  );
}
