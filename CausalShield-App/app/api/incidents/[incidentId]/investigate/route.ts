import { z } from "zod";
import {
  executeOrDeduplicateInvestigation,
  getIncident,
  getIncidentRetryEligibility,
} from "@/lib/incidents";
import { getAuditEvents } from "@/lib/security/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const InvestigateBodySchema = z
  .object({
    retry: z.boolean().optional(),
  })
  .strict()
  .optional();

export async function POST(
  request: Request,
  { params }: { params: Promise<{ incidentId: string }> },
) {
  const { incidentId } = await params;

  let rawBody: unknown = undefined;
  try {
    const text = await request.text();
    if (text.trim().length > 0) {
      rawBody = JSON.parse(text);
    }
  } catch {
    return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsedBody = InvestigateBodySchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return Response.json(
      {
        error: "Arbitrary prompts or unexpected parameters are not accepted by the investigation endpoint.",
        code: "PROMPT_NOT_ACCEPTED",
      },
      { status: 400 },
    );
  }

  const incident = getIncident();
  if (incident.id === "—" || incident.id !== incidentId) {
    return Response.json(
      { error: `Incident '${incidentId}' was not found or is not active.` },
      { status: 404 },
    );
  }

  const outcome = await executeOrDeduplicateInvestigation(incident.id, {
    retry: parsedBody.data?.retry,
  });

  if (outcome.status === "cooldown_blocked" || outcome.status === "restricted_blocked") {
    return Response.json(
      {
        ok: false,
        code: outcome.errorCategory,
        errorCategory: outcome.errorCategory,
        retryPermitted: false,
        error: outcome.error,
        retryAfter: outcome.retryAfter,
        retryEligibility: outcome.retryEligibility,
        investigation: outcome.investigation,
        audit: getAuditEvents().events.filter((ev) => ev.incidentId === incident.id),
      },
      { status: outcome.status === "cooldown_blocked" ? 429 : 409 },
    );
  }

  const inv = outcome.investigation;
  return Response.json({
    ok: inv?.status === "SUPPORTED" || inv?.status === "INCONCLUSIVE",
    deduplicated: outcome.status === "deduplicated" || outcome.status === "in_flight",
    retryEligibility: getIncidentRetryEligibility(incident.id),
    investigation: inv,
    audit: getAuditEvents().events.filter((ev) => ev.incidentId === incident.id),
  });
}
