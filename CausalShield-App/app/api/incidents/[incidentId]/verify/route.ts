import { getIncident, saveVerificationResult } from "@/lib/incidents";
import { runIndependentVerification } from "@/lib/verification/oracle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ incidentId: string }> },
) {
  const { incidentId } = await params;
  const incident = getIncident();
  if (incident.id === "—" || incident.id !== incidentId) {
    return Response.json(
      { error: `Incident '${incidentId}' was not found or is not active.` },
      { status: 404 },
    );
  }

  if (!incident.proposal || !incident.candidate) {
    return Response.json(
      { error: "Generate a valid remediation proposal and candidate before running verification." },
      { status: 400 },
    );
  }

  const verification = runIndependentVerification({
    incidentId: incident.id,
    proposal: incident.proposal,
    candidate: incident.candidate,
  });

  saveVerificationResult(incident.id, verification);

  return Response.json({
    ok: verification.verdict === "PASS",
    verification,
  });
}
