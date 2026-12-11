import { NextResponse } from "next/server";

import { DISCOUNT_AUTOMATIC_DEACTIVATE, DISCOUNT_CODE_DEACTIVATE } from "@/lib/graphql/discounts";
import { isAutomaticDiscountGid, isCodeDiscountGid } from "@/lib/discounts-input";
import { HttpError, handle } from "@/lib/server/api";
import { shopifyAdminQuery } from "@/lib/shopify";

type Ctx = RouteContext<"/api/discounts/[id]/deactivate">;

export const POST = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const gid = decodeURIComponent(id);
  if (isCodeDiscountGid(gid)) {
    await shopifyAdminQuery({ query: DISCOUNT_CODE_DEACTIVATE, variables: { id: gid } });
  } else if (isAutomaticDiscountGid(gid)) {
    await shopifyAdminQuery({ query: DISCOUNT_AUTOMATIC_DEACTIVATE, variables: { id: gid } });
  } else {
    throw new HttpError(400, "Pass a DiscountCodeNode or DiscountAutomaticNode GID");
  }
  return NextResponse.json({ ok: true });
});
