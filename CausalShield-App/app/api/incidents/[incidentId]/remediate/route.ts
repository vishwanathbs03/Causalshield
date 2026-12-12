import { z } from "zod";
import { getIncident, saveRemediationResult } from "@/lib/incidents";
import { runRemediation } from "@/lib/remediation/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RemediateBodySchema = z
  .object({
    forceRetry: z.boolean().optional(),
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

  const parsed = RemediateBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      {
        error: "Unsupported remediation parameters. Arbitrary patches or paths are rejected.",
        code: "INVALID_REMEDIATION_REQUEST",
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

  const result = runRemediation({
    incidentId: incident.id,
    investigation: incident.investigation,
    existingProposal: incident.proposal,
    existingCandidate: incident.candidate,
    forceRetry: parsed.data?.forceRetry,
  });

  saveRemediationResult(incident.id, result);

  if (!result.ok) {
    return Response.json(
      {
        ok: false,
        error: result.error,
        policyDecision: result.policyDecision,
      },
      { status: result.policyDecision ? 403 : 400 },
    );
  }

  return Response.json({
    ok: true,
    reused: result.reused,
    proposal: result.proposal,
    candidate: result.candidate,
    policyDecision: result.policyDecision,
  });
}
