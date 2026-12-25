import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { requireAuthenticatedUser, toPublicUser } from "@/lib/auth";
import { getCityCenter, normalizeAllergenList } from "@/lib/guardrails";
import { handleApiError } from "@/lib/http";
import { profileUpdateSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const user = await requireAuthenticatedUser(req);
    return NextResponse.json({ user: toPublicUser(user) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuthenticatedUser(req);
    const body = await req.json();
    const parsed = profileUpdateSchema.parse(body);

    const db = getDb();
    const city = parsed.city ?? user.city;
    const center = parsed.city ? getCityCenter(parsed.city) : { lat: user.lat, lng: user.lng };

    const [updated] = await db
      .update(users)
      .set({
        name: parsed.name?.trim() ?? user.name,
        city,
        address: parsed.address?.trim() ?? user.address,
        lat: center.lat,
        lng: center.lng,
        diet: parsed.diet ?? user.diet,
        allergens: parsed.allergens
          ? normalizeAllergenList(parsed.allergens)
          : user.allergens,
        defaultBudget: parsed.defaultBudget ?? user.defaultBudget,
      })
      .where(eq(users.id, user.id))
      .returning();

    return NextResponse.json({ user: toPublicUser(updated ?? user) });
  } catch (err) {
    return handleApiError(err);
  }
}
