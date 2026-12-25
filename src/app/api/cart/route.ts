import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth";
import {
  addToCart,
  clearCart,
  setCartItemQuantity,
  viewCart,
} from "@/lib/commerce";
import { handleApiError } from "@/lib/http";
import { addToCartInputSchema, updateCartItemSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireAuthenticatedUser(req);
    return NextResponse.json(await viewCart(user));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser(req);
    const body = await req.json();
    const parsed = addToCartInputSchema.parse(body);
    return NextResponse.json(await addToCart(user, parsed));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuthenticatedUser(req);
    const body = await req.json();
    const parsed = updateCartItemSchema.parse(body);
    return NextResponse.json(
      await setCartItemQuantity(user, parsed.dishId, parsed.quantity)
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireAuthenticatedUser(req);
    return NextResponse.json(await clearCart(user));
  } catch (err) {
    return handleApiError(err);
  }
}
