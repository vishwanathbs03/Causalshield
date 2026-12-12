import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { redactString, redactValue } from "@/lib/security/redaction";
import type {
  WorkflowEvent,
  WorkflowEventType,
  WorkflowNodeId,
  WorkflowNodeStatus,
} from "@/lib/workflow/contracts";

const WORKFLOW_EVENTS_KEY = Symbol.for("causalshield.workflow.events.v1");
const WORKFLOW_LISTENERS_KEY = Symbol.for("causalshield.workflow.listeners.v1");
const EVENTS_DIR = path.join(process.cwd(), "incident-data");
const EVENTS_FILE = path.join(EVENTS_DIR, "workflow-events.json");

type WorkflowEventStore = {
  events: WorkflowEvent[];
  nextSeq: number;
};

type EventListener = (event: WorkflowEvent) => void;

const globalStore = globalThis as typeof globalThis & {
  [WORKFLOW_EVENTS_KEY]?: WorkflowEventStore;
  [WORKFLOW_LISTENERS_KEY]?: Set<EventListener>;
};

function loadStore(): WorkflowEventStore {
  try {
    const raw = readFileSync(EVENTS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<WorkflowEventStore>;
    if (Array.isArray(parsed.events)) {
      const nextSeq =
        typeof parsed.nextSeq === "number" && parsed.nextSeq >= parsed.events.length
          ? parsed.nextSeq
          : parsed.events.length;
      return { events: parsed.events.slice(-300), nextSeq };
    }
  } catch {
    // No persisted workflow events yet
  }
  return { events: [], nextSeq: 0 };
}

function persistStore(store: WorkflowEventStore) {
  try {
    mkdirSync(EVENTS_DIR, { recursive: true });
    writeFileSync(EVENTS_FILE, JSON.stringify(store, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only test sandboxes
  }
}

function getStore(): WorkflowEventStore {
  if (!globalStore[WORKFLOW_EVENTS_KEY]) {
    globalStore[WORKFLOW_EVENTS_KEY] = loadStore();
  }
  return globalStore[WORKFLOW_EVENTS_KEY];
}

function getListeners(): Set<EventListener> {
  if (!globalStore[WORKFLOW_LISTENERS_KEY]) {
    globalStore[WORKFLOW_LISTENERS_KEY] = new Set();
  }
  return globalStore[WORKFLOW_LISTENERS_KEY];
}

export function emitWorkflowEvent(input: {
  incidentId: string;
  nodeId: WorkflowNodeId;
  eventType: WorkflowEventType;
  status: WorkflowNodeStatus;
  severity?: "info" | "success" | "warning" | "error";
  message: string;
  metadata?: Record<string, unknown>;
}): WorkflowEvent {
  const store = getStore();
  const seq = store.nextSeq;
  store.nextSeq += 1;

  const event: WorkflowEvent = {
    eventId: `WEV-${randomUUID().slice(0, 8).toUpperCase()}`,
    seq,
    incidentId: input.incidentId || "INC-NONE",
    nodeId: input.nodeId,
    eventType: input.eventType,
    timestamp: new Date().toISOString(),
    status: input.status,
    severity: input.severity ?? (input.status === "FAILED" || input.status === "BLOCKED" ? "error" : input.status === "COMPLETED" ? "success" : "info"),
    message: redactString(input.message),
    ...(input.metadata ? { metadata: redactValue(input.metadata) } : {}),
  };

  store.events.push(event);
  if (store.events.length > 300) {
    store.events = store.events.slice(-300);
  }
  persistStore(store);

  for (const listener of getListeners()) {
    try {
      listener(event);
    } catch {
      // Ignore closed subscriber errors
    }
  }

  return event;
}

export function getWorkflowEventsSince(cursorSeq = -1) {
  const store = getStore();
  const filtered = store.events
    .filter((ev) => ev.seq > cursorSeq)
    .map((ev) => ({
      ...ev,
      message: redactString(ev.message),
      ...(ev.metadata ? { metadata: redactValue(ev.metadata) } : {}),
    }));
  const latestSeq = store.events.length > 0 ? store.events[store.events.length - 1]!.seq : cursorSeq;
  return { events: filtered, latestSeq };
}

export function subscribeWorkflowEvents(listener: EventListener): () => void {
  const listeners = getListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetWorkflowEvents() {
  const fresh: WorkflowEventStore = { events: [], nextSeq: 0 };
  globalStore[WORKFLOW_EVENTS_KEY] = fresh;
  persistStore(fresh);
}
