import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  AgentPrincipalSchema,
  type SanitizedEvidence,
  type SecurityAuditEvent,
  type SecurityRole,
} from "@/lib/contracts";
import { paths } from "@/lib/demo";
import { recordAuditEvent } from "@/lib/security/audit";
import { redactValue, sanitizeEvidence } from "@/lib/security/redaction";
import { getDemoStoreSnapshot, getPreFaultObservation } from "@/lib/telemetry";
import { emitWorkflowEvent } from "@/lib/workflow/events";

export const ROLE_PERMISSION_MATRIX: Record<SecurityRole, readonly string[]> = {
  Investigator: ["read_evidence", "read_runbook"],
  Remediator: ["submit_proposal"],
  Verifier: ["run_named_checks"],
  Reviewer: ["approve_proposal", "reject_proposal"],
};

const TOOL_ARG_SCHEMAS: Record<string, z.ZodType<Record<string, unknown>>> = {
  read_evidence: z.object({ id: z.string().regex(/^[a-z0-9-]+$/i).min(1).max(64) }).strict(),
  read_runbook: z.object({ id: z.string().regex(/^[a-z0-9-]+$/i).min(1).max(64) }).strict(),
  submit_proposal: z.object({
    incidentId: z.string().min(1),
    targetFile: z.literal("demo/config.preview.json"),
    summary: z.string().min(1),
  }).strict(),
  run_named_checks: z.object({ proposalId: z.string().min(1) }).strict(),
  approve_proposal: z.object({ proposalId: z.string().min(1) }).strict(),
  reject_proposal: z.object({ proposalId: z.string().min(1), reason: z.string().min(1) }).strict(),
};

const TRUSTED_SYNTHETIC_ACTORS = new Set([
  "agent-investigator-demo",
  "agent-investigator",
  "agent-remediator",
  "agent-verifier",
  "agent-reviewer",
]);

const SYNTHETIC_EVIDENCE_FIXTURES: Record<string, Record<string, unknown>> = {
  "demo-evidence-001": {
    id: "demo-evidence-001",
    label: "Synthetic Checkout Diagnostic Snapshot",
    type: "diagnostic",
    content:
      "POST /api/demo/customer/checkout returned HTTP 500 (Checkout unavailable: PAYMENTS_API_URL is not configured). Header sample: Authorization: Bearer DEMO_SECRET_123456",
    observedAt: "2026-12-11T10:30:00.000Z",
    api_key: "DEMO_API_KEY_SHOULD_NOT_LEAK",
  },
};

export type ToolHandler = (args: Record<string, unknown>) => Promise<unknown>;

