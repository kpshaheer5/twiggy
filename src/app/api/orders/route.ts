import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth";
import { listUserOrders, placeOrder } from "@/lib/commerce";
import { handleApiError } from "@/lib/http";
import { placeOrderInputSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireAuthenticatedUser(req);
    return NextResponse.json({ orders: await listUserOrders(user, 15) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser(req);
    const body = await req.json();
    const parsed = placeOrderInputSchema.parse(body);
    return NextResponse.json(await placeOrder(user, parsed), { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
