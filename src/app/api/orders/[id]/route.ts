import { NextResponse } from "next/server";

import { ORDER_DETAIL_QUERY, ORDER_UPDATE_MUTATION } from "@/lib/graphql/orders";
import { shopifyAdminQuery } from "@/lib/shopify";
import { HttpError, handle, readJson } from "@/lib/server/api";
import type { OrderDetail } from "@/lib/types";
import { toGid } from "@/lib/utils";
import { orderUpdateBodySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/orders/[id]">;

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const data = await shopifyAdminQuery<{ order: OrderDetail | null }>({
    query: ORDER_DETAIL_QUERY,
    variables: { id: toGid("Order", id) },
  });
  if (!data.order) throw new HttpError(404, "Order not found");
  return NextResponse.json(data.order);
});

/** PUT /api/orders/:id — update note, tags, email, phone. */
export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const body = orderUpdateBodySchema.parse(await readJson(req));
  const input: Record<string, unknown> = { id: toGid("Order", id) };
  if (body.note !== undefined) input.note = body.note;
  if (body.tags !== undefined) input.tags = body.tags;
  if (body.email !== undefined) input.email = body.email;
  if (body.phone !== undefined) input.phone = body.phone;

  const data = await shopifyAdminQuery<{
    orderUpdate: { order: { id: string; name: string; note: string | null; tags: string[] } };
  }>({
    query: ORDER_UPDATE_MUTATION,
    variables: { input },
  });
  return NextResponse.json(data.orderUpdate.order);
});
