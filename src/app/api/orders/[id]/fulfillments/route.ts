import { NextResponse } from "next/server";

import { FULFILLMENT_CREATE_MUTATION, ORDER_FULFILLMENT_ORDERS_QUERY } from "@/lib/graphql/orders";
import { HttpError, handle, readJson } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import type { FulfillmentOrder } from "@/lib/types";
import { toGid } from "@/lib/utils";
import { fulfillmentCreateBodySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/orders/[id]/fulfillments">;

/** GET /api/orders/:id/fulfillments — lists fulfillable fulfillment orders. */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const data = await shopifyAdminQuery<{
    order: { id: string; fulfillmentOrders: { nodes: FulfillmentOrder[] } } | null;
  }>({ query: ORDER_FULFILLMENT_ORDERS_QUERY, variables: { id: toGid("Order", id) } });
  if (!data.order) throw new HttpError(404, "Order not found");
  return NextResponse.json({ fulfillmentOrders: data.order.fulfillmentOrders.nodes });
});

/** POST /api/orders/:id/fulfillments — create a storefront fulfillment with tracking. */
export const POST = handle(async (req: Request, _ctx: Ctx) => {
  const body = fulfillmentCreateBodySchema.parse(await readJson(req));

  const trackingInfo = body.trackingInfo
    ? {
        ...(body.trackingInfo.company ? { company: body.trackingInfo.company } : {}),
        ...(body.trackingInfo.number ? { number: body.trackingInfo.number } : {}),
        ...(body.trackingInfo.url ? { url: body.trackingInfo.url } : {}),
      }
    : undefined;

  const data = await shopifyAdminQuery<{
    fulfillmentCreate: { fulfillment: { id: string; status: string } };
  }>({
    query: FULFILLMENT_CREATE_MUTATION,
    variables: {
      fulfillment: {
        notifyCustomer: body.notifyCustomer,
        ...(trackingInfo && Object.keys(trackingInfo).length > 0 ? { trackingInfo } : {}),
        lineItemsByFulfillmentOrder: body.lineItemsByFulfillmentOrder.map((e) => ({
          fulfillmentOrderId: e.fulfillmentOrderId,
          ...(e.fulfillmentOrderLineItems
            ? { fulfillmentOrderLineItems: e.fulfillmentOrderLineItems }
            : {}),
        })),
      },
    },
  });

  return NextResponse.json(data.fulfillmentCreate.fulfillment, { status: 201 });
});
