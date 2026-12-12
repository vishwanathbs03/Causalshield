import { randomUUID, timingSafeEqual } from "node:crypto";
import { recordAuditEvent } from "@/lib/security/audit";
import { rejectUntrustedBrowserHeaders } from "@/lib/security/request-guard";

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);
const LOOPBACK_IPS = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const LOCAL_APP_ENVS = new Set(["local", "development", "test"]);

export type OperatorAuthResult =
  | { authorized: true; authMode: "token" | "local_developer" }
  | {
      authorized: false;
      status: 401 | 403;
      code: string;
      error: string;
    };

function normalizeHostHeader(rawHost: string): string {
  const trimmed = rawHost.trim().toLowerCase();
  if (trimmed.startsWith("[")) {
    const closeIdx = trimmed.indexOf("]");
    return closeIdx === -1 ? trimmed : trimmed.slice(0, closeIdx + 1);
  }
  const colonCount = (trimmed.match(/:/g) ?? []).length;
  if (colonCount === 1) {
    return trimmed.slice(0, trimmed.indexOf(":"));
  }
  return trimmed;
}

/**
 * Verifies that request URL, Host, Origin, X-Forwarded-For, and X-Real-IP
 * all originate from loopback addresses.
 */
export function isLoopbackOrigin(
  request: Request,
): { ok: true } | { ok: false; reason: string } {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(request.url);
  } catch {
    return { ok: false, reason: "Invalid request URL." };
  }

  if (!LOOPBACK_HOSTS.has(parsedUrl.hostname.toLowerCase())) {
    return {
      ok: false,
      reason: `Fault injection requires a loopback host; received ${parsedUrl.hostname}.`,
    };
  }

  const hostHeader = request.headers.get("host");
  if (hostHeader) {
    const normalizedHost = normalizeHostHeader(hostHeader);
    if (!LOOPBACK_HOSTS.has(normalizedHost)) {
      return {
        ok: false,
        reason: `Fault injection rejected non-local Host header (${normalizedHost}).`,
      };
    }
  }

  const originHeader = request.headers.get("origin");
  if (originHeader) {
    try {
      const originUrl = new URL(originHeader);
      if (!LOOPBACK_HOSTS.has(originUrl.hostname.toLowerCase())) {
        return {
          ok: false,
          reason: `Fault injection rejected non-local Origin (${originUrl.hostname}).`,
        };
      }
    } catch {
      return { ok: false, reason: "Malformed Origin header." };
    }
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const clients = forwardedFor
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean);
    if (clients.length === 0 || clients.some((ip) => !LOOPBACK_IPS.has(ip))) {
      return {
        ok: false,
        reason: "Fault injection rejected non-loopback X-Forwarded-For client.",
      };
    }
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp && !LOOPBACK_IPS.has(realIp.trim().toLowerCase())) {
    return {
      ok: false,
      reason: "Fault injection rejected non-loopback X-Real-IP client.",
    };
  }

  return { ok: true };
}

function extractOperatorToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader) {
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (match?.[1]?.trim()) {
      return match[1].trim();
    }
  }

  const headerToken = request.headers.get("x-operator-token")?.trim();
  return headerToken || null;
}

function safeTokenMatch(provided: string, expected: string): boolean {
  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Unified server-side operator authorization for local synthetic fault controls.
 * - Requires local non-production environment (or APP_ENV=local) AND loopback origin.
 * - If CAUSALSHIELD_OPERATOR_TOKEN or CAUSALSHIELD_FAULT_TOKEN is configured,
 *   requires constant-time Bearer / x-operator-token match.
 * - Otherwise, restricts local DemoStore fault controls to `x-causalshield-operator: developer`
 *   (or a valid configured token) on loopback only.
 */
export function authorizeLocalOperator(request: Request): OperatorAuthResult {
  const appEnv = process.env.APP_ENV?.trim().toLowerCase();
  const isLocalEnv =
    (process.env.NODE_ENV !== "production" || appEnv === "local") &&
    (!appEnv || LOCAL_APP_ENVS.has(appEnv));

  if (!isLocalEnv) {
    return {
      authorized: false,
      status: 403,
      code: "OPERATOR_ENV_FORBIDDEN",
      error: "Fault injection is disabled outside local synthetic demo environments.",
    };
  }

  const localCheck = isLoopbackOrigin(request);
  if (!localCheck.ok) {
    return {
      authorized: false,
      status: 403,
      code: "OPERATOR_ORIGIN_FORBIDDEN",
      error: localCheck.reason,
    };
  }

  const configuredToken =
    process.env.CAUSALSHIELD_OPERATOR_TOKEN?.trim() ||
    process.env.CAUSALSHIELD_FAULT_TOKEN?.trim();

  if (configuredToken) {
    const provided = extractOperatorToken(request);
    if (!provided || !safeTokenMatch(provided, configuredToken)) {
      return {
        authorized: false,
        status: 403,
        code: "OPERATOR_UNAUTHORIZED",
        error: "Unauthorized: valid operator token is required.",
      };
    }
    return { authorized: true, authMode: "token" };
  }

  const operatorHeader = request.headers.get("x-causalshield-operator");
  if (operatorHeader === "developer") {
    return { authorized: true, authMode: "local_developer" };
  }

  return {
    authorized: false,
    status: 403,
    code: "OPERATOR_UNAUTHORIZED",
    error: "Unauthorized: developer operator authorization is required.",
  };
}

/**
 * Guards privileged local operator routes: rejects untrusted browser claim headers
 * and validates server-side operator authorization, recording denied attempts in the audit log.
 */
export function guardOperatorRouteRequest(
  request: Request,
  meta: { incidentId: string; action: string },
): Response | null {
  const untrusted = rejectUntrustedBrowserHeaders(request, meta);
  if (untrusted) return untrusted;

  const auth = authorizeLocalOperator(request);
  if (!auth.authorized) {
    const auditEvent = recordAuditEvent({
      incidentId: meta.incidentId,
      actorId: "unauthorized-caller",
      role: "untrusted",
      action: meta.action,
      decision: "DENIED",
      reason: auth.error,
      executionOutcome: "NOT_EXECUTED",
      requestId: `req_auth_${randomUUID().slice(0, 8)}`,
    });
    return Response.json(
      {
        error: auth.error,
        code: auth.code,
        auditEvent,
      },
      { status: auth.status },
    );
  }

  return null;
}
