import { NextResponse } from "next/server";

import { ORDER_CLOSE_MUTATION } from "@/lib/graphql/orders";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle } from "@/lib/server/api";
import { toGid } from "@/lib/utils";

type Ctx = RouteContext<"/api/orders/[id]/close">;

/** POST /api/orders/:id/close — closes (archives) an order. */
export const POST = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const data = await shopifyAdminQuery<{
    orderClose: { order: { id: string; closed: boolean } };
  }>({
    query: ORDER_CLOSE_MUTATION,
    variables: { input: { id: toGid("Order", id) } },
  });
  return NextResponse.json(data.orderClose.order);
});
