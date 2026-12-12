"use client";

import { useRef, useState } from "react";
import {
  WORKFLOW_EDGES,
  WORKFLOW_NODES,
  type WorkflowNodeId,
  type WorkflowNodeRuntimeState,
} from "@/lib/workflow/contracts";
import { WorkflowEdge } from "@/components/workflow/WorkflowEdge";
import { WorkflowNode } from "@/components/workflow/WorkflowNode";

type WorkflowCanvasProps = {
  nodeStates: Record<WorkflowNodeId, WorkflowNodeRuntimeState>;
  selectedNodeId: WorkflowNodeId;
  nodeMetrics: Record<WorkflowNodeId, string[]>;
  zoom: number;
  pan: { x: number; y: number };
  onZoomChange: (nextZoom: number) => void;
  onPanChange: (nextPan: { x: number; y: number }) => void;
  onSelectNode: (nodeId: WorkflowNodeId) => void;
};

export function WorkflowCanvas({
  nodeStates,
  selectedNodeId,
  nodeMetrics,
  zoom,
  pan,
  onZoomChange,
  onPanChange,
  onSelectNode,
}: WorkflowCanvasProps) {
  const draggingRef = useRef(false);
  const lastPosRef = useRef({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const nodeById = new Map(WORKFLOW_NODES.map((n) => [n.id, n]));

  return (
    <div
      className={`wf-canvas ${dragging ? "dragging" : ""}`}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest(".wf-node")) return;
        draggingRef.current = true;
        setDragging(true);
        lastPosRef.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        if (!draggingRef.current) return;
        const dx = event.clientX - lastPosRef.current.x;
        const dy = event.clientY - lastPosRef.current.y;
        lastPosRef.current = { x: event.clientX, y: event.clientY };
        onPanChange({ x: pan.x + dx, y: pan.y + dy });
      }}
      onPointerUp={() => {
        draggingRef.current = false;
        setDragging(false);
      }}
      onPointerLeave={() => {
        draggingRef.current = false;
        setDragging(false);
      }}
      onWheel={(event) => {
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          const delta = event.deltaY < 0 ? 0.08 : -0.08;
          onZoomChange(Math.min(1.5, Math.max(0.55, Number((zoom + delta).toFixed(2)))));
        }
      }}
    >
      <div
        className="wf-stage"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: "0 0",
        }}
      >
        <svg className="wf-svg" width={1240} height={680} aria-hidden="true">
          <defs>
            <marker id="arrow-idle" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,1 L7,4 L0,7 Z" fill="#302D35" />
            </marker>
            <marker id="arrow-active" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,1 L7,4 L0,7 Z" fill="#3B82F6" />
            </marker>
            <marker id="arrow-error" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,1 L7,4 L0,7 Z" fill="#EF5962" />
            </marker>
          </defs>

          {WORKFLOW_EDGES.map((edge) => {
            const sourceNode = nodeById.get(edge.source);
            const targetNode = nodeById.get(edge.target);
            if (!sourceNode || !targetNode) return null;
            return (
              <WorkflowEdge
                key={edge.id}
                edge={edge}
                sourceNode={sourceNode}
                targetNode={targetNode}
                sourceStatus={nodeStates[edge.source].status}
                targetStatus={nodeStates[edge.target].status}
                highlighted={edge.source === selectedNodeId || edge.target === selectedNodeId}
              />
            );
          })}
        </svg>

        {WORKFLOW_NODES.map((def) => (
          <WorkflowNode
            key={def.id}
            definition={def}
            state={nodeStates[def.id]}
            selected={selectedNodeId === def.id}
            metrics={nodeMetrics[def.id] ?? []}
            onSelect={() => onSelectNode(def.id)}
          />
        ))}
      </div>
    </div>
  );
}
