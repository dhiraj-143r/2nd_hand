/**
 * Consistent API response envelope: { success, data?, error? }
 * plus safe JSON parsing + Zod validation for route handlers.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { NotFoundError, UnauthorizedError } from "@/lib/auth/session";

export interface ApiErrorBody {
  code: string;
  message: string;
  /** Field-level validation messages, keyed by field path. */
  fields?: Record<string, string>;
}

export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ success: true, data }, { status: 200, ...init });
}

export function fail(
  status: number,
  code: string,
  message: string,
  extra?: { fields?: Record<string, string>; headers?: HeadersInit }
): NextResponse {
  const error: ApiErrorBody = { code, message };
  if (extra?.fields) error.fields = extra.fields;
  return NextResponse.json(
    { success: false, error },
    { status, headers: extra?.headers }
  );
}

export const badRequest = (message: string, fields?: Record<string, string>) =>
  fail(400, "BAD_REQUEST", message, { fields });

export const unauthorized = (message = "Authentication required", code = "UNAUTHORIZED") =>
  fail(401, code, message);

export const forbidden = (message = "You do not have access to this resource", code = "FORBIDDEN") =>
  fail(403, code, message);

export const notFound = (message = "Not found") => fail(404, "NOT_FOUND", message);

export const tooManyRequests = (retryAfterSeconds: number) =>
  fail(429, "RATE_LIMITED", "Too many attempts. Please try again shortly.", {
    headers: { "Retry-After": String(retryAfterSeconds) },
  });

export const serverError = () =>
  fail(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");

/**
 * Parse + validate a JSON body against a Zod schema.
 * Returns either the typed data or a ready-to-return 400 response.
 * Never throws on malformed JSON; never echoes raw input back.
 */
export async function parseBody<S extends z.ZodType>(
  req: Request,
  schema: S
): Promise<{ data: z.output<S>; error?: never } | { data?: never; error: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { error: badRequest("Request body must be valid JSON") };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "_";
      fields[key] ??= issue.message;
    }
    return { error: badRequest("Invalid input", fields) };
  }
  return { data: parsed.data };
}

/**
 * Catch-all for route handlers: translates known auth errors to envelopes
 * and hides everything else behind a generic 500 (no stack traces to clients).
 */
export function handleRouteError(err: unknown): NextResponse {
  if (err instanceof UnauthorizedError) return unauthorized(err.message);
  // Admin gate: non-admins get an indistinguishable 404 (never 403), so the
  // admin surface's existence is never revealed.
  if (err instanceof NotFoundError) return notFound(err.message);
  console.error("[api] unhandled route error:", err);
  return serverError();
}
