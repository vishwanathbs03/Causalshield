"use client";

import type {
  WorkflowEdgeDefinition,
  WorkflowNodeDefinition,
  WorkflowNodeStatus,
} from "@/lib/workflow/contracts";

type WorkflowEdgeProps = {
  edge: WorkflowEdgeDefinition;
  sourceNode: WorkflowNodeDefinition;
  targetNode: WorkflowNodeDefinition;
  sourceStatus: WorkflowNodeStatus;
  targetStatus: WorkflowNodeStatus;
  highlighted: boolean;
};

const NODE_WIDTH = 248;
const NODE_HEIGHT = 132;

export function WorkflowEdge({
  edge,
  sourceNode,
  targetNode,
  sourceStatus,
  targetStatus,
  highlighted,
}: WorkflowEdgeProps) {
  const sameRow = Math.abs(sourceNode.y - targetNode.y) < 30;
  let x1: number;
  let y1: number;
  let x2: number;
  let y2: number;
  let path: string;

  if (sameRow) {
    const leftToRight = targetNode.x >= sourceNode.x;
    x1 = leftToRight ? sourceNode.x + NODE_WIDTH : sourceNode.x;
    y1 = sourceNode.y + NODE_HEIGHT / 2;
    x2 = leftToRight ? targetNode.x : targetNode.x + NODE_WIDTH;
    y2 = targetNode.y + NODE_HEIGHT / 2;
    const dx = Math.abs(x2 - x1) * 0.45;
    const c1x = leftToRight ? x1 + dx : x1 - dx;
    const c2x = leftToRight ? x2 - dx : x2 + dx;
    path = `M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`;
  } else {
    x1 = sourceNode.x + NODE_WIDTH / 2;
    y1 = sourceNode.y + NODE_HEIGHT;
    x2 = targetNode.x + NODE_WIDTH / 2;
    y2 = targetNode.y;
    const dy = Math.abs(y2 - y1) * 0.5;
    path = `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;
  }

  const isActive =
    sourceStatus === "COMPLETED" ||
    sourceStatus === "RUNNING" ||
    targetStatus === "RUNNING" ||
    targetStatus === "COMPLETED";
  const isAnimated = targetStatus === "RUNNING" || sourceStatus === "RUNNING";
  const isError = targetStatus === "FAILED" || sourceStatus === "FAILED";

  const strokeClass = isError
    ? "wf-edge error"
    : isActive
      ? "wf-edge active"
      : "wf-edge idle";

  return (
    <path
      key={edge.id}
      d={path}
      className={`${strokeClass} ${isAnimated ? "animated" : ""} ${highlighted ? "highlighted" : ""}`}
      fill="none"
      markerEnd={isError ? "url(#arrow-error)" : isActive ? "url(#arrow-active)" : "url(#arrow-idle)"}
    />
  );
}
