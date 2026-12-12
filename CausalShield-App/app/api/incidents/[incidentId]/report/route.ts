import { ReportExportFormatSchema } from "@/lib/contracts";
import { getIncident, saveIncidentReport } from "@/lib/incidents";
import {
  generateIncidentReport,
  getSavedIncidentReport,
  renderIncidentReportHtml,
} from "@/lib/reports/incident-report";
import { getAuditEvents } from "@/lib/security/audit";
import { emitWorkflowEvent, getWorkflowEventsSince } from "@/lib/workflow/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ incidentId: string }> },
) {
  const { incidentId } = await params;
  const url = new URL(request.url);
  const rawFormat = url.searchParams.get("format") ?? "json";

  const parsedFormat = ReportExportFormatSchema.safeParse(rawFormat);
  if (!parsedFormat.success) {
    return Response.json(
      { error: "Unsupported report format. Expected 'json' or 'html'." },
      { status: 400 },
    );
  }

  const incident = getIncident();
  const saved = getSavedIncidentReport(incidentId);
  const report = incident.id === incidentId && incident.report ? incident.report : saved;

  if (!report) {
    return Response.json(
      {
        reportStatus: "NOT_GENERATED",
        error: `No incident report has been generated yet for '${incidentId}'.`,
      },
      { status: 404 },
    );
  }

  if (parsedFormat.data === "html") {
    emitWorkflowEvent({
      incidentId: report.incidentId,
      nodeId: "incident_report",
      eventType: "REPORT_EXPORT_REQUESTED",
      status: "COMPLETED",
      severity: "info",
      message: `Printable HTML report exported for ${report.reportId}.`,
    });
    return new Response(renderIncidentReportHtml(report), {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  return Response.json({ reportStatus: "GENERATED", report });
}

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

  const auditEvents = getAuditEvents().events;
  const redactionCount = getWorkflowEventsSince(-1).events.filter(
    (ev) => ev.incidentId === incident.id && ev.eventType === "SECRET_REDACTED",
  ).length;

  const result = generateIncidentReport({
    incident,
    auditEvents,
    redactionCount,
  });

  if (!result.ok) {
    return Response.json({ ok: false, error: result.error }, { status: 400 });
  }

  saveIncidentReport(incident.id, result.report);
  return Response.json({ ok: true, reportStatus: "GENERATED", report: result.report });
}
