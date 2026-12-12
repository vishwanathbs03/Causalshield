import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type {
  AuditChainVerificationResult,
  SecurityAuditEvent,
  ToolDecision,
} from "@/lib/contracts";
import { redactValue } from "@/lib/security/redaction";

const AUDIT_KEY = Symbol.for("causalshield.security.audit.v1");
const AUDIT_DIR = path.join(process.cwd(), "incident-data");
const AUDIT_FILE = path.join(AUDIT_DIR, "security-audit.json");
const MAX_AUDIT_EVENTS = 200;
const GENESIS_HASH = "0".repeat(64);

type AuditStore = {
  events: SecurityAuditEvent[];
  sequence: number;
  evictedCount: number;
  lastEvictedEntryHash: string | null;
};

const globalStore = globalThis as typeof globalThis & {
  [AUDIT_KEY]?: AuditStore;
};

function computeAuditEntryHash(
  unsigned: Omit<SecurityAuditEvent, "entryHash">,
): string {
  const canonical = JSON.stringify({
    auditId: unsigned.auditId,
    seq: unsigned.seq,
    incidentId: unsigned.incidentId,
    actorId: unsigned.actorId,
    role: unsigned.role,
    action: unsigned.action,
    decision: unsigned.decision,
    reason: unsigned.reason,
    timestamp: unsigned.timestamp,
    executionOutcome: unsigned.executionOutcome,
    requestId: unsigned.requestId,
    prevHash: unsigned.prevHash,
  });
  return createHash("sha256").update(canonical).digest("hex");
}

