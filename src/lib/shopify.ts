import "server-only";

import { connection } from "next/server";

/**
 * Shopify Admin GraphQL client.
 *
 * - Authenticates with the OAuth 2.0 Client Credentials Grant.
 * - Caches the access token in server memory and refreshes it
 *   5 minutes before `expires_in` elapses.
 * - Exposes a typed `shopifyAdminQuery<T>()` helper that surfaces both
 *   top-level GraphQL `errors` and mutation `userErrors`.
 *
 * This module must only ever be imported from server code (Route Handlers,
 * Server Actions, Server Components). The `server-only` import enforces that.
 */

const DEFAULT_API_VERSION = "2026-10";
const REFRESH_BUFFER_MS = 5 * 60 * 1000;
const MAX_RETRIES = 3;

export interface ShopifyConfig {
  storeDomain: string;
  clientId: string;
  clientSecret: string;
  apiVersion: string;
}

export interface ShopifyUserError {
  field?: string[] | null;
  message: string;
  code?: string | null;
}

export interface GraphQLErrorEntry {
  message: string;
  locations?: { line: number; column: number }[];
  path?: (string | number)[];
  extensions?: { code?: string; [key: string]: unknown };
}

/** Thrown for configuration, network, HTTP and top-level GraphQL errors. */
export class ShopifyApiError extends Error {
  readonly status: number;
  readonly graphQLErrors: GraphQLErrorEntry[];

  constructor(message: string, status = 500, graphQLErrors: GraphQLErrorEntry[] = []) {
    super(message);
    this.name = "ShopifyApiError";
    this.status = status;
    this.graphQLErrors = graphQLErrors;
  }
}

/** Thrown when a mutation payload contains a non-empty `userErrors` array. */
export class ShopifyUserErrorsError extends Error {
  readonly userErrors: ShopifyUserError[];

  constructor(userErrors: ShopifyUserError[]) {
    super(userErrors.map(formatUserError).join("; ") || "Shopify rejected the request");
    this.name = "ShopifyUserErrorsError";
    this.userErrors = userErrors;
  }
}

export function formatUserError(e: ShopifyUserError): string {
  const field = e.field?.filter((f) => f !== "input").join(".");
  return field ? `${field}: ${e.message}` : e.message;
}

export function getShopifyConfig(): ShopifyConfig {
  const storeDomain = process.env.SHOPIFY_STORE_DOMAIN?.trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  const clientId = process.env.SHOPIFY_CLIENT_ID?.trim();
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET?.trim();
  const apiVersion = process.env.SHOPIFY_API_VERSION?.trim() || DEFAULT_API_VERSION;

  const missing = [
    !storeDomain && "SHOPIFY_STORE_DOMAIN",
    !clientId && "SHOPIFY_CLIENT_ID",
    !clientSecret && "SHOPIFY_CLIENT_SECRET",
  ].filter(Boolean);

  if (missing.length > 0) {
    throw new ShopifyApiError(
      `Missing environment variables: ${missing.join(", ")}. Copy .env.example to .env.local and fill them in.`,
      500,
    );
  }

  return { storeDomain: storeDomain!, clientId: clientId!, clientSecret: clientSecret!, apiVersion };
}

/* -------------------------------------------------------------------------- */
/*                               Token handling                               */
/* -------------------------------------------------------------------------- */

interface CachedToken {
  accessToken: string;
  /** Epoch ms after which the token must be refreshed (expiry minus buffer). */
  refreshAt: number;
  scope?: string;
}

interface TokenStore {
  token: CachedToken | null;
  inflight: Promise<CachedToken> | null;
}

// Store on globalThis so the cache survives hot reloads in `next dev`.
const globalForShopify = globalThis as unknown as { __shopifyTokenStore?: TokenStore };
const tokenStore: TokenStore = (globalForShopify.__shopifyTokenStore ??= { token: null, inflight: null });

