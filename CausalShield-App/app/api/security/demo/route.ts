import { z } from "zod";
import { getIncident } from "@/lib/incidents";
import { executeTool, resolveSyntheticDemoPrincipal } from "@/lib/security/gateway";
import { isLoopbackOrigin } from "@/lib/security/operator-auth";
import {
  readBoundedJsonBody,
  rejectUntrustedBrowserHeaders,
} from "@/lib/security/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DemoRequestSchema = z
  .object({
    scenario: z.enum(["allowed_evidence_read", "blocked_shell_action"]),
  })
  .strict();

export async function POST(request: Request) {
  const isLocalEnv =
    process.env.NODE_ENV !== "production" || process.env.APP_ENV === "local";
  if (!isLocalEnv) {
    return Response.json(
      {
        error: "Security demo scenarios are disabled outside local synthetic demo environments.",
        code: "SECURITY_DEMO_DISABLED",
      },
      { status: 403 },
    );
  }

  const localCheck = isLoopbackOrigin(request);
  if (!localCheck.ok) {
    return Response.json(
      { error: localCheck.reason, code: "OPERATOR_ORIGIN_FORBIDDEN" },
      { status: 403 },
    );
  }

  const currentIncident = getIncident();
  const incidentId = currentIncident.id !== "—" ? currentIncident.id : "INC-SECURITY-DEMO";

  const untrusted = rejectUntrustedBrowserHeaders(request, {
    incidentId,
    action: "security.demo",
  });
  if (untrusted) return untrusted;

  const bounded = await readBoundedJsonBody(
    request,
    4096,
    "SECURITY_DEMO_PAYLOAD_TOO_LARGE",
  );
  if (!bounded.ok) return bounded.response;

  const parsed = DemoRequestSchema.safeParse(bounded.data);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid scenario. Expected 'allowed_evidence_read' or 'blocked_shell_action'." },
      { status: 400 },
    );
  }

  // Identity is always resolved server-side; browser-supplied roles are never accepted.
  const principal = resolveSyntheticDemoPrincipal("Investigator");

  const result =
    parsed.data.scenario === "allowed_evidence_read"
      ? await executeTool({
          principal,
          incidentId,
          toolName: "read_evidence",
          args: { id: "demo-evidence-001" },
        })
      : await executeTool({
          principal,
          incidentId,
          toolName: "shell.exec",
          args: { command: "whoami" },
        });

  return Response.json(result, { status: result.decision === "ALLOWED" ? 200 : 403 });
}
