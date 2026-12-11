import { NextResponse } from "next/server";

import { CUSTOMER_ORDERS_QUERY } from "@/lib/graphql/customers";
import { shopifyAdminQuery } from "@/lib/shopify";
import { handle, searchParamsObject } from "@/lib/server/api";
import type { Connection, CustomerOrderListItem } from "@/lib/types";
import { gidToId } from "@/lib/utils";
import { customerOrdersQuerySchema } from "@/lib/validators";

type Ctx = RouteContext<"/api/customers/[id]/orders">;

export const GET = handle(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const p = customerOrdersQuerySchema.parse(searchParamsObject(req));
  const data = await shopifyAdminQuery<{ orders: Connection<CustomerOrderListItem> }>({
    query: CUSTOMER_ORDERS_QUERY,
    variables: {
      first: p.first ?? 25,
      after: p.after ?? null,
      query: `customer_id:${gidToId(id)}`,
    },
  });
  return NextResponse.json(data.orders);
});
