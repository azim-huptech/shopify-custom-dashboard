import "server-only";

import { shopifyAdminQuery } from "@/lib/shopify";

/**
 * Per-topic webhook handlers. Each handler is called AFTER HMAC verification,
 * shop-domain check, rate limit and idempotency insert have all passed, so it
 * can assume the payload is authentic and not a replay.
 *
 * Handlers must return quickly (<1s). Heavy work belongs on a queue — see the
 * TODO in `products/update`.
 */

export type WebhookHandler = (payload: unknown, ctx: { shopDomain: string; webhookId: string }) => Promise<void>;

/** Shape of the product/update payload we rely on. Shopify sends many more fields. */
interface ProductUpdatePayload {
  id?: number | string;
  admin_graphql_api_id?: string;
  title?: string;
}

const PRODUCT_BY_ID_QUERY = /* GraphQL */ `
  query ProductForWebhook($id: ID!) {
    product(id: $id) {
      id
      title
      status
      updatedAt
      totalInventory
    }
  }
`;

async function handleProductsUpdate(payload: unknown, ctx: { shopDomain: string; webhookId: string }): Promise<void> {
  const p = payload as ProductUpdatePayload;
  const gid =
    p.admin_graphql_api_id ??
    (p.id != null ? `gid://shopify/Product/${p.id}` : null);

  if (!gid) {
    console.warn(`[webhook ${ctx.webhookId}] products/update without an id`, { shop: ctx.shopDomain });
    return;
  }

  // TODO: push onto a job queue once we have one — fetching Shopify inline
  // keeps the webhook handler on the hot path. For now the call is cheap and
  // we're the only caller.
  try {
    const data = await shopifyAdminQuery<{ product: { id: string; title: string; status: string; updatedAt: string; totalInventory: number } | null }>({
      query: PRODUCT_BY_ID_QUERY,
      variables: { id: gid },
    });
    console.info(`[webhook ${ctx.webhookId}] products/update`, {
      shop: ctx.shopDomain,
      product: data.product,
      payloadTitle: p.title ?? null,
    });
  } catch (err) {
    console.error(`[webhook ${ctx.webhookId}] products/update fetch failed`, {
      shop: ctx.shopDomain,
      gid,
      error: (err as Error).message,
    });
    throw err;
  }
}

export const WEBHOOK_HANDLERS: Record<string, WebhookHandler> = {
  "products/update": handleProductsUpdate,
};

export function hasHandler(topic: string): boolean {
  return Object.prototype.hasOwnProperty.call(WEBHOOK_HANDLERS, topic);
}
