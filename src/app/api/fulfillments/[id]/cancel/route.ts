import { NextResponse } from "next/server";

import { FULFILLMENT_CANCEL_MUTATION } from "@/lib/graphql/orders";
import { handle } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";
import { toGid } from "@/lib/utils";

type Ctx = RouteContext<"/api/fulfillments/[id]/cancel">;

/** POST /api/fulfillments/:id/cancel — cancels a storefront fulfillment. */
export const POST = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const data = await shopifyAdminQuery<{
    fulfillmentCancel: { fulfillment: { id: string; status: string } };
  }>({
    query: FULFILLMENT_CANCEL_MUTATION,
    variables: { id: toGid("Fulfillment", id) },
  });
  return NextResponse.json(data.fulfillmentCancel.fulfillment);
});
