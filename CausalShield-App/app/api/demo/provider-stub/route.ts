import { z } from "zod";
import {
  clearProviderDiagnostics,
  getProviderTestStubMode,
  setProviderTestStubMode,
} from "@/lib/hermes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const StubSchema = z
  .object({
    mode: z.enum([
      "live",
      "rate_limit_429",
      "quota_exhausted_429",
      "billing_restricted_429",
      "recovered_supported",
    ]),
    retryAfterSeconds: z.number().int().min(1).max(30).optional(),
  })
  .strict();

function isLoopbackHost(hostHeader: string | null): boolean {
  if (!hostHeader) return true;
  const hostname = hostHeader.split(":")[0]?.toLowerCase() ?? "";
  return hostname === "127.0.0.1" || hostname === "localhost" || hostname === "::1" || hostname === "[::1]";
}

export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production" || !isLoopbackHost(request.headers.get("host"))) {
    return Response.json({ error: "Test provider stub is disabled." }, { status: 403 });
  }
  return Response.json({ mode: getProviderTestStubMode() });
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || !isLoopbackHost(request.headers.get("host"))) {
    return Response.json(
      { error: "Test provider stub cannot be activated in production or non-loopback mode." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = StubSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid stub mode." }, { status: 400 });
  }

  clearProviderDiagnostics();
  setProviderTestStubMode(parsed.data.mode, parsed.data.retryAfterSeconds ?? 4);
  return Response.json({ ok: true, mode: getProviderTestStubMode() });
}
