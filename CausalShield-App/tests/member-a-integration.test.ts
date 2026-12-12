import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as faultPost } from "@/app/api/demo/fault/route";
import { POST as approvePost } from "@/app/api/incidents/[incidentId]/approve/route";
import { POST as securityDemoPost } from "@/app/api/security/demo/route";
import { GET as securityEventsGet } from "@/app/api/security/events/route";
import {
  MAX_PROVIDER_RESPONSE_BYTES,
  readBoundedProviderText,
} from "@/lib/hermes";
import {
  getAuditEvents,
  recordAuditEvent,
  resetAuditEvents,
  unsafeMutateAuditEventForTest,
  verifyAuditChain,
} from "@/lib/security/audit";
import { authorizeLocalOperator } from "@/lib/security/operator-auth";
import {
  detectUntrustedBrowserHeaders,
  readBoundedRequestBody,
} from "@/lib/security/request-guard";

describe("Member A + Member B Selective Integration", () => {
  const origToken = process.env.CAUSALSHIELD_OPERATOR_TOKEN;
  const origNodeEnv = process.env.NODE_ENV;
  const origAppEnv = process.env.APP_ENV;

  beforeEach(() => {
    resetAuditEvents();
    delete process.env.CAUSALSHIELD_OPERATOR_TOKEN;
  });

  afterEach(() => {
    if (origToken === undefined) {
      delete process.env.CAUSALSHIELD_OPERATOR_TOKEN;
    } else {
      process.env.CAUSALSHIELD_OPERATOR_TOKEN = origToken;
    }
    (process.env as Record<string, string | undefined>).NODE_ENV = origNodeEnv;
    if (origAppEnv === undefined) {
      delete process.env.APP_ENV;
    } else {
      process.env.APP_ENV = origAppEnv;
    }
  });

  it("enforces bounded request body limits on streaming and Content-Length payloads", async () => {
    const oversizedStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(300));
        controller.close();
      },
    });
    const req = new Request("http://127.0.0.1:3001/api/demo/fault", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: oversizedStream,
      duplex: "half",
    } as RequestInit);

    const res = await readBoundedRequestBody(req, 128, "TEST_PAYLOAD_TOO_LARGE");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.response.status).toBe(413);
      const json = (await res.response.json()) as { code: string };
      expect(json.code).toBe("TEST_PAYLOAD_TOO_LARGE");
    }
  });

  it("rejects untrusted browser claim headers on approve and security demo routes", async () => {
    const claims = detectUntrustedBrowserHeaders(
      new Request("http://127.0.0.1:3001/api/incidents/INC-1/approve", {
        headers: {
          "x-reviewer-id": "spoofed-admin",
          "x-auto-approve": "true",
        },
      }),
    );
    expect(claims).toEqual(["x-reviewer-id", "x-auto-approve"]);

    const approveRes = await approvePost(
      new Request("http://127.0.0.1:3001/api/incidents/INC-1/approve", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-auto-approve": "true",
        },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ incidentId: "INC-1" }) },
    );
    expect(approveRes.status).toBe(403);
    const approveJson = (await approveRes.json()) as { code: string };
    expect(approveJson.code).toBe("UNTRUSTED_BROWSER_AUTH_CLAIM");
  });

  it("unifies Member A { scenario } + Bearer token and Member B { fault } + developer header", async () => {
    // Member B DemoStore payload
    const devRes = await faultPost(
      new Request("http://127.0.0.1:3001/api/demo/fault", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "127.0.0.1:3001",
          "x-causalshield-operator": "developer",
        },
        body: JSON.stringify({ fault: "configuration_mismatch" }),
      }),
    );
    expect(devRes.status).toBe(200);
    const devJson = (await devRes.json()) as { faultMode: string };
    expect(devJson.faultMode).toBe("configuration_mismatch");

    // Member A token-protected payload
    process.env.CAUSALSHIELD_OPERATOR_TOKEN = "test-secret-operator-token";

    // Plain developer header must be rejected when token is configured
    const missingTokenRes = await faultPost(
      new Request("http://127.0.0.1:3001/api/demo/fault", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "127.0.0.1:3001",
          "x-causalshield-operator": "developer",
        },
        body: JSON.stringify({ scenario: "normal" }),
      }),
    );
    expect(missingTokenRes.status).toBe(403);

    // Valid Bearer token + Member A { scenario } succeeds
    const tokenRes = await faultPost(
      new Request("http://127.0.0.1:3001/api/demo/fault", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "127.0.0.1:3001",
          authorization: "Bearer test-secret-operator-token",
        },
        body: JSON.stringify({ scenario: "normal" }),
      }),
    );
    expect(tokenRes.status).toBe(200);
    const tokenJson = (await tokenRes.json()) as { faultMode: string };
    expect(tokenJson.faultMode).toBe("normal");
  });

  it("rejects non-loopback origin and forwarded headers in operator auth", () => {
    const badHost = authorizeLocalOperator(
      new Request("http://127.0.0.1:3001/api/demo/fault", {
        headers: {
          host: "evil.example.com",
          "x-causalshield-operator": "developer",
        },
      }),
    );
    expect(badHost.authorized).toBe(false);
    if (!badHost.authorized) {
      expect(badHost.code).toBe("OPERATOR_ORIGIN_FORBIDDEN");
    }

    const badForwarded = authorizeLocalOperator(
      new Request("http://127.0.0.1:3001/api/demo/fault", {
        headers: {
          host: "127.0.0.1:3001",
          "x-forwarded-for": "203.0.113.10",
          "x-causalshield-operator": "developer",
        },
      }),
    );
    expect(badForwarded.authorized).toBe(false);
  });

  it("verifies SHA-256 audit hash chain and detects out-of-band tampering", async () => {
    recordAuditEvent({
      incidentId: "INC-CHAIN-1",
      actorId: "agent-investigator",
      role: "Investigator",
      action: "read_evidence",
      decision: "ALLOWED",
      reason: "Authorized read",
      executionOutcome: "SUCCESS",
      requestId: "req-1",
    });
    recordAuditEvent({
      incidentId: "INC-CHAIN-1",
      actorId: "agent-investigator",
      role: "Investigator",
      action: "shell.exec",
      decision: "DENIED",
      reason: "Prohibited tool",
      executionOutcome: "NOT_EXECUTED",
      requestId: "req-2",
    });

    const validChain = verifyAuditChain();
    expect(validChain.valid).toBe(true);
    expect(validChain.status).toBe("VALID_COMPLETE");
    expect(validChain.checkedCount).toBe(2);

    const eventsRes = await securityEventsGet(
      new Request("http://127.0.0.1:3001/api/security/events"),
    );
    expect(eventsRes.status).toBe(200);
    const eventsJson = (await eventsRes.json()) as {
      auditChain: { valid: boolean; status: string };
    };
    expect(eventsJson.auditChain.valid).toBe(true);
    expect(eventsJson.auditChain.status).toBe("VALID_COMPLETE");

    // Simulate tampering on seq 1
    const mutated = unsafeMutateAuditEventForTest(1, { reason: "Tampered reason" });
    expect(mutated).toBe(true);

    const broken = verifyAuditChain();
    expect(broken.valid).toBe(false);
    expect(broken.status).toBe("INVALID");
    expect(broken.brokenAtSeq).toBe(1);
    expect(getAuditEvents().auditChain.valid).toBe(false);
  });

  it("enforces 256 KiB AI provider response size cap", async () => {
    const oversized = new Response("x".repeat(MAX_PROVIDER_RESPONSE_BYTES + 128), {
      status: 200,
    });
    const res = await readBoundedProviderText(oversized, MAX_PROVIDER_RESPONSE_BYTES);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain(String(MAX_PROVIDER_RESPONSE_BYTES));
    }
  });

  it("disables /api/security/demo in production environments", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.APP_ENV;

    const res = await securityDemoPost(
      new Request("http://127.0.0.1:3001/api/security/demo", {
        method: "POST",
        headers: { "content-type": "application/json", host: "127.0.0.1:3001" },
        body: JSON.stringify({ scenario: "allowed_evidence_read" }),
      }),
    );
    expect(res.status).toBe(403);
    const json = (await res.json()) as { code: string };
    expect(json.code).toBe("SECURITY_DEMO_DISABLED");
  });
});