const DEFAULT_TOOL_HANDLERS: Partial<Record<string, ToolHandler>> = {
  read_evidence: async (args) => {
    const id = String(args.id);
    if (id === "EVD-CHECKOUT-CODE") {
      const raw = await readFile(paths.checkout, "utf8");
      const numbered = raw
        .split(/\r?\n/)
        .map((line, idx) => `${idx + 1}: ${line}`)
        .join("\n");
      return {
        ...sanitizeEvidence(
          {
            id: "EVD-CHECKOUT-CODE",
            label: "Checkout Handler Source (demo/checkout.ts)",
            type: "code",
            content: numbered,
            observedAt: new Date().toISOString(),
          },
          ["id", "label", "type", "content", "observedAt"],
        ),
        redacted: true,
      } satisfies Partial<SanitizedEvidence>;
    }

    if (id === "EVD-CUSTOMER-EVENT") {
      const snapshot = getDemoStoreSnapshot();
      const failed = snapshot.events.find((event) => event.status >= 500);
      if (!failed) {
        throw new Error("No failing customer checkout event is currently recorded.");
      }
      return {
        ...sanitizeEvidence(
          {
            id: "EVD-CUSTOMER-EVENT",
            label: "Customer Checkout Failure Telemetry",
            type: "customer_event",
            content: JSON.stringify({
              eventId: failed.eventId,
              requestId: failed.requestId,
              service: failed.service,
              status: failed.status,
              scenarioVersion: failed.scenarioVersion,
              incidentId: failed.incidentId,
              error: failed.error,
              observedAt: failed.observedAt,
            }),
            observedAt: failed.observedAt,
          },
          ["id", "label", "type", "content", "observedAt"],
        ),
        redacted: true,
      } satisfies Partial<SanitizedEvidence>;
    }

    if (id === "EVD-PREFAULT") {
      const preFault = getPreFaultObservation();
      if (!preFault) {
        throw new Error("Pre-fault normal-state observation is unavailable for this incident.");
      }
      return {
        ...sanitizeEvidence(
          {
            id: "EVD-PREFAULT",
            label: "Pre-Fault Normal Checkout Observation",
            type: "pre_fault",
            content: JSON.stringify({
              status: preFault.status,
              faultMode: preFault.faultMode,
              scenarioVersion: preFault.scenarioVersion,
              configKeys: preFault.configKeys,
              eventId: preFault.eventId,
              requestId: preFault.requestId,
            }),
            observedAt: preFault.observedAt,
          },
          ["id", "label", "type", "content", "observedAt"],
        ),
        redacted: true,
      } satisfies Partial<SanitizedEvidence>;
    }

    if (id === "EVD-CONFIG-STATE") {
      const snapshot = getDemoStoreSnapshot();
      return {
        ...sanitizeEvidence(
          {
            id: "EVD-CONFIG-STATE",
            label: "Active Synthetic Store Configuration Keys",
            type: "config",
            content: JSON.stringify({
              faultMode: snapshot.faultMode,
              scenarioVersion: snapshot.scenarioVersion,
              activeConfigKeys: snapshot.activeConfigKeys,
            }),
            observedAt: new Date().toISOString(),
          },
          ["id", "label", "type", "content", "observedAt"],
        ),
        redacted: true,
      } satisfies Partial<SanitizedEvidence>;
    }

    const fixture = SYNTHETIC_EVIDENCE_FIXTURES[id];
    if (!fixture) {
      throw new Error(`Approved synthetic evidence '${id}' was not found.`);
    }
    const sanitized = sanitizeEvidence(fixture, ["id", "label", "type", "content", "observedAt"]);
    return {
      ...sanitized,
      redacted: true,
    } satisfies Partial<SanitizedEvidence>;
  },
  read_runbook: async (args) => {
    const id = String(args.id);
    if (id !== "checkout") {
      throw new Error(`Approved runbook '${id}' was not found.`);
    }
    const raw = await readFile(path.join(process.cwd(), "runbooks/checkout.md"), "utf8");
    const sanitized = sanitizeEvidence(
      {
        id: "checkout",
        label: "Checkout Recovery Runbook",
        type: "runbook",
        content: raw,
        observedAt: new Date().toISOString(),
      },
      ["id", "label", "type", "content", "observedAt"],
    );
    return {
      ...sanitized,
      redacted: true,
    } satisfies Partial<SanitizedEvidence>;
  },
};

export type ExecuteToolInput = {
  principal: unknown;
  incidentId?: string;
  toolName: string;
  args: unknown;
  requestId?: string;
  policyOverride?: Record<SecurityRole, readonly string[]> | null;
  handlersOverride?: Partial<Record<string, ToolHandler>>;
};

export type ExecuteToolResult =
  | {
      decision: "ALLOWED";
      auditEvent: SecurityAuditEvent;
      data: unknown;
    }
  | {
      decision: "DENIED";
      auditEvent: SecurityAuditEvent;
      error: string;
      code: string;
    };

export function resolveSyntheticDemoPrincipal(role: SecurityRole = "Investigator") {
  return {
    actorId: `agent-${role.toLowerCase()}-demo`,
    role,
    trusted: true,
    source: "server-synthetic-principal" as const,
  };
}

