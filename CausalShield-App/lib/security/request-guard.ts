import { randomUUID } from "node:crypto";
import { recordAuditEvent } from "@/lib/security/audit";

export const DEFAULT_MAX_REQUEST_BODY_BYTES = 16_384; // 16 KiB

const UNTRUSTED_CLAIM_HEADERS = [
  "x-agent-role",
  "x-agent-id",
  "x-reviewer-id",
  "x-reviewer-role",
  "x-auto-approve",
  "x-human-approved",
  "x-bypass-security-gateway",
  "x-permission-override",
  "x-trusted-identity",
  "x-actor-role",
] as const;

/**
 * Detects untrusted browser-supplied role, identity, or approval-claim headers.
 */
export function detectUntrustedBrowserHeaders(request: Request): string[] {
  const found: string[] = [];
  for (const header of UNTRUSTED_CLAIM_HEADERS) {
    const val = request.headers.get(header);
    if (val !== null && val.trim() !== "") {
      found.push(header);
    }
  }
  return found;
}

/**
 * Rejects requests carrying untrusted browser-supplied identity/approval headers
 * and records an authoritative DENIED audit event.
 */
export function rejectUntrustedBrowserHeaders(
  request: Request,
  meta: { incidentId: string; action: string },
): Response | null {
  const claims = detectUntrustedBrowserHeaders(request);
  if (claims.length === 0) return null;

  const reason = `Browser-supplied authorization/role claim headers rejected (${claims.join(", ")}).`;
  const auditEvent = recordAuditEvent({
    incidentId: meta.incidentId,
    actorId: "untrusted-browser",
    role: "untrusted",
    action: meta.action,
    decision: "DENIED",
    reason,
    executionOutcome: "NOT_EXECUTED",
    requestId: `req_guard_${randomUUID().slice(0, 8)}`,
  });

  return Response.json(
    {
      error: reason,
      code: "UNTRUSTED_BROWSER_AUTH_CLAIM",
      auditEvent,
    },
    { status: 403 },
  );
}

/**
 * Reads an HTTP request body strictly bounded to `maxBytes`.
 * Checks Content-Length upfront and cancels streaming readers immediately if
 * cumulative bytes exceed `maxBytes`, preventing oversized JSON DoS payloads.
 */
export async function readBoundedRequestBody(
  request: Request,
  maxBytes = DEFAULT_MAX_REQUEST_BODY_BYTES,
  tooLargeCode = "REQUEST_PAYLOAD_TOO_LARGE",
): Promise<{ ok: true; text: string } | { ok: false; response: Response }> {
  const makeTooLargeResponse = (observedSize?: number) =>
    Response.json(
      {
        error: `Request payload exceeded maximum allowed size (${maxBytes} bytes)${observedSize !== undefined ? ` (received >= ${observedSize} bytes)` : ""}.`,
        code: tooLargeCode,
      },
      { status: 413 },
    );

  const rawContentLength = request.headers.get("content-length");
  if (rawContentLength !== null) {
    const parsedLength = Number(rawContentLength.trim());
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      await request.body?.cancel().catch(() => undefined);
      return { ok: false, response: makeTooLargeResponse(parsedLength) };
    }
  }

  if (!request.body) {
    const text = await request.text();
    const byteLen = Buffer.byteLength(text, "utf8");
    if (byteLen > maxBytes) {
      return { ok: false, response: makeTooLargeResponse(byteLen) };
    }
    return { ok: true, text };
  }

  const reader = request.body.getReader();
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => undefined);
          return { ok: false, response: makeTooLargeResponse(totalBytes) };
        }
        chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength));
      }
    }
  } finally {
    reader.releaseLock();
  }

  return { ok: true, text: Buffer.concat(chunks).toString("utf8") };
}

/**
 * Convenience helper to read and JSON-parse a bounded request body.
 */
export async function readBoundedJsonBody(
  request: Request,
  maxBytes = DEFAULT_MAX_REQUEST_BODY_BYTES,
  tooLargeCode = "REQUEST_PAYLOAD_TOO_LARGE",
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; response: Response }
> {
  const bounded = await readBoundedRequestBody(request, maxBytes, tooLargeCode);
  if (!bounded.ok) return bounded;

  if (!bounded.text.trim()) {
    return { ok: true, data: {} };
  }

  try {
    return { ok: true, data: JSON.parse(bounded.text) as unknown };
  } catch {
    return {
      ok: false,
      response: Response.json(
        { error: "Invalid JSON payload.", code: "INVALID_JSON" },
        { status: 400 },
      ),
    };
  }
}