function loadAuditStore(): AuditStore {
  try {
    const raw = readFileSync(AUDIT_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<AuditStore>;
    if (Array.isArray(parsed.events)) {
      const events = parsed.events.slice(0, MAX_AUDIT_EVENTS);
      const maxSeq = events.reduce(
        (max, e) => (typeof e.seq === "number" && e.seq > max ? e.seq : max),
        events.length,
      );
      return {
        events,
        sequence: typeof parsed.sequence === "number" ? parsed.sequence : maxSeq,
        evictedCount: typeof parsed.evictedCount === "number" ? parsed.evictedCount : 0,
        lastEvictedEntryHash:
          typeof parsed.lastEvictedEntryHash === "string"
            ? parsed.lastEvictedEntryHash
            : null,
      };
    }
  } catch {
    // No persisted audit file yet
  }
  return {
    events: [],
    sequence: 0,
    evictedCount: 0,
    lastEvictedEntryHash: null,
  };
}

function persistAuditStore(store: AuditStore) {
  try {
    mkdirSync(AUDIT_DIR, { recursive: true });
    writeFileSync(AUDIT_FILE, JSON.stringify(store, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only test sandboxes; in-memory store remains authoritative
  }
}

function getAuditStore(): AuditStore {
  if (!globalStore[AUDIT_KEY]) {
    globalStore[AUDIT_KEY] = loadAuditStore();
  }
  const store = globalStore[AUDIT_KEY];
  if (typeof store.sequence !== "number" || !Number.isFinite(store.sequence)) {
    store.sequence = store.events.reduce(
      (max, e) => (typeof e.seq === "number" && Number.isFinite(e.seq) && e.seq > max ? e.seq : max),
      store.events.length,
    );
  }
  if (typeof store.evictedCount !== "number" || !Number.isFinite(store.evictedCount)) {
    store.evictedCount = 0;
  }
  if (store.lastEvictedEntryHash === undefined) {
    store.lastEvictedEntryHash = null;
  }
  return store;
}

export function recordAuditEvent(
  input: Omit<SecurityAuditEvent, "auditId" | "timestamp" | "seq" | "prevHash" | "entryHash">,
): SecurityAuditEvent {
  const store = getAuditStore();
  const prevEntry = store.events[0];
  const prevHash = prevEntry?.entryHash ?? store.lastEvictedEntryHash ?? GENESIS_HASH;
  const seq = store.sequence + 1;
  store.sequence = seq;

  const unsignedBase = redactValue({
    auditId: `AUDIT-${randomUUID().slice(0, 8).toUpperCase()}`,
    seq,
    incidentId: input.incidentId,
    actorId: input.actorId,
    role: input.role,
    action: input.action,
    decision: input.decision,
    reason: input.reason,
    timestamp: new Date().toISOString(),
    executionOutcome: input.executionOutcome,
    requestId: input.requestId,
    prevHash,
  });

  const entryHash = computeAuditEntryHash(unsignedBase);
  const entry: SecurityAuditEvent = {
    ...unsignedBase,
    entryHash,
  };

  store.events.unshift(entry);
  if (store.events.length > MAX_AUDIT_EVENTS) {
    const evicted = store.events.pop();
    store.evictedCount += 1;
    if (evicted?.entryHash) {
      store.lastEvictedEntryHash = evicted.entryHash;
    }
  }
  persistAuditStore(store);
  return entry;
}

/**
 * Verifies the SHA-256 hash chain over a chronologically ordered or newest-first
 * list of SecurityAuditEvent entries.
 */
export function verifyAuditEntries(
  rawEntries: SecurityAuditEvent[],
  options?: {
    expectedAnchorHash?: string | null;
    evictedCount?: number;
  },
): AuditChainVerificationResult {
  const entriesWithHash = rawEntries.filter(
    (e) => typeof e.seq === "number" && typeof e.prevHash === "string" && typeof e.entryHash === "string",
  );

  if (entriesWithHash.length === 0) {
    return {
      valid: true,
      status: "EMPTY",
      checkedCount: 0,
      brokenAtSeq: null,
      truncated: false,
      evictedCount: options?.evictedCount ?? 0,
      retainedFromSeq: null,
      genesisVerified: true,
      anchorVerified: true,
    };
  }

  const ordered = [...entriesWithHash].sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
  const first = ordered[0];
  const firstSeq = first.seq ?? 1;
  const inferredEvicted = options?.evictedCount ?? 0;
  const truncated = inferredEvicted > 0;
  let expectedPrevHash = truncated
    ? (options?.expectedAnchorHash ?? first.prevHash ?? GENESIS_HASH)
    : GENESIS_HASH;

  for (let i = 0; i < ordered.length; i += 1) {
    const entry = ordered[i];
    const seq = entry.seq ?? i + 1;
    if (entry.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        status: "INVALID",
        checkedCount: i + 1,
        brokenAtSeq: seq,
        truncated,
        evictedCount: inferredEvicted,
        retainedFromSeq: firstSeq,
        genesisVerified: false,
        anchorVerified: false,
        reason: `Audit chain broken at seq ${seq}: prevHash mismatch.`,
      };
    }

    const { entryHash, ...unsigned } = entry;
    const recomputed = computeAuditEntryHash(unsigned);
    if (recomputed !== entryHash) {
      return {
        valid: false,
        status: "INVALID",
        checkedCount: i + 1,
        brokenAtSeq: seq,
        truncated,
        evictedCount: inferredEvicted,
        retainedFromSeq: firstSeq,
        genesisVerified: false,
        anchorVerified: false,
        reason: `Audit entry tampered at seq ${seq}: entryHash mismatch.`,
      };
    }
    expectedPrevHash = entryHash;
  }

  return {
    valid: true,
    status: truncated ? "VALID_RETAINED_WINDOW" : "VALID_COMPLETE",
    checkedCount: ordered.length,
    brokenAtSeq: null,
    truncated,
    evictedCount: inferredEvicted,
    retainedFromSeq: firstSeq,
    genesisVerified: !truncated,
    anchorVerified: truncated ? Boolean(options?.expectedAnchorHash) : true,
  };
}

export function verifyAuditChain(): AuditChainVerificationResult {
  const store = getAuditStore();
  return verifyAuditEntries(store.events, {
    expectedAnchorHash: store.lastEvictedEntryHash,
    evictedCount: store.evictedCount,
  });
}

export function getAuditEvents(filter?: { decision?: ToolDecision }) {
  const store = getAuditStore();
  const all = store.events.map((event) => redactValue(event));
  const filtered = filter?.decision
    ? all.filter((event) => event.decision === filter.decision)
    : all;

  return {
    events: filtered,
    total: filtered.length,
    counts: {
      all: all.length,
      allowed: all.filter((event) => event.decision === "ALLOWED").length,
      denied: all.filter((event) => event.decision === "DENIED").length,
    },
    auditChain: verifyAuditChain(),
  };
}

export function resetAuditEvents() {
  const fresh: AuditStore = {
    events: [],
    sequence: 0,
    evictedCount: 0,
    lastEvictedEntryHash: null,
  };
  globalStore[AUDIT_KEY] = fresh;
  persistAuditStore(fresh);
}

/**
 * Exposed strictly for tamper-detection unit tests.
 */
export function unsafeMutateAuditEventForTest(
  seq: number,
  patch: Partial<SecurityAuditEvent>,
): boolean {
  const store = getAuditStore();
  const target = store.events.find((e) => e.seq === seq);
  if (!target) return false;
  Object.assign(target, patch);
  return true;
}
