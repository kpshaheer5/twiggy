import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "twiggy-genie",
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
    hasGeminiKey: Boolean(
      process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY
    ),
    timestamp: new Date().toISOString(),
  });
}
