import { z } from "zod";
import { guardOperatorRouteRequest } from "@/lib/security/operator-auth";
import { readBoundedJsonBody } from "@/lib/security/request-guard";
import { getDemoStoreSnapshot, setDemoStoreFault } from "@/lib/telemetry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FaultValueSchema = z.enum(["normal", "configuration_mismatch"]);

const FaultRequestSchema = z
  .union([
    z.object({ fault: FaultValueSchema }).strict(),
    z.object({ scenario: FaultValueSchema }).strict(),
  ]);

export async function GET(request: Request) {
  const blocked = guardOperatorRouteRequest(request, {
    incidentId: "INC-DEMO",
    action: "demo.fault.read",
  });
  if (blocked) return blocked;

  return Response.json(getDemoStoreSnapshot());
}

export async function POST(request: Request) {
  const blocked = guardOperatorRouteRequest(request, {
    incidentId: "INC-DEMO",
    action: "demo.fault.configure",
  });
  if (blocked) return blocked;

  const bounded = await readBoundedJsonBody(request, 4096, "FAULT_PAYLOAD_TOO_LARGE");
  if (!bounded.ok) return bounded.response;

  const parsed = FaultRequestSchema.safeParse(bounded.data);
  if (!parsed.success) {
    return Response.json(
      {
        error: "Unsupported fault value. Only 'normal' and 'configuration_mismatch' are accepted.",
        code: "INVALID_FAULT_VALUE",
      },
      { status: 400 },
    );
  }

  const nextFault = "fault" in parsed.data ? parsed.data.fault : parsed.data.scenario;
  const snapshot = setDemoStoreFault(nextFault);
  return Response.json({
    ok: true,
    ...snapshot,
  });
}
