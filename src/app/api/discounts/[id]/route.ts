import { NextResponse } from "next/server";

import {
  DISCOUNT_AUTOMATIC_DELETE,
  DISCOUNT_CODE_DELETE,
  DISCOUNT_DETAIL_QUERY,
} from "@/lib/graphql/discounts";
import { isAutomaticDiscountGid, isCodeDiscountGid } from "@/lib/discounts-input";
import { shopifyAdminQuery } from "@/lib/shopify";
import { HttpError, handle } from "@/lib/server/api";
import type { DiscountNode } from "@/lib/types";

type Ctx = RouteContext<"/api/discounts/[id]">;

function decodeGid(id: string): string {
  // Accept numeric id (legacy) or full-GID encoded form. Prefer passing GID as-is.
  if (id.startsWith("gid://")) return id;
  // Default to DiscountNode: shopify's discountNode(id) accepts both Code and Automatic node GIDs,
  // so callers should pass the full encoded GID. For a bare number we assume generic DiscountNode.
  return `gid://shopify/DiscountNode/${id}`;
}

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const gid = decodeGid(decodeURIComponent(id));
  const data = await shopifyAdminQuery<{ discountNode: DiscountNode | null }>({
    query: DISCOUNT_DETAIL_QUERY,
    variables: { id: gid },
  });
  if (!data.discountNode) throw new HttpError(404, "Discount not found");
  return NextResponse.json(data.discountNode);
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const gid = decodeGid(decodeURIComponent(id));
  if (isCodeDiscountGid(gid)) {
    await shopifyAdminQuery<{ discountCodeDelete: { deletedCodeDiscountId: string } }>({
      query: DISCOUNT_CODE_DELETE,
      variables: { id: gid },
    });
  } else if (isAutomaticDiscountGid(gid)) {
    await shopifyAdminQuery<{ discountAutomaticDelete: { deletedAutomaticDiscountId: string } }>({
      query: DISCOUNT_AUTOMATIC_DELETE,
      variables: { id: gid },
    });
  } else {
    throw new HttpError(400, "Pass a DiscountCodeNode or DiscountAutomaticNode GID");
  }
  return NextResponse.json({ ok: true });
});
