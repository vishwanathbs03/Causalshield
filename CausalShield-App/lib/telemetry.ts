import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { CheckoutResult } from "@/demo/checkout";

export type FaultMode = "normal" | "configuration_mismatch";

export type CustomerTelemetryEvent = {
  eventId: string;
  requestId: string;
  service: "demostore-checkout";
  status: number;
  observedAt: string;
  scenarioVersion: number;
  faultMode: FaultMode;
  incidentId?: string;
  deduplicated?: boolean;
  error?: string;
  receipt?: string;
};

export type PreFaultObservation = {
  sourceId: "EVD-PREFAULT";
  observedAt: string;
  scenarioVersion: number;
  faultMode: FaultMode;
  status: number;
  configKeys: string[];
  requestId: string;
  eventId: string;
};

type DemoStorePersistentState = {
  faultMode: FaultMode;
  scenarioVersion: number;
  events: CustomerTelemetryEvent[];
  incidentsByKey: Record<string, string>;
  preFaultObservation?: PreFaultObservation | null;
};

const STATE_KEY = Symbol.for("causalshield.demostore.state.v1");
const STATE_DIR = path.join(process.cwd(), "incident-data");
const STATE_FILE = path.join(STATE_DIR, "demostore-state.json");

const globalStore = globalThis as typeof globalThis & {
  [STATE_KEY]?: DemoStorePersistentState;
};

function defaultState(): DemoStorePersistentState {
  return {
    faultMode: "normal",
    scenarioVersion: 1,
    events: [],
    incidentsByKey: {},
  };
}

function loadStateFromDisk(): DemoStorePersistentState {
  try {
    const raw = readFileSync(STATE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<DemoStorePersistentState>;
    const faultMode: FaultMode =
      parsed.faultMode === "configuration_mismatch" ? "configuration_mismatch" : "normal";
    const scenarioVersion =
      typeof parsed.scenarioVersion === "number" && parsed.scenarioVersion >= 1
        ? parsed.scenarioVersion
        : 1;
    const events = Array.isArray(parsed.events) ? parsed.events.slice(0, 50) : [];
    const incidentsByKey =
      parsed.incidentsByKey && typeof parsed.incidentsByKey === "object"
        ? parsed.incidentsByKey
        : {};
    const preFaultObservation =
      parsed.preFaultObservation && typeof parsed.preFaultObservation === "object"
        ? parsed.preFaultObservation
        : null;
    return { faultMode, scenarioVersion, events, incidentsByKey, preFaultObservation };
  } catch {
    return defaultState();
  }
}

function persistState(state: DemoStorePersistentState) {
  try {
    mkdirSync(STATE_DIR, { recursive: true });
    writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only test sandboxes; in-memory state remains authoritative.
  }
}

function getState(): DemoStorePersistentState {
  if (!globalStore[STATE_KEY]) {
    globalStore[STATE_KEY] = loadStateFromDisk();
  }
  return globalStore[STATE_KEY];
}

export function getActiveCustomerConfig(): Record<string, unknown> {
  const state = getState();
  if (state.faultMode === "configuration_mismatch") {
    return {
      PAYMENT_API_URL: "https://payments.demostore.internal/v1",
      release: "demostore-v1",
    };
  }
  return {
    PAYMENTS_API_URL: "https://payments.demostore.internal/v1",
    release: "demostore-v1",
  };
}

export function getPreFaultObservation(): PreFaultObservation | null {
  return getState().preFaultObservation ?? null;
}

export function getDemoStoreSnapshot() {
  const state = getState();
  const activeConfig = getActiveCustomerConfig();
  return {
    faultMode: state.faultMode,
    scenarioVersion: state.scenarioVersion,
    activeConfigKeys: Object.keys(activeConfig),
    events: state.events.slice(0, 20),
    incidentCount: Object.keys(state.incidentsByKey).length,
  };
}

export function setDemoStoreFault(mode: FaultMode) {
  const state = getState();
  if (state.faultMode !== mode) {
    state.faultMode = mode;
    state.scenarioVersion += 1;
    persistState(state);
  }
  return getDemoStoreSnapshot();
}

export function resetDemoStoreState() {
  const fresh = defaultState();
  globalStore[STATE_KEY] = fresh;
  persistState(fresh);
  return getDemoStoreSnapshot();
}

export type IncidentRegistrationInput = {
  service: "demostore-checkout";
  status: number;
  observedAt: string;
  eventId: string;
  requestId: string;
  scenarioVersion: number;
  error: string;
};

export function recordCustomerCheckoutAttempt(
  result: CheckoutResult,
  requestId: string,
  onCreateIncident: (input: IncidentRegistrationInput) => string,
  onDuplicateIncident?: (incidentId: string, observedAt: string) => void,
) {
  const state = getState();
  const eventId = `evt_${randomUUID().slice(0, 8)}`;
  const observedAt = new Date().toISOString();
  const service = "demostore-checkout" as const;

  let incidentId: string | undefined;
  let deduplicated = false;

  if (result.ok && result.status === 200 && state.faultMode === "normal") {
    state.preFaultObservation = {
      sourceId: "EVD-PREFAULT",
      observedAt,
      scenarioVersion: state.scenarioVersion,
      faultMode: state.faultMode,
      status: result.status,
      configKeys: Object.keys(getActiveCustomerConfig()),
      requestId,
      eventId,
    };
  }

  if (!result.ok && result.status >= 500) {
    const dedupKey = `${service}:${state.scenarioVersion}`;
    const existingId = state.incidentsByKey[dedupKey];
    if (existingId) {
      incidentId = existingId;
      deduplicated = true;
      onDuplicateIncident?.(existingId, observedAt);
    } else {
      incidentId = onCreateIncident({
        service,
        status: result.status,
        observedAt,
        eventId,
        requestId,
        scenarioVersion: state.scenarioVersion,
        error: result.error,
      });
      state.incidentsByKey[dedupKey] = incidentId;
    }
  }

  const event: CustomerTelemetryEvent = {
    eventId,
    requestId,
    service,
    status: result.status,
    observedAt,
    scenarioVersion: state.scenarioVersion,
    faultMode: state.faultMode,
    ...(incidentId ? { incidentId, deduplicated } : {}),
    ...(result.ok ? { receipt: result.receipt } : { error: result.error }),
  };

  state.events.unshift(event);
  if (state.events.length > 50) {
    state.events.length = 50;
  }
  persistState(state);

  return { event, incidentId, deduplicated };
}
