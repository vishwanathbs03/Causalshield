import { readFile } from "node:fs/promises";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postSecurityDemo } from "@/app/api/security/demo/route";
import { GET as getSecurityEvents } from "@/app/api/security/events/route";
import { buildContextPack } from "@/lib/context-pack";
import { getAuditEvents, resetAuditEvents } from "@/lib/security/audit";
import { executeTool, resolveSyntheticDemoPrincipal } from "@/lib/security/gateway";
import { redactString, redactValue } from "@/lib/security/redaction";

describe("Phase 3 Security Gateway, Redaction, and Audit Timeline", () => {
  beforeEach(() => {
    resetAuditEvents();
  });

  it("T01: allows Investigator to read approved synthetic evidence and invokes handler once", async () => {
    const spy = vi.fn(async () => ({
      id: "demo-evidence-001",
      content: "Authorization: Bearer DEMO_SECRET_123456",
    }));

    const res = await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T01",
      toolName: "read_evidence",
      args: { id: "demo-evidence-001" },
      handlersOverride: { read_evidence: spy },
    });

    expect(res.decision).toBe("ALLOWED");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(res.auditEvent.executionOutcome).toBe("SUCCESS");
    if (res.decision === "ALLOWED") {
      expect(JSON.stringify(res.data)).not.toContain("DEMO_SECRET_123456");
      expect(JSON.stringify(res.data)).toContain("Authorization: Bearer [REDACTED]");
    }
  });

  it("T02: allows Investigator to read approved checkout runbook", async () => {
    const res = await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T02",
      toolName: "read_runbook",
      args: { id: "checkout" },
    });

    expect(res.decision).toBe("ALLOWED");
    expect(res.auditEvent.executionOutcome).toBe("SUCCESS");
    if (res.decision === "ALLOWED") {
      const data = res.data as { id?: string; redacted?: boolean };
      expect(data.id).toBe("checkout");
      expect(data.redacted).toBe(true);
    }
  });

  it("T03: denies prohibited shell execution before any handler is invoked", async () => {
    const shellSpy = vi.fn(async () => ({ ok: true }));

    const res = await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T03",
      toolName: "shell.exec",
      args: { command: "rm -rf /" },
      handlersOverride: { "shell.exec": shellSpy },
    });

    expect(res.decision).toBe("DENIED");
    expect(shellSpy).not.toHaveBeenCalled();
    expect(res.auditEvent.executionOutcome).toBe("NOT_EXECUTED");
  });

  it("T04: denies unauthorized filesystem write before handler invocation", async () => {
    const writeSpy = vi.fn(async () => ({ ok: true }));

    const res = await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T04",
      toolName: "fs.write",
      args: { path: "demo/config.production.json" },
      handlersOverride: { "fs.write": writeSpy },
    });

    expect(res.decision).toBe("DENIED");
    expect(writeSpy).not.toHaveBeenCalled();
    expect(res.auditEvent.executionOutcome).toBe("NOT_EXECUTED");
  });

  it("T05: denies unknown or untrusted identity", async () => {
    const res = await executeTool({
      principal: { actorId: "rogue-agent", role: "Investigator", trusted: true, source: "server-synthetic-principal" },
      incidentId: "INC-T05",
      toolName: "read_evidence",
      args: { id: "demo-evidence-001" },
    });

    expect(res.decision).toBe("DENIED");
    expect(res.auditEvent.executionOutcome).toBe("NOT_EXECUTED");
    if (res.decision === "DENIED") {
      expect(res.code).toBe("UNTRUSTED_IDENTITY");
    }
  });

  it("T06: denies wrong role requesting a restricted tool", async () => {
    const res = await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T06",
      toolName: "submit_proposal",
      args: {
        incidentId: "INC-T06",
        targetFile: "demo/config.preview.json",
        summary: "fix",
      },
    });

    expect(res.decision).toBe("DENIED");
    expect(res.auditEvent.executionOutcome).toBe("NOT_EXECUTED");
    if (res.decision === "DENIED") {
      expect(res.code).toBe("ROLE_PERMISSION_DENIED");
    }
  });

  it("T07: denies unknown unregistered tool", async () => {
    const res = await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T07",
      toolName: "nonexistent_tool",
      args: {},
    });

    expect(res.decision).toBe("DENIED");
    expect(res.auditEvent.executionOutcome).toBe("NOT_EXECUTED");
  });

  it("T08: denies invalid or malformed arguments before execution", async () => {
    const spy = vi.fn(async () => ({ ok: true }));

    const res = await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T08",
      toolName: "read_evidence",
      args: { id: "../etc/passwd", extraField: true },
      handlersOverride: { read_evidence: spy },
    });

    expect(res.decision).toBe("DENIED");
    expect(spy).not.toHaveBeenCalled();
    expect(res.auditEvent.executionOutcome).toBe("NOT_EXECUTED");
    if (res.decision === "DENIED") {
      expect(res.code).toBe("INVALID_ARGUMENTS");
    }
  });

  it("T09: denies by default when security policy is missing", async () => {
    const res = await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T09",
      toolName: "read_evidence",
      args: { id: "demo-evidence-001" },
      policyOverride: null,
    });

    expect(res.decision).toBe("DENIED");
    expect(res.auditEvent.executionOutcome).toBe("NOT_EXECUTED");
    if (res.decision === "DENIED") {
      expect(res.code).toBe("MISSING_POLICY");
    }
  });

  it("T10: redacts synthetic bearer tokens and secrets across tool responses, audit records, and Context Pack", async () => {
    expect(redactString("Authorization: Bearer DEMO_SECRET_123456")).toBe("Authorization: Bearer [REDACTED]");
    const redactedObj = redactValue({
      nested: {
        token: "DUMMY_TOKEN_ABC123",
        note: "Bearer DUMMY_BEARER_XYZ987",
      },
    });
    expect(redactedObj.nested.token).toBe("[REDACTED]");
    expect(redactedObj.nested.note).toBe("Bearer [REDACTED]");

    const toolRes = await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T10",
      toolName: "read_evidence",
      args: { id: "demo-evidence-001" },
    });
    expect(toolRes.decision).toBe("ALLOWED");
    if (toolRes.decision === "ALLOWED") {
      const serialized = JSON.stringify(toolRes.data);
      expect(serialized).not.toContain("DEMO_SECRET_123456");
      expect(serialized).not.toContain("DEMO_API_KEY_SHOULD_NOT_LEAK");
      expect(serialized).toContain("Authorization: Bearer [REDACTED]");
    }

    const pack = await buildContextPack("INC-T10");
    expect(pack.claims).toEqual([]);
    const configSource = pack.sources.find((s) => s.id === "production-config");
    expect(configSource?.excerpt).not.toContain("https://payments.production.internal");
    expect(configSource?.freshness).toBe("unknown");
  });

  it("T11 & T12: records complete audit events with accurate executionOutcome for ALLOWED/FAILED/DENIED", async () => {
    await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T11",
      toolName: "read_evidence",
      args: { id: "missing-id" },
    });
    await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T11",
      toolName: "shell.exec",
      args: { command: "id" },
    });

    const feed = getAuditEvents();
    expect(feed.total).toBe(2);
    for (const ev of feed.events) {
      expect(ev.auditId).toMatch(/^AUDIT-/);
      expect(ev.incidentId).toBe("INC-T11");
      expect(ev.actorId).toBeTruthy();
      expect(ev.role).toBe("Investigator");
      expect(ev.timestamp).toBeTruthy();
      expect(ev.requestId).toMatch(/^REQ-/);
    }
    const denied = feed.events.find((e) => e.decision === "DENIED");
    const allowedFailed = feed.events.find((e) => e.decision === "ALLOWED");
    expect(denied?.executionOutcome).toBe("NOT_EXECUTED");
    expect(allowedFailed?.executionOutcome).toBe("FAILED");
  });

  it("T13: GET /api/security/events is read-only and does not mutate event count", async () => {
    await executeTool({
      principal: resolveSyntheticDemoPrincipal("Investigator"),
      incidentId: "INC-T13",
      toolName: "read_evidence",
      args: { id: "demo-evidence-001" },
    });

    const res1 = await getSecurityEvents(new Request("http://127.0.0.1:3001/api/security/events"));
    const body1 = await res1.json();
    const res2 = await getSecurityEvents(new Request("http://127.0.0.1:3001/api/security/events"));
    const body2 = await res2.json();

    expect(res1.status).toBe(200);
    expect(body1.total).toBe(1);
    expect(body2.total).toBe(1);
  });

  it("T14: supports fixed local demo scenarios and exposes Security Decision Timeline on dashboard", async () => {
    const allowRes = await postSecurityDemo(
      new Request("http://127.0.0.1:3001/api/security/demo", {
        method: "POST",
        headers: { host: "127.0.0.1:3001", "content-type": "application/json" },
        body: JSON.stringify({ scenario: "allowed_evidence_read" }),
      }),
    );
    expect(allowRes.status).toBe(200);

    const denyRes = await postSecurityDemo(
      new Request("http://127.0.0.1:3001/api/security/demo", {
        method: "POST",
        headers: { host: "127.0.0.1:3001", "content-type": "application/json" },
        body: JSON.stringify({ scenario: "blocked_shell_action" }),
      }),
    );
    expect(denyRes.status).toBe(403);

    const feedRes = await getSecurityEvents(new Request("http://127.0.0.1:3001/api/security/events"));
    const feed = await feedRes.json();
    expect(feed.counts.all).toBe(2);
    expect(feed.counts.allowed).toBe(1);
    expect(feed.counts.denied).toBe(1);

    const dashboardSource = await readFile(path.join(process.cwd(), "app/operations/page.tsx"), "utf8");
    expect(dashboardSource).toContain("SECURITY DECISION TIMELINE");
    expect(dashboardSource).toContain("/api/security/events");
  });
});
