import { hermesRunEvents, isHermesExecutionEnabled, stopHermesRun } from "@/lib/hermes";

export const runtime = "nodejs";

function disabledResponse() {
  return Response.json(
    {
      error: "Direct Hermes run control is disabled in local demo mode.",
      code: "HERMES_EXECUTION_DISABLED",
      disabled: true,
    },
    { status: 403 },
  );
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isHermesExecutionEnabled()) return disabledResponse();
  const { id } = await params;
  return Response.json(await hermesRunEvents(id));
}

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isHermesExecutionEnabled()) return disabledResponse();
  const { id } = await params;
  return Response.json(await stopHermesRun(id));
}
