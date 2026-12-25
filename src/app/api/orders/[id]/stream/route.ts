import { requireAuthenticatedUser } from "@/lib/auth";
import { trackOrder } from "@/lib/commerce";
import { handleApiError } from "@/lib/http";
import { trackOrderInputSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/orders/[id]/stream (G3)
 * Server-Sent Events stream pushing deterministic live order transitions
 * (PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED / CANCELLED).
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser(req);
    const { id } = await context.params;
    const parsed = trackOrderInputSchema.parse({ orderId: id });

    // Validate ownership immediately before opening SSE stream
    const initial = await trackOrder(user, parsed);

    const encoder = new TextEncoder();
    let timer: ReturnType<typeof setInterval> | null = null;
    let closed = false;

    const stream = new ReadableStream({
      start(controller) {
        let lastStatus = initial.status;
        const send = (event: string, data: unknown) => {
          if (closed) return;
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        };

        send("status", initial);

        if (initial.status === "DELIVERED" || initial.status === "CANCELLED") {
          closed = true;
          controller.close();
          return;
        }

        const startedAt = Date.now();
        timer = setInterval(async () => {
          if (closed) return;
          // Auto-close after 4 minutes to avoid hanging serverless invocations
          if (Date.now() - startedAt > 4 * 60 * 1000) {
            if (timer) clearInterval(timer);
            closed = true;
            controller.close();
            return;
          }

          try {
            const latest = await trackOrder(user, parsed);
            if (latest.status !== lastStatus) {
              lastStatus = latest.status;
              send("status", latest);
            } else {
              send("heartbeat", {
                status: latest.status,
                elapsedSeconds: latest.elapsedSeconds,
              });
            }

            if (latest.status === "DELIVERED" || latest.status === "CANCELLED") {
              if (timer) clearInterval(timer);
              closed = true;
              controller.close();
            }
          } catch {
            if (timer) clearInterval(timer);
            closed = true;
            controller.close();
          }
        }, 4000);

        req.signal.addEventListener("abort", () => {
          if (timer) clearInterval(timer);
          closed = true;
          try {
            controller.close();
          } catch {
            // Stream already closed
          }
        });
      },
      cancel() {
        if (timer) clearInterval(timer);
        closed = true;
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
