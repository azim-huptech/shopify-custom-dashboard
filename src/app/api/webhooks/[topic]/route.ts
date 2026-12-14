import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { WEBHOOK_HANDLERS, hasHandler } from "@/lib/webhooks/handlers";
import { clientIpFrom, perIpLimiter, perShopLimiter } from "@/lib/webhooks/rate-limit";
import {
  getExpectedShopDomain,
  getWebhookSecret,
  readWebhookHeaders,
  verifyShopifyHmac,
} from "@/lib/webhooks/verify";

/**
 * Shopify webhook endpoint. One route handles every topic; the `[topic]` path
 * segment lets Shopify's admin UI show meaningful URLs when an app registers
 * for several topics, but the authoritative topic comes from the signed
 * `X-Shopify-Topic` header — never trust the URL.
 *
 * Pipeline, in strict order so cheap checks reject before any DB / Shopify call:
 *   1. Per-IP rate limit  (blocks floods from a single source)
 *   2. HMAC verify        (rejects forged / tampered bodies)
 *   3. Shop-domain check  (rejects traffic from an unexpected shop)
 *   4. Per-shop rate limit (secondary cap)
 *   5. Idempotency insert (dedup by X-Shopify-Webhook-Id)
 *   6. Handler + mark processed
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FORCE_401: ReadonlyArray<{ reason: string }> = []; // kept for grep: all 401s share one body.

function unauthorized(reason: string): NextResponse {
  // Don't leak which check failed to the caller — a single generic 401 makes
  // probing harder. The reason is logged for operators.
  console.warn(`[webhook] 401 ${reason}`);
  void FORCE_401;
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ topic: string[] | string }> },
): Promise<NextResponse> {
  const params = await ctx.params;
  // [topic] is a single segment; normalise either shape.
  const urlTopic = Array.isArray(params.topic) ? params.topic.join("/") : params.topic;

  // 1. Per-IP rate limit — runs BEFORE auth so an attacker spamming us can't
  //    make us do HMAC work on every request. Legit Shopify traffic from a
  //    single egress IP stays well under 100/10s.
  const ip = clientIpFrom(req);
  const ipCheck = await perIpLimiter.check(ip);
  if (!ipCheck.allowed) {
    return NextResponse.json(
      { error: "Too Many Requests" },
      { status: 429, headers: { "Retry-After": String(ipCheck.retryAfterSeconds) } },
    );
  }

  // 2. HMAC verify. Read the RAW body — `req.json()` would reparse and lose
  //    byte-exact equality with what Shopify signed.
  const rawBody = await req.text();
  const headers = readWebhookHeaders(req.headers);

  let secret: string;
  try {
    secret = getWebhookSecret();
  } catch (err) {
    console.error("[webhook] secret misconfigured", err);
    return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  }

  if (!verifyShopifyHmac(rawBody, headers.hmac, secret)) {
    return unauthorized("hmac mismatch");
  }

  // 3. Shop-domain check. HMAC proves whoever sent it knows the secret, which
  //    on a single-tenant custom app can only be Shopify-for-this-shop; the
  //    header check adds a cheap sanity guard against misrouted deliveries.
  const expectedShop = getExpectedShopDomain();
  if (expectedShop && headers.shopDomain && headers.shopDomain !== expectedShop) {
    return unauthorized(`shop mismatch (${headers.shopDomain})`);
  }

  // Signed topic from the header wins over the URL segment.
  const topic = headers.topic ?? urlTopic;
  if (!topic) return unauthorized("missing topic");

  if (!headers.webhookId) {
    // Shopify always sends this; absent header = not from Shopify.
    return unauthorized("missing webhook id");
  }

  // 4. Per-shop rate limit (secondary; IP is the main defence).
  const shopKey = headers.shopDomain ?? "unknown-shop";
  const shopCheck = await perShopLimiter.check(shopKey);
  if (!shopCheck.allowed) {
    return NextResponse.json(
      { error: "Too Many Requests" },
      { status: 429, headers: { "Retry-After": String(shopCheck.retryAfterSeconds) } },
    );
  }

  // 5. Idempotency: try to insert the delivery id. A unique conflict means
  //    Shopify retried a delivery we already handled (or an attacker is
  //    replaying a captured request) — ack 200 either way so Shopify stops
  //    retrying.
  const triggeredAt = headers.triggeredAt ? new Date(headers.triggeredAt) : null;
  try {
    await prisma.webhookEvent.create({
      data: {
        id: headers.webhookId,
        topic,
        shopDomain: shopKey,
        apiVersion: headers.apiVersion,
        triggeredAt: triggeredAt && !Number.isNaN(triggeredAt.getTime()) ? triggeredAt : null,
      },
    });
  } catch (err) {
    // Prisma throws P2002 on unique violation.
    const code = (err as { code?: string }).code;
    if (code === "P2002") {
      return NextResponse.json({ ok: true, duplicate: true }, { status: 200 });
    }
    console.error(`[webhook] db insert failed for ${headers.webhookId}`, err);
    // Return 500 so Shopify retries; better a retry than a silently dropped event.
    return NextResponse.json({ error: "Storage error" }, { status: 500 });
  }

  // 6. Parse body + dispatch. We already have the raw string; parse once here.
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    // We signed-verified this body, so a parse failure is a Shopify format
    // change — mark it processed with an error and 200 so they don't retry.
    await prisma.webhookEvent.update({
      where: { id: headers.webhookId },
      data: { processedAt: new Date(), error: "invalid json" },
    });
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  const handler = hasHandler(topic) ? WEBHOOK_HANDLERS[topic] : null;
  if (!handler) {
    // Topic registered but not implemented yet — store and ack. Lets us turn
    // on more subscriptions without 500-storming Shopify.
    await prisma.webhookEvent.update({
      where: { id: headers.webhookId },
      data: { processedAt: new Date(), error: "no handler" },
    });
    return NextResponse.json({ ok: true, handled: false }, { status: 200 });
  }

  try {
    await handler(payload, { shopDomain: shopKey, webhookId: headers.webhookId });
    await prisma.webhookEvent.update({
      where: { id: headers.webhookId },
      data: { processedAt: new Date() },
    });
  } catch (err) {
    const message = (err as Error).message ?? "handler error";
    await prisma.webhookEvent.update({
      where: { id: headers.webhookId },
      data: { error: message.slice(0, 500) },
    });
    // 500 asks Shopify to retry with backoff.
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
