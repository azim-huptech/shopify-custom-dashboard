/**
 * Register Shopify webhook subscriptions for this app.
 *
 * Run with:
 *   npx tsx scripts/register-webhooks.ts
 *
 * Requires in the environment:
 *   SHOPIFY_STORE_DOMAIN, SHOPIFY_CLIENT_ID, SHOPIFY_CLIENT_SECRET,
 *   SHOPIFY_WEBHOOK_SECRET, PUBLIC_WEBHOOK_BASE_URL
 *
 * PUBLIC_WEBHOOK_BASE_URL is the externally-reachable https base URL of this
 * app, e.g. https://dash.example.com — Shopify will POST to
 *   `${PUBLIC_WEBHOOK_BASE_URL}/api/webhooks/<topic>`.
 *
 * Idempotent: creating a subscription that already points at the same
 * callbackUrl returns a userError, which this script logs and moves on.
 */

import "dotenv/config";

import { shopifyAdminQuery } from "../src/lib/shopify";

type TopicEnum =
  | "PRODUCTS_UPDATE"
  | "PRODUCTS_CREATE"
  | "PRODUCTS_DELETE"
  | "ORDERS_CREATE"
  | "ORDERS_UPDATED";

interface WebhookSpec {
  topic: TopicEnum;
  path: string; // appended to PUBLIC_WEBHOOK_BASE_URL
}

const WEBHOOKS: WebhookSpec[] = [
  { topic: "PRODUCTS_UPDATE", path: "/api/webhooks/products/update" },
  // Add more topics here as handlers are added to src/lib/webhooks/handlers.ts.
];

const MUTATION = /* GraphQL */ `
  mutation CreateWebhook($topic: WebhookSubscriptionTopic!, $sub: WebhookSubscriptionInput!) {
    webhookSubscriptionCreate(topic: $topic, webhookSubscription: $sub) {
      webhookSubscription {
        id
        topic
        endpoint {
          __typename
          ... on WebhookHttpEndpoint {
            callbackUrl
          }
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

async function main(): Promise<void> {
  const base = process.env.PUBLIC_WEBHOOK_BASE_URL?.trim().replace(/\/+$/, "");
  if (!base) throw new Error("Set PUBLIC_WEBHOOK_BASE_URL in the environment");
  if (!/^https:\/\//.test(base)) {
    throw new Error("PUBLIC_WEBHOOK_BASE_URL must be https (Shopify refuses http callbacks)");
  }

  for (const spec of WEBHOOKS) {
    const callbackUrl = `${base}${spec.path}`;
    console.log(`Registering ${spec.topic} -> ${callbackUrl}`);
    try {
      const data = await shopifyAdminQuery<{
        webhookSubscriptionCreate: {
          webhookSubscription: { id: string; topic: string } | null;
          userErrors: { field: string[] | null; message: string }[];
        };
      }>({
        query: MUTATION,
        variables: {
          topic: spec.topic,
          sub: { callbackUrl, format: "JSON" },
        },
        throwOnUserErrors: false,
      });
      const { webhookSubscription, userErrors } = data.webhookSubscriptionCreate;
      if (userErrors.length) {
        console.warn(`  userErrors:`, userErrors);
      } else if (webhookSubscription) {
        console.log(`  OK ${webhookSubscription.id}`);
      }
    } catch (err) {
      console.error(`  failed:`, (err as Error).message);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
