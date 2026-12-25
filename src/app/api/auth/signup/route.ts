import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  setSessionCookieOptions,
  signSessionJwt,
  toPublicUser,
} from "@/lib/auth";
import { AUTH_COOKIE_NAME } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { getCityCenter, normalizeAllergenList } from "@/lib/guardrails";
import { handleApiError } from "@/lib/http";
import { signupSchema } from "@/lib/schemas";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signupSchema.parse(body);
    const db = getDb();
    const normalizedEmail = parsed.email.trim().toLowerCase();

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing) {
      throw new AppError(
        "BAD_REQUEST",
        "An account with this email already exists. Please log in instead.",
        409
      );
    }

    const passwordHash = await bcrypt.hash(parsed.password, 10);
    const center = getCityCenter(parsed.city);

    const [created] = await db
      .insert(users)
      .values({
        email: normalizedEmail,
        passwordHash,
        name: parsed.name.trim(),
        city: parsed.city,
        address: parsed.address.trim(),
        lat: center.lat,
        lng: center.lng,
        diet: parsed.diet,
        allergens: normalizeAllergenList(parsed.allergens),
        defaultBudget: parsed.defaultBudget,
        isEval: false,
      })
      .returning();

    if (!created) {
      throw new AppError("BAD_REQUEST", "Could not create account.", 500);
    }

    const jwt = await signSessionJwt(created);
    const res = NextResponse.json(
      { user: toPublicUser(created) },
      { status: 201 }
    );
    res.cookies.set(AUTH_COOKIE_NAME, jwt, setSessionCookieOptions());
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