async function requestAccessToken(config: ShopifyConfig): Promise<CachedToken> {
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: config.clientId,
    client_secret: config.clientSecret,
  });

  let res: Response;
  try {
    res = await fetch(`https://${config.storeDomain}/admin/oauth/access_token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body,
      cache: "no-store",
    });
  } catch (err) {
    throw new ShopifyApiError(
      `Could not reach ${config.storeDomain} to fetch an access token: ${(err as Error).message}`,
      502,
    );
  }

  const text = await res.text();
  if (!res.ok) {
    let detail = text;
    try {
      const parsed = JSON.parse(text) as { error?: string; error_description?: string };
      detail = parsed.error_description || parsed.error || text;
    } catch {
      /* keep raw text */
    }
    throw new ShopifyApiError(
      `Client credentials token request failed (${res.status}): ${detail.slice(0, 300)}`,
      res.status === 400 || res.status === 401 ? 401 : 502,
    );
  }

  const json = JSON.parse(text) as { access_token?: string; expires_in?: number; scope?: string };
  if (!json.access_token) {
    throw new ShopifyApiError("Token response did not include an access_token", 502);
  }

  // Shopify returns expires_in in seconds (86399 for org-owned apps). Fall back to 1h if absent.
  const expiresInMs = (json.expires_in ?? 3600) * 1000;
  const refreshAt = Date.now() + Math.max(expiresInMs - REFRESH_BUFFER_MS, 30_000);

  return { accessToken: json.access_token, refreshAt, scope: json.scope };
}

/**
 * Returns a valid access token, fetching a new one when none is cached or when
 * the cached one is within 5 minutes of expiring. Concurrent callers share one request.
 */
export async function getAccessToken(options: { forceRefresh?: boolean } = {}): Promise<string> {
  const config = getShopifyConfig();
  const cached = tokenStore.token;

  if (!options.forceRefresh && cached && Date.now() < cached.refreshAt) {
    return cached.accessToken;
  }

  if (!tokenStore.inflight) {
    tokenStore.inflight = requestAccessToken(config)
      .then((token) => {
        tokenStore.token = token;
        return token;
      })
      .finally(() => {
        tokenStore.inflight = null;
      });
  }

  return (await tokenStore.inflight).accessToken;
}

export function invalidateAccessToken() {
  tokenStore.token = null;
}

/** Diagnostic info about the cached token (never exposes the token itself). */
export function getTokenStatus() {
  const t = tokenStore.token;
  return t
    ? { cached: true, refreshesInSeconds: Math.round((t.refreshAt - Date.now()) / 1000), scope: t.scope ?? null }
    : { cached: false, refreshesInSeconds: null, scope: null };
}

/* -------------------------------------------------------------------------- */
/*                               GraphQL helper                               */
/* -------------------------------------------------------------------------- */

export interface ShopifyQueryOptions {
  query: string;
  variables?: Record<string, unknown>;
  /** When true (default), any non-empty `userErrors` in the response throws `ShopifyUserErrorsError`. */
  throwOnUserErrors?: boolean;
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: GraphQLErrorEntry[];
  extensions?: unknown;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Collects `userErrors` from every top-level mutation payload in the response. */
export function collectUserErrors(data: unknown): ShopifyUserError[] {
  if (!data || typeof data !== "object") return [];
  const out: ShopifyUserError[] = [];
  for (const value of Object.values(data as Record<string, unknown>)) {
    if (value && typeof value === "object" && "userErrors" in value) {
      const ue = (value as { userErrors?: ShopifyUserError[] }).userErrors;
      if (Array.isArray(ue)) out.push(...ue);
    }
  }
  return out;
}

/**
 * Sends a typed GraphQL request to the Shopify Admin API.
 *
 * Throws `ShopifyApiError` for HTTP/top-level GraphQL errors and
 * `ShopifyUserErrorsError` when a mutation returns `userErrors`.
 * Retries automatically on throttling / 5xx, and once on 401 with a fresh token.
 */
export async function shopifyAdminQuery<T>({
  query,
  variables,
  throwOnUserErrors = true,
}: ShopifyQueryOptions): Promise<T> {
  // Never run Shopify calls during build-time prerendering.
  await connection();

  const config = getShopifyConfig();
  const endpoint = `https://${config.storeDomain}/admin/api/${config.apiVersion}/graphql.json`;

  let refreshedAfter401 = false;

  for (let attempt = 0; ; attempt++) {
    const token = await getAccessToken();

    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Shopify-Access-Token": token,
        },
        body: JSON.stringify({ query, variables }),
        cache: "no-store",
      });
    } catch (err) {
      if (attempt < MAX_RETRIES) {
        await sleep(500 * 2 ** attempt);
        continue;
      }
      throw new ShopifyApiError(`Network error calling Shopify: ${(err as Error).message}`, 502);
    }

    if (res.status === 401 && !refreshedAfter401) {
      refreshedAfter401 = true;
      invalidateAccessToken();
      continue;
    }

    if ((res.status === 429 || res.status >= 500) && attempt < MAX_RETRIES) {
      const retryAfter = Number(res.headers.get("Retry-After"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt);
      continue;
    }

    const text = await res.text();
    let json: GraphQLResponse<T>;
    try {
      json = JSON.parse(text) as GraphQLResponse<T>;
    } catch {
      throw new ShopifyApiError(`Shopify returned ${res.status}: ${text.slice(0, 300)}`, res.status || 502);
    }

    if (json.errors?.length) {
      const throttled = json.errors.some((e) => e.extensions?.code === "THROTTLED");
      if (throttled && attempt < MAX_RETRIES) {
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      const message = json.errors.map((e) => e.message).join("; ");
      throw new ShopifyApiError(message, throttled ? 429 : res.ok ? 400 : res.status, json.errors);
    }

    if (!res.ok) {
      throw new ShopifyApiError(`Shopify returned HTTP ${res.status}`, res.status);
    }

    if (!json.data) {
      throw new ShopifyApiError("Shopify response contained no data", 502);
    }

    if (throwOnUserErrors) {
      const userErrors = collectUserErrors(json.data);
      if (userErrors.length) throw new ShopifyUserErrorsError(userErrors);
    }

    return json.data;
  }
}
