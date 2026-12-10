import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";

import { ShopifyApiError, ShopifyUserErrorsError } from "@/lib/shopify";
import type { ApiErrorBody } from "@/lib/types";

/** Thrown inside handlers for client-side errors (bad input, not found). */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function errorResponse(err: unknown): NextResponse<ApiErrorBody> {
  if (err instanceof z.ZodError) {
    const issues = err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return NextResponse.json(
      {
        error: issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join("; "),
        issues,
      },
      { status: 422 },
    );
  }
  if (err instanceof ShopifyUserErrorsError) {
    return NextResponse.json({ error: err.message, userErrors: err.userErrors }, { status: 422 });
  }
  if (err instanceof ShopifyApiError) {
    console.error("[shopify]", err.message, err.graphQLErrors);
    return NextResponse.json({ error: err.message }, { status: err.status >= 400 ? err.status : 502 });
  }
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error("[api] Unexpected error", err);
  return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
}

/** Wraps a route handler so every thrown error becomes a consistent JSON error response. */
export function handle<Args extends unknown[]>(fn: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function searchParamsObject(req: Request): Record<string, string> {
  return Object.fromEntries(new URL(req.url).searchParams.entries());
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
}

/** Builds first/after or last/before variables for cursor pagination. */
export function cursorVariables(p: { first?: number; after?: string; before?: string }, pageSize = 25) {
  const size = p.first ?? pageSize;
  if (p.before) return { last: size, before: p.before };
  return { first: size, after: p.after ?? null };
}

/** Escapes a value for Shopify search syntax. */
export function searchValue(v: string): string {
  return `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}
