import { NextResponse } from "next/server";

import { ORDERS_LIST_QUERY } from "@/lib/graphql/orders";
import { shopifyAdminQuery } from "@/lib/shopify";
import { cursorVariables, handle, searchParamsObject, searchValue } from "@/lib/server/api";
import type { Connection, OrderListItem } from "@/lib/types";
import { gidToId } from "@/lib/utils";
import { orderListQuerySchema } from "@/lib/validators";

/** GET /api/orders — filterable, cursor-paginated list. */
export const GET = handle(async (req: Request) => {
  const p = orderListQuerySchema.parse(searchParamsObject(req));

  const terms: string[] = [];
  if (p.q) terms.push(p.q);
  if (p.status && p.status !== "ANY") {
    // Shopify expects lowercase: open, closed, cancelled.
    terms.push(`status:${p.status.toLowerCase()}`);
  }
  if (p.financialStatus) terms.push(`financial_status:${p.financialStatus.toLowerCase()}`);
  if (p.fulfillmentStatus) terms.push(`fulfillment_status:${p.fulfillmentStatus.toLowerCase()}`);
  if (p.customerId) terms.push(`customer_id:${gidToId(p.customerId)}`);
  if (p.createdAtMin) terms.push(`created_at:>=${searchValue(p.createdAtMin)}`);
  if (p.createdAtMax) terms.push(`created_at:<=${searchValue(p.createdAtMax)}`);

  const data = await shopifyAdminQuery<{ orders: Connection<OrderListItem> }>({
    query: ORDERS_LIST_QUERY,
    variables: {
      ...cursorVariables(p),
      query: terms.join(" AND ") || null,
      sortKey: p.sort ?? "CREATED_AT",
      reverse: p.reverse ? p.reverse === "true" : (p.sort ?? "CREATED_AT") === "CREATED_AT",
    },
  });

  return NextResponse.json(data.orders);
});
