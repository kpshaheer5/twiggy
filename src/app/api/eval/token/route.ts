import crypto from "crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { mintApiToken } from "@/lib/auth";
import { getCityCenter, normalizeAllergenList } from "@/lib/guardrails";
import { handleApiError } from "@/lib/http";
import { evalTokenRequestSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/eval/token
 * Creates a fresh, isolated user with the exact requested dietary profile,
 * stores a SHA-256 hashed bearer token in `api_tokens`, and returns `{ token }`.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = evalTokenRequestSchema.parse(body);

    const db = getDb();
    const suffix = crypto.randomBytes(6).toString("hex");
    const email = `eval_${suffix}@twiggygenie.local`;
    const randomPasswordHash = await bcrypt.hash(
      crypto.randomBytes(24).toString("hex"),
      8
    );
    const center = getCityCenter(parsed.city);
    const normalizedAllergens = normalizeAllergenList(parsed.allergens);

    const [createdUser] = await db
      .insert(users)
      .values({
        email,
        passwordHash: randomPasswordHash,
        name: `Eval User (${parsed.diet}, ${parsed.city})`,
        city: parsed.city,
        address: parsed.address ?? `Central ${parsed.city}`,
        lat: center.lat,
        lng: center.lng,
        diet: parsed.diet,
        allergens: normalizedAllergens,
        defaultBudget: parsed.budget,
        isEval: true,
      })
      .returning({ id: users.id });

    if (!createdUser) {
      return NextResponse.json(
        { error: "INTERNAL_ERROR", message: "Could not create isolated eval user." },
        { status: 500 }
      );
    }

    const { token } = await mintApiToken(createdUser.id, "eval", 7);
    return NextResponse.json({ token }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
