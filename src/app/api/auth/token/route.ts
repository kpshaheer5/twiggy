import { NextResponse } from "next/server";
import { mintApiToken, requireAuthenticatedUser } from "@/lib/auth";
import { handleApiError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Mint a fresh personal MCP bearer token for the currently signed-in user. */
export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser(req);
    const { token, expiresAt } = await mintApiToken(user.id, "personal-mcp", 30);
    return NextResponse.json(
      {
        token,
        expiresAt: expiresAt.toISOString(),
        mcpUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/mcp`,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
