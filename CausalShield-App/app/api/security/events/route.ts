import { z } from "zod";
import { getAuditEvents } from "@/lib/security/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const QuerySchema = z.object({
  decision: z.enum(["ALLOWED", "DENIED"]).optional(),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawDecision = url.searchParams.get("decision") ?? undefined;

  const parsed = QuerySchema.safeParse({ decision: rawDecision });
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid decision filter. Expected 'ALLOWED' or 'DENIED'." },
      { status: 400 },
    );
  }

  return Response.json(getAuditEvents({ decision: parsed.data.decision }));
}
