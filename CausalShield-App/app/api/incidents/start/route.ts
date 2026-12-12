import { isAutonomousIncidentEnabled, startIncident } from "@/lib/incidents";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isAutonomousIncidentEnabled()) {
    return Response.json(
      {
        error: "Automated incident execution and GitHub PR workflows are disabled in local demo mode.",
        code: "AUTOMATION_DISABLED",
        disabled: true,
      },
      { status: 403 },
    );
  }
  return Response.json(startIncident(new URL(request.url).origin), { status: 202 });
}
