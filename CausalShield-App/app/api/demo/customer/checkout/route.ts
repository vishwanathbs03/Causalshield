import { randomUUID } from "node:crypto";
import { z } from "zod";
import { checkout } from "@/demo/checkout";
import { recordDuplicateCustomerIncident, registerCustomerIncident } from "@/lib/incidents";
import { getActiveCustomerConfig, recordCustomerCheckoutAttempt } from "@/lib/telemetry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CustomerCheckoutRequestSchema = z.object({
  productId: z.string().min(1).max(64).default("wireless-headphones"),
  quantity: z.number().int().min(1).max(10).default(1),
});

export async function POST(request: Request) {
  let rawBody: unknown = {};
  try {
    const text = await request.text();
    if (text.trim().length > 0) {
      rawBody = JSON.parse(text);
    }
  } catch {
    return Response.json(
      { ok: false, status: 400, error: "Invalid JSON payload." },
      { status: 400 },
    );
  }

  const parsed = CustomerCheckoutRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        status: 400,
        error: "Invalid checkout request. Quantity must be an integer between 1 and 10.",
      },
      { status: 400 },
    );
  }

  const requestId = `req_${randomUUID().slice(0, 8)}`;
  const activeConfig = getActiveCustomerConfig();
  const result = checkout(activeConfig);

  const { event, incidentId, deduplicated } = recordCustomerCheckoutAttempt(
    result,
    requestId,
    registerCustomerIncident,
    recordDuplicateCustomerIncident,
  );

  return Response.json(
    {
      ok: result.ok,
      status: result.status,
      productId: parsed.data.productId,
      quantity: parsed.data.quantity,
      requestId,
      eventId: event.eventId,
      observedAt: event.observedAt,
      scenarioVersion: event.scenarioVersion,
      service: event.service,
      ...(result.ok ? { receipt: result.receipt } : { error: result.error }),
      ...(incidentId ? { incidentId, deduplicated } : {}),
    },
    { status: result.status },
  );
}
