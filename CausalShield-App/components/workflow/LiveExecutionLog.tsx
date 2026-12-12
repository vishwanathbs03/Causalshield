"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Pause, Play } from "lucide-react";
import { WORKFLOW_NODES, type WorkflowEvent } from "@/lib/workflow/contracts";

type LiveExecutionLogProps = {
  events: WorkflowEvent[];
};

export function LiveExecutionLog({ events }: LiveExecutionLogProps) {
  const [open, setOpen] = useState(true);
  const [severityFilter, setSeverityFilter] = useState<"ALL" | "info" | "success" | "warning" | "error">("ALL");
  const [nodeFilter, setNodeFilter] = useState<string>("ALL");
  const [autoScroll, setAutoScroll] = useState(true);
  const [paused, setPaused] = useState(false);
  const [frozenEvents, setFrozenEvents] = useState<WorkflowEvent[] | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const visibleSource = paused && frozenEvents ? frozenEvents : events;

  const filtered = visibleSource.filter((ev) => {
    if (severityFilter !== "ALL" && ev.severity !== severityFilter) return false;
    if (nodeFilter !== "ALL" && ev.nodeId !== nodeFilter) return false;
    return true;
  });

  useEffect(() => {
    if (open && autoScroll && !paused && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [filtered.length, open, autoScroll, paused]);

  const nodeTitleById = new Map(WORKFLOW_NODES.map((n) => [n.id, n.title]));

  return (
    <section className={`ops-log-drawer ${open ? "open" : "collapsed"}`} aria-label="Live Execution Log">
      <div className="ops-log-bar">
        <button type="button" className="ops-log-toggle" onClick={() => setOpen(!open)}>
          {open ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          <strong>LIVE EXECUTION LOG</strong>
          <span className="ops-log-count">{filtered.length} events</span>
        </button>

        <div className="ops-log-controls">
          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as typeof severityFilter)}
          >
            <option value="ALL">All severities</option>
            <option value="info">Info</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
          </select>

          <select
            aria-label="Filter by node"
            value={nodeFilter}
            onChange={(e) => setNodeFilter(e.target.value)}
          >
            <option value="ALL">All nodes</option>
            {WORKFLOW_NODES.map((n) => (
              <option key={n.id} value={n.id}>
                {n.number} — {n.title}
              </option>
            ))}
          </select>

          <label className="ops-check-label">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
            />
            Auto-scroll
          </label>

          <button
            type="button"
            className="ops-btn secondary small"
            onClick={() => {
              if (!paused) {
                setFrozenEvents(events);
                setPaused(true);
              } else {
                setFrozenEvents(null);
                setPaused(false);
              }
            }}
          >
            {paused ? <Play size={12} /> : <Pause size={12} />}
            {paused ? "Resume Log" : "Pause Log"}
          </button>
        </div>
      </div>

      {open && (
        <div className="ops-log-body" ref={scrollRef}>
          {filtered.length === 0 ? (
            <div className="ops-log-empty">
              Waiting for real backend workflow events…
            </div>
          ) : (
            filtered.map((ev) => (
              <div key={ev.eventId} className={`ops-log-line sev-${ev.severity}`}>
                <time>
                  [
                  {new Date(ev.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                  ]
                </time>
                <span className="ops-log-node">{nodeTitleById.get(ev.nodeId) ?? ev.nodeId}</span>
                <span className={`ops-log-sev sev-${ev.severity}`}>{ev.severity.toUpperCase()}</span>
                <span className="ops-log-msg">{ev.message}</span>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