export async function executeTool(input: ExecuteToolInput): Promise<ExecuteToolResult> {
  const requestId = input.requestId || `REQ-${randomUUID().slice(0, 8).toUpperCase()}`;
  const incidentId = input.incidentId || "INC-NONE";
  const toolName = typeof input.toolName === "string" ? input.toolName : "unknown";

  const deny = (actorId: string, role: string, reason: string, code: string): ExecuteToolResult => {
    const auditEvent = recordAuditEvent({
      incidentId,
      actorId,
      role,
      action: toolName,
      decision: "DENIED",
      reason,
      executionOutcome: "NOT_EXECUTED",
      requestId,
    });
    emitWorkflowEvent({
      incidentId,
      nodeId: "security_gateway",
      eventType: "SECURITY_DENIED",
      status: "BLOCKED",
      severity: "error",
      message: `Security Gateway denied '${toolName}' for ${role}: ${reason}`,
      metadata: { auditId: auditEvent.auditId, toolName, role, code, executionOutcome: "NOT_EXECUTED" },
    });
    return { decision: "DENIED", auditEvent, error: reason, code };
  };

  // 1. Identity & principal validation
  const parsedPrincipal = AgentPrincipalSchema.safeParse(input.principal);
  if (
    !parsedPrincipal.success ||
    !parsedPrincipal.data.trusted ||
    !TRUSTED_SYNTHETIC_ACTORS.has(parsedPrincipal.data.actorId)
  ) {
    const rawActor =
      input.principal && typeof input.principal === "object" && "actorId" in input.principal
        ? String((input.principal as { actorId?: unknown }).actorId || "unknown")
        : "unknown";
    const rawRole =
      input.principal && typeof input.principal === "object" && "role" in input.principal
        ? String((input.principal as { role?: unknown }).role || "unknown")
        : "unknown";
    return deny(
      rawActor,
      rawRole,
      "Unknown or untrusted agent identity; denied before execution.",
      "UNTRUSTED_IDENTITY",
    );
  }

  const { actorId, role } = parsedPrincipal.data;

  // 2. Policy availability check
  const policy = input.policyOverride === undefined ? ROLE_PERMISSION_MATRIX : input.policyOverride;
  if (!policy || !Array.isArray(policy[role])) {
    return deny(actorId, role, "Security policy is unavailable; denied by default.", "MISSING_POLICY");
  }

  // 3. Tool registration & role allowlist check
  const schema = TOOL_ARG_SCHEMAS[toolName];
  if (!schema) {
    return deny(
      actorId,
      role,
      `Tool '${toolName}' is not in the registered allowlist for role ${role}.`,
      "PROHIBITED_OR_UNKNOWN_TOOL",
    );
  }

  if (!policy[role].includes(toolName)) {
    return deny(
      actorId,
      role,
      `Role '${role}' is not permitted to execute '${toolName}'.`,
      "ROLE_PERMISSION_DENIED",
    );
  }

  // 4. Strict argument validation
  const parsedArgs = schema.safeParse(input.args);
  if (!parsedArgs.success) {
    return deny(
      actorId,
      role,
      `Invalid arguments for '${toolName}': ${parsedArgs.error.issues[0]?.message ?? "schema mismatch"}.`,
      "INVALID_ARGUMENTS",
    );
  }

  // 5. Handler availability check (future-phase tools remain unavailable)
  const handler = input.handlersOverride?.[toolName] ?? DEFAULT_TOOL_HANDLERS[toolName];
  if (!handler) {
    return deny(
      actorId,
      role,
      `TOOL_NOT_AVAILABLE: Handler for '${toolName}' is not implemented in Phase 3.`,
      "TOOL_NOT_AVAILABLE",
    );
  }

  // 6. Execute handler only after all checks pass, and redact output
  try {
    const rawResult = await handler(parsedArgs.data);
    const sanitizedResult = redactValue(rawResult);
    const wasRedacted = JSON.stringify(rawResult) !== JSON.stringify(sanitizedResult);
    const auditEvent = recordAuditEvent({
      incidentId,
      actorId,
      role,
      action: toolName,
      decision: "ALLOWED",
      reason: "Identity, role permission, and strict argument validation passed.",
      executionOutcome: "SUCCESS",
      requestId,
    });
    emitWorkflowEvent({
      incidentId,
      nodeId: "security_gateway",
      eventType: "SECURITY_ALLOWED",
      status: "COMPLETED",
      severity: "success",
      message: `Security Gateway allowed '${toolName}' for ${role}`,
      metadata: { auditId: auditEvent.auditId, toolName, role, executionOutcome: "SUCCESS" },
    });
    if (wasRedacted) {
      emitWorkflowEvent({
        incidentId,
        nodeId: "security_gateway",
        eventType: "SECRET_REDACTED",
        status: "COMPLETED",
        severity: "warning",
        message: `Sensitive credential patterns redacted in '${toolName}' output.`,
        metadata: { auditId: auditEvent.auditId, toolName },
      });
    }
    return {
      decision: "ALLOWED",
      auditEvent,
      data: sanitizedResult,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Tool execution failed.";
    const auditEvent = recordAuditEvent({
      incidentId,
      actorId,
      role,
      action: toolName,
      decision: "ALLOWED",
      reason: `Authorized, but handler failed: ${message}`,
      executionOutcome: "FAILED",
      requestId,
    });
    return {
      decision: "ALLOWED",
      auditEvent,
      data: { error: redactValue(message) },
    };
  }
}

export { paths };
