import { submitRejectionDecision } from "@/lib/approval/store";
import { getIncident, saveApprovalResult } from "@/lib/incidents";
import {
  readBoundedJsonBody,
  rejectUntrustedBrowserHeaders,
} from "@/lib/security/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ incidentId: string }> },
) {
  const { incidentId } = await params;

  const untrusted = rejectUntrustedBrowserHeaders(request, {
    incidentId,
    action: "approval.reject",
  });
  if (untrusted) return untrusted;

  const bounded = await readBoundedJsonBody(
    request,
    8192,
    "REJECTION_PAYLOAD_TOO_LARGE",
  );
  if (!bounded.ok) return bounded.response;

  const incident = getIncident();
  if (incident.id === "—" || incident.id !== incidentId) {
    return Response.json(
      { error: `Incident '${incidentId}' was not found or is not active.` },
      { status: 404 },
    );
  }

  const result = submitRejectionDecision({
    incident,
    requestBody: bounded.data,
    request,
  });

  if (!result.ok) {
    return Response.json(
      { ok: false, code: result.code, error: result.error },
      { status: result.status },
    );
  }

  saveApprovalResult(incident.id, result.approval);
  return Response.json({ ok: true, approval: result.approval });
}
