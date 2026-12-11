import { NextResponse } from "next/server";

import { ORDER_OPEN_MUTATION } from "@/lib/graphql/orders";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle } from "@/lib/server/api";
import { toGid } from "@/lib/utils";

type Ctx = RouteContext<"/api/orders/[id]/reopen">;

/** POST /api/orders/:id/reopen — reopens a previously closed order. */
export const POST = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const data = await shopifyAdminQuery<{
    orderOpen: { order: { id: string; closed: boolean } };
  }>({
    query: ORDER_OPEN_MUTATION,
    variables: { input: { id: toGid("Order", id) } },
  });
  return NextResponse.json(data.orderOpen.order);
});
