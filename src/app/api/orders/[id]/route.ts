import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth";
import { cancelOrder, trackOrder } from "@/lib/commerce";
import { handleApiError } from "@/lib/http";
import { cancelOrderInputSchema, trackOrderInputSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser(req);
    const { id } = await context.params;
    const parsed = trackOrderInputSchema.parse({ orderId: id });
    return NextResponse.json(await trackOrder(user, parsed));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser(req);
    const { id } = await context.params;
    const parsed = cancelOrderInputSchema.parse({ orderId: id });
    return NextResponse.json(await cancelOrder(user, parsed));
  } catch (err) {
    return handleApiError(err);
  }
}
