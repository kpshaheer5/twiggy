import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { isAppError } from "./errors";

export function handleApiError(err: unknown) {
  if (isAppError(err)) {
    return NextResponse.json(err.toJSON(), { status: err.status });
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: "BAD_REQUEST",
        message: err.issues[0]?.message ?? "Invalid request payload.",
        issues: err.issues,
      },
      { status: 400 }
    );
  }
  console.error("Unhandled API error:", err);
  return NextResponse.json(
    {
      error: "INTERNAL_ERROR",
      message: "Something went wrong on the server.",
    },
    { status: 500 }
  );
}
