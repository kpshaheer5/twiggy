import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { apiTokens, users, type UserRow } from "@/db/schema";
import { AUTH_COOKIE_NAME } from "./constants";
import { AppError } from "./errors";

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new AppError(
        "CONFIG_ERROR",
        "JWT_SECRET is required in production.",
        500
      );
    }
    // Local dev-only fallback so initial scaffolding runs clearly without crashing build.
    return new TextEncoder().encode("dev-only-insecure-secret-change-in-env");
  }
  return new TextEncoder().encode(secret);
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateOpaqueToken(): string {
  return `tg_${crypto.randomBytes(28).toString("base64url")}`;
}

export interface SessionPayload {
  sub: string;
  email: string;
}

export async function signSessionJwt(user: Pick<UserRow, "id" | "email">): Promise<string> {
  return new SignJWT({ email: user.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecretKey());
}

export async function verifySessionJwt(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
      return null;
    }
    return { sub: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

export async function mintApiToken(
  userId: string,
  label = "mcp",
  ttlDays = 30
): Promise<{ token: string; expiresAt: Date }> {
  const db = getDb();
  const token = generateOpaqueToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

  await db.insert(apiTokens).values({
    userId,
    tokenHash,
    label,
    expiresAt,
  });

  return { token, expiresAt };
}

export async function authenticateBearerToken(
  rawToken: string
): Promise<UserRow | null> {
  const trimmed = rawToken.trim();
  if (!trimmed) return null;

  const db = getDb();
  const tokenHash = hashToken(trimmed);
  const now = new Date();

  const rows = await db
    .select({ user: users })
    .from(apiTokens)
    .innerJoin(users, eq(apiTokens.userId, users.id))
    .where(and(eq(apiTokens.tokenHash, tokenHash), gt(apiTokens.expiresAt, now)))
    .limit(1);

  if (rows[0]?.user) {
    return rows[0].user;
  }

  // Fallback: also accept a valid signed web session JWT passed as Bearer
  const jwt = await verifySessionJwt(trimmed);
  if (!jwt) return null;

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, jwt.sub))
    .limit(1);
  return user ?? null;
}

export function extractBearerFromRequest(req: Request): string | null {
  const header = req.headers.get("authorization") ?? req.headers.get("Authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() ?? null;
}

export async function getAuthenticatedUser(req?: Request): Promise<UserRow | null> {
  if (req) {
    const bearer = extractBearerFromRequest(req);
    if (bearer) {
      return authenticateBearerToken(bearer);
    }
  }

  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!sessionToken) return null;

  const payload = await verifySessionJwt(sessionToken);
  if (!payload) return null;

  const db = getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);
  return user ?? null;
}

export async function requireAuthenticatedUser(req?: Request): Promise<UserRow> {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    throw new AppError(
      "UNAUTHORIZED",
      "Authentication required. Provide a valid Bearer token or sign in.",
      401
    );
  }
  return user;
}

export function toPublicUser(user: UserRow) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    city: user.city,
    address: user.address,
    diet: user.diet,
    allergens: user.allergens,
    defaultBudget: user.defaultBudget,
    isEval: user.isEval,
    createdAt: user.createdAt.toISOString(),
  };
}

export function setSessionCookieOptions(maxAgeSeconds = 7 * 24 * 60 * 60) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
