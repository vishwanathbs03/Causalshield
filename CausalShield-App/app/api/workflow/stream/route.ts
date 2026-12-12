import { getWorkflowEventsSince, subscribeWorkflowEvents } from "@/lib/workflow/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawCursor = url.searchParams.get("cursor");
  const mode = url.searchParams.get("mode");
  const cursor = rawCursor !== null && /^-?\d+$/.test(rawCursor) ? Number(rawCursor) : -1;

  const accept = request.headers.get("accept") ?? "";
  if (mode === "poll" || !accept.includes("text/event-stream")) {
    return Response.json(getWorkflowEventsSince(cursor));
  }

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | undefined;
  let keepalive: ReturnType<typeof setInterval> | undefined;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const initial = getWorkflowEventsSince(cursor);
      for (const event of initial.events) {
        controller.enqueue(encoder.encode(`id: ${event.seq}\ndata: ${JSON.stringify(event)}\n\n`));
      }

      unsubscribe = subscribeWorkflowEvents((event) => {
        if (event.seq > cursor) {
          controller.enqueue(encoder.encode(`id: ${event.seq}\ndata: ${JSON.stringify(event)}\n\n`));
        }
      });

      keepalive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          // Stream closed
        }
      }, 15_000);

      request.signal.addEventListener("abort", () => {
        if (keepalive) clearInterval(keepalive);
        unsubscribe?.();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
    cancel() {
      if (keepalive) clearInterval(keepalive);
      unsubscribe?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
