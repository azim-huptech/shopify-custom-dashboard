import { NextResponse } from "next/server";

import { DISCOUNTS_LIST_QUERY } from "@/lib/graphql/discounts";
import { shopifyAdminQuery } from "@/lib/shopify";
import { cursorVariables, handle, searchParamsObject, searchValue } from "@/lib/server/api";
import type { Connection, DiscountListItem } from "@/lib/types";
import { discountListQuerySchema } from "@/lib/validators";

/** GET /api/discounts — filterable, cursor-paginated list of discount nodes. */
export const GET = handle(async (req: Request) => {
  const p = discountListQuerySchema.parse(searchParamsObject(req));

  const terms: string[] = [];
  if (p.q) terms.push(p.q);
  if (p.status) terms.push(`status:${p.status.toLowerCase()}`);
  if (p.method) terms.push(`method:${p.method.toLowerCase()}`);
  if (p.type) {
    const map: Record<string, string> = {
      BASIC: "basic",
      BXGY: "bxgy",
      FREE_SHIPPING: "shipping",
      APP: "app",
    };
    const mapped = map[p.type];
    if (mapped) terms.push(`discount_type:${searchValue(mapped)}`);
  }

  const data = await shopifyAdminQuery<{ discountNodes: Connection<DiscountListItem> }>({
    query: DISCOUNTS_LIST_QUERY,
    variables: {
      ...cursorVariables(p),
      query: terms.join(" AND ") || null,
      sortKey: p.sort ?? "CREATED_AT",
      reverse: p.reverse ? p.reverse === "true" : (p.sort ?? "CREATED_AT") === "CREATED_AT",
    },
  });

  return NextResponse.json(data.discountNodes);
});
