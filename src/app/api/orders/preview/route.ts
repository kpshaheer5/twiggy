import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth";
import { previewOrder } from "@/lib/commerce";
import { handleApiError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser(req);
    return NextResponse.json(await previewOrder(user));
  } catch (err) {
    return handleApiError(err);
  }
}
