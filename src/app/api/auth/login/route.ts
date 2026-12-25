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
import { handleApiError } from "@/lib/http";
import { loginSchema } from "@/lib/schemas";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);
    const db = getDb();

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, parsed.email.trim().toLowerCase()))
      .limit(1);

    if (!user) {
      throw new AppError("UNAUTHORIZED", "Invalid email or password.", 401);
    }

    const valid = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!valid) {
      throw new AppError("UNAUTHORIZED", "Invalid email or password.", 401);
    }

    const jwt = await signSessionJwt(user);
    const res = NextResponse.json({ user: toPublicUser(user) });
    res.cookies.set(AUTH_COOKIE_NAME, jwt, setSessionCookieOptions());
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
