import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Shopify webhook verification helpers.
 *
 * Shopify signs each webhook with HMAC-SHA256 over the RAW request body,
 * using the app's webhook secret, and sends the base64 digest in
 * `X-Shopify-Hmac-Sha256`. The verification MUST run against the exact bytes
 * Shopify sent — `await req.json()` would re-serialize and break the signature,
 * so routes read the body with `await req.text()` and pass it here.
 */

export interface WebhookHeaders {
  hmac: string | null;
  topic: string | null;
  shopDomain: string | null;
  webhookId: string | null;
  apiVersion: string | null;
  triggeredAt: string | null;
}

export function readWebhookHeaders(h: Headers): WebhookHeaders {
  return {
    hmac: h.get("x-shopify-hmac-sha256"),
    topic: h.get("x-shopify-topic"),
    shopDomain: h.get("x-shopify-shop-domain"),
    webhookId: h.get("x-shopify-webhook-id"),
    apiVersion: h.get("x-shopify-api-version"),
    triggeredAt: h.get("x-shopify-triggered-at"),
  };
}

export function getWebhookSecret(): string {
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET?.trim();
  if (!secret) {
    throw new Error("SHOPIFY_WEBHOOK_SECRET is not configured");
  }
  return secret;
}

export function getExpectedShopDomain(): string | null {
  const d = process.env.SHOPIFY_STORE_DOMAIN?.trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  return d || null;
}

/**
 * Constant-time compare of the Shopify-supplied HMAC against one computed
 * locally over the raw request body. Returns false for any shape mismatch
 * instead of throwing, so the caller can always answer 401.
 */
export function verifyShopifyHmac(rawBody: string, hmacHeader: string | null, secret: string): boolean {
  if (!hmacHeader) return false;

  let provided: Buffer;
  try {
    provided = Buffer.from(hmacHeader, "base64");
  } catch {
    return false;
  }

  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest();

  // timingSafeEqual throws when lengths differ — guard first to keep it constant-time per length.
  if (provided.length !== expected.length) return false;
  return timingSafeEqual(provided, expected);
}
